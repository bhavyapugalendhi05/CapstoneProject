const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const Notification = require("../models/Notification");
const Report = require("../models/Report");
const LocalAuthority = require("../models/LocalAuthority");
const Worker = require("../models/Worker");
const Vehicle = require("../models/Vehicle");
const { adminOnly } = require("../middleware/authMiddleware");
const {
  addMunicipalityMessage,
  addAdminResponse,
  createReport,
  getMyReports,
  setReportMunicipality,
  updateReportStatus
} = require("../controllers/reportController");
const {
  getNotifications,
  getUnreadNotificationCount,
  markNotificationRead
} = require("../controllers/notificationController");
const {
  DEFAULT_CLEARANCE_DURATION_MINUTES,
  hasOverlappingAssignment,
  normalizeIdList,
  parseClearanceWindow,
  validateCoordinates
} = require("../utils/clearanceValidation");

const fixedNow = new Date("2030-01-01T00:00:00.000Z");
const objectId = () => new mongoose.Types.ObjectId();

test("clearance defaults to 60 minutes and supports a custom duration", () => {
  const defaultWindow = parseClearanceWindow(
    "2030-01-02T10:00:00.000Z",
    undefined,
    fixedNow
  );
  assert.equal(defaultWindow.durationMinutes, DEFAULT_CLEARANCE_DURATION_MINUTES);
  assert.equal(defaultWindow.endAt.toISOString(), "2030-01-02T11:00:00.000Z");

  const customWindow = parseClearanceWindow(
    "2030-01-02T10:00:00.000Z",
    90,
    fixedNow
  );
  assert.equal(customWindow.endAt.toISOString(), "2030-01-02T11:30:00.000Z");
});

test("clearance window rejects past dates and invalid durations", () => {
  assert.throws(
    () => parseClearanceWindow("2029-12-31T23:59:00.000Z", undefined, fixedNow),
    /past/
  );
  assert.throws(
    () => parseClearanceWindow("2030-01-02T10:00:00.000Z", 0, fixedNow),
    /duration/
  );
  assert.throws(
    () => parseClearanceWindow("2030-99-55T10:00:00Z", 60, fixedNow),
    /valid clearance date/
  );
  assert.throws(
    () => parseClearanceWindow("2030-01-02T10:00", 60, fixedNow),
    /timezone/
  );
});

test("resource interval overlap treats end-to-start contact as available", () => {
  const assignments = [{
    startAt: new Date("2030-01-02T10:00:00.000Z"),
    endAt: new Date("2030-01-02T11:00:00.000Z")
  }];
  assert.equal(
    hasOverlappingAssignment(
      assignments,
      new Date("2030-01-02T10:30:00.000Z"),
      new Date("2030-01-02T11:30:00.000Z")
    ),
    true
  );
  assert.equal(
    hasOverlappingAssignment(
      assignments,
      new Date("2030-01-02T11:00:00.000Z"),
      new Date("2030-01-02T12:00:00.000Z")
    ),
    false
  );
});

test("coordinates and resource ID lists reject incomplete or duplicate input", () => {
  assert.throws(() => validateCoordinates({ latitude: 10 }), /together/);
  assert.throws(() => validateCoordinates({ latitude: 91, longitude: 10 }), /valid/);
  assert.deepEqual(validateCoordinates({ latitude: 10, longitude: 20 }), {
    latitude: 10,
    longitude: 20
  });

  const id = objectId().toString();
  assert.deepEqual(normalizeIdList([id], "workerIds"), [id]);
  assert.throws(() => normalizeIdList([id, id], "workerIds"), /duplicate/);
  assert.throws(() => normalizeIdList(["invalid"], "vehicleIds"), /invalid ID/);
});

test("admin authorization rejects normal users and allows administrators", () => {
  let responseStatus;
  let responseBody;
  let nextCalled = false;
  const res = {
    status(status) {
      responseStatus = status;
      return this;
    },
    json(body) {
      responseBody = body;
      return this;
    }
  };

  adminOnly({ user: { role: "user" } }, res, () => {
    nextCalled = true;
  });
  assert.equal(responseStatus, 403);
  assert.equal(responseBody.message, "Access denied. Admin only.");
  assert.equal(nextCalled, false);

  adminOnly({ user: { role: "admin" } }, res, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
});

test("MongoDB models validate coordinates, schedule status, and resource constraints", async () => {
  const reportBase = {
    user: objectId(),
    area: "Central area",
    landmark: "Near the public library",
    wasteType: "Mixed waste",
    description: "Waste has been left at this location for several days."
  };
  await assert.rejects(
    new Report({
      ...reportBase,
      coordinates: { latitude: 10.1 }
    }).validate(),
    (error) => Boolean(error.errors.coordinates)
  );
  await assert.doesNotReject(
    new Report({
      ...reportBase,
      status: "Scheduled for Clearance",
      coordinates: { latitude: 10.1, longitude: 76.2 }
    }).validate()
  );

  const authority = new LocalAuthority({
    name: "Example Municipality",
    type: "Municipality",
    district: "Example District",
    officeAddress: "Office address not verified",
    officeLatitude: 10.1
  });
  await assert.rejects(authority.validate(), (error) => Boolean(error.errors.officeLongitude));

  const worker = new Worker({
    name: "Test Worker",
    municipality: objectId(),
    availability: "Not available"
  });
  await assert.rejects(worker.validate(), (error) => Boolean(error.errors.availability));

  const vehicle = new Vehicle({
    registrationNumber: "TEST-001",
    type: "Collection truck",
    capacity: 0,
    municipality: objectId()
  });
  await assert.rejects(vehicle.validate(), (error) => Boolean(error.errors.capacity));

  const notification = new Notification({
    user: objectId(),
    report: objectId(),
    type: "status",
    message: "Your report status changed to In Progress."
  });
  await notification.validate();
  assert.equal(notification.isRead, false);
  await assert.rejects(
    new Notification({
      user: objectId(),
      report: objectId(),
      type: "municipality",
      message: "Private municipality communication."
    }).validate(),
    (error) => Boolean(error.errors.type)
  );
});

test("admin Collected status safely persists as the existing Resolved value", async () => {
  const reportId = objectId();
  const adminId = objectId();
  const originalFindById = Report.findById;
  const originalFindOneAndUpdate = Report.findOneAndUpdate;
  const originalNotificationCreate = Notification.create;
  let capturedNotification;
  let capturedUpdate;
  const updatedReport = { _id: reportId, user: objectId(), status: "Resolved" };

  Report.findById = async () => ({
    status: "Reported",
    clearanceSchedule: null
  });
  Report.findOneAndUpdate = async (_filter, update) => {
    capturedUpdate = update;
    return updatedReport;
  };
  Notification.create = async (notification) => {
    capturedNotification = notification;
    return notification;
  };

  let responseStatus;
  let responseBody;
  const response = {
    status(status) {
      responseStatus = status;
      return this;
    },
    json(body) {
      responseBody = body;
      return this;
    }
  };

  try {
    await updateReportStatus(
      {
        params: { id: reportId.toString() },
        body: { status: "Collected" },
        user: { _id: adminId }
      },
      response
    );
    assert.equal(responseStatus, 200);
    assert.equal(capturedUpdate.$set.status, "Resolved");
    assert.equal(capturedUpdate.$push.statusHistory.to, "Resolved");
    assert.equal(responseBody.message, "Report marked as collected.");
    assert.equal(responseBody.report.status, "Resolved");
    assert.equal(capturedNotification.user, updatedReport.user);
    assert.equal(capturedNotification.type, "status");
    assert.match(capturedNotification.message, /Collected/);
  } finally {
    Report.findById = originalFindById;
    Report.findOneAndUpdate = originalFindOneAndUpdate;
    Notification.create = originalNotificationCreate;
  }
});

test("new reports create a Reported notification for their owner", async () => {
  const reportId = objectId();
  const userId = objectId();
  const originalReportCreate = Report.create;
  const originalNotificationCreate = Notification.create;
  let capturedNotification;
  let capturedReport;
  Report.create = async (data) => {
    capturedReport = { ...data, _id: reportId };
    return capturedReport;
  };
  Notification.create = async (notification) => {
    capturedNotification = notification;
    return notification;
  };

  const response = {
    status(status) {
      this.statusCode = status;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };

  try {
    await createReport(
      {
        user: { _id: userId },
        body: {
          area: "Central area",
          landmark: "Near the public library",
          wasteType: "Mixed waste",
          description: "Waste has been left at this location for several days.",
          priority: "Critical",
          priorityReasonCode: "medical"
        }
      },
      response
    );
    assert.equal(response.statusCode, 201);
    assert.equal(capturedReport.priority, "Medium");
    assert.equal(capturedReport.priorityReasonCode, "mixed");
    assert.equal(capturedNotification.user, userId);
    assert.equal(capturedNotification.report, reportId);
    assert.equal(capturedNotification.type, "status");
    assert.match(capturedNotification.message, /Reported/);
  } finally {
    Report.create = originalReportCreate;
    Notification.create = originalNotificationCreate;
  }
});

test("admin responses create a user-facing notification without exposing private notes", async () => {
  const reportId = objectId();
  const userId = objectId();
  const adminId = objectId();
  const originalFindById = Report.findById;
  const originalNotificationCreate = Notification.create;
  const report = {
    _id: reportId,
    user: userId,
    responses: [],
    activity: [],
    async save() {}
  };
  let capturedNotification;
  Report.findById = async () => report;
  Notification.create = async (notification) => {
    capturedNotification = notification;
    return notification;
  };

  const response = {
    status(status) {
      this.statusCode = status;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };

  try {
    await addAdminResponse(
      {
        params: { id: reportId.toString() },
        body: { message: "The collection is planned for tomorrow." },
        user: { _id: adminId }
      },
      response
    );
    assert.equal(response.statusCode, 201);
    assert.equal(capturedNotification.user, userId);
    assert.equal(capturedNotification.report, reportId);
    assert.equal(capturedNotification.type, "response");
    assert.match(capturedNotification.message, /added a response/i);
    assert.doesNotMatch(capturedNotification.message, /tomorrow/);
  } finally {
    Report.findById = originalFindById;
    Notification.create = originalNotificationCreate;
  }
});

test("municipality communication records default to an explicit local-only status", async () => {
  const report = new Report({
    user: objectId(),
    area: "Central area",
    landmark: "Near the public library",
    wasteType: "Mixed waste",
    description: "Waste has been left at this location for several days.",
    municipalityMessages: [{
      municipality: objectId(),
      message: "Please review this report.",
      admin: objectId()
    }]
  });

  await report.validate();
  assert.equal(report.municipalityMessages[0].deliveryStatus, "recorded_only");
});

test("municipality assignment rejects unverified records and accepts verified records", async () => {
  const reportId = objectId();
  const municipalityId = objectId();
  const originalReportFindById = Report.findById;
  const originalAuthorityFindById = LocalAuthority.findById;
  let saveCount = 0;
  const report = {
    municipality: null,
    activity: [],
    async save() {
      saveCount += 1;
    }
  };
  let verified = false;
  Report.findById = async () => report;
  LocalAuthority.findById = async () => ({ verified });

  const callAssignment = async () => {
    let responseStatus;
    let responseBody;
    const response = {
      status(status) {
        responseStatus = status;
        return this;
      },
      json(body) {
        responseBody = body;
        return this;
      }
    };
    await setReportMunicipality(
      {
        params: { id: reportId.toString() },
        body: { municipalityId: municipalityId.toString() },
        user: { _id: objectId() }
      },
      response
    );
    return { responseStatus, responseBody };
  };

  try {
    const rejected = await callAssignment();
    assert.equal(rejected.responseStatus, 400);
    assert.equal(saveCount, 0);

    verified = true;
    const accepted = await callAssignment();
    assert.equal(accepted.responseStatus, 200);
    assert.equal(String(report.municipality), municipalityId.toString());
    assert.equal(saveCount, 1);
  } finally {
    Report.findById = originalReportFindById;
    LocalAuthority.findById = originalAuthorityFindById;
  }
});

test("municipality messages save complaint details without claiming external delivery", async () => {
  const reportId = objectId();
  const municipalityId = objectId();
  const adminId = objectId();
  const originalFindById = Report.findById;
  const report = {
    _id: reportId,
    municipality: { _id: municipalityId, verified: true, name: "Verified Authority" },
    area: "Central area",
    landmark: "Near the public library",
    wasteType: "Mixed waste",
    description: "Waste has been left at this location for several days.",
    createdAt: fixedNow,
    municipalityMessages: [],
    activity: [],
    async save() {}
  };
  Report.findById = () => ({
    async populate(field) {
      assert.equal(field, "municipality");
      return report;
    }
  });

  let responseStatus;
  let responseBody;
  const response = {
    status(status) {
      responseStatus = status;
      return this;
    },
    json(body) {
      responseBody = body;
      return this;
    }
  };

  try {
    await addMunicipalityMessage(
      {
        params: { id: reportId.toString() },
        body: {
          message: "Please review this waste complaint.",
          includeComplaintDetails: true
        },
        user: { _id: adminId }
      },
      response
    );

    assert.equal(responseStatus, 201);
    assert.match(responseBody.message, /not delivered externally/i);
    assert.equal(responseBody.messageRecord.deliveryStatus, "recorded_only");
    assert.equal(responseBody.messageRecord.municipality.toString(), municipalityId.toString());
    assert.match(responseBody.messageRecord.complaintDetails, /Near the public library/);
    assert.equal(report.municipalityMessages.length, 1);
  } finally {
    Report.findById = originalFindById;
  }
});

test("user report listing excludes internal notes and municipality communications", async () => {
  const userId = objectId();
  const otherUserId = objectId();
  const ownedReportId = objectId();
  const otherReportId = objectId();
  const originalFind = Report.find;
  let capturedFilter;
  let capturedProjection;
  const storedReports = [
    {
      _id: ownedReportId,
      user: userId,
      status: "Reported",
      responses: [{ message: "Public response." }],
      internalNotes: [{ note: "Private admin note." }],
      municipalityMessages: [{ message: "Private municipality message." }]
    },
    {
      _id: otherReportId,
      user: otherUserId,
      status: "Reported",
      internalNotes: [{ note: "Another user's private note." }],
      municipalityMessages: [{ message: "Another user's private message." }]
    }
  ];
  const query = {
    select(projection) {
      capturedProjection = projection;
      return this;
    },
    populate() {
      return this;
    },
    sort() {
      return Promise.resolve(
        storedReports
          .filter((report) => String(report.user) === String(capturedFilter.user))
          .map(({ _id, user, status, responses }) => ({ _id, user, status, responses }))
      );
    }
  };
  Report.find = (filter) => {
    capturedFilter = filter;
    return query;
  };

  const response = {
    status(status) {
      this.statusCode = status;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };

  try {
    await getMyReports({ user: { _id: userId } }, response);
    assert.deepEqual(capturedFilter, { user: userId });
    assert.equal(capturedProjection, "-internalNotes -municipalityMessages");
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.body.map((report) => report._id), [ownedReportId]);
    assert.equal("internalNotes" in response.body[0], false);
    assert.equal("municipalityMessages" in response.body[0], false);
    assert.equal(response.body[0].responses[0].message, "Public response.");
  } finally {
    Report.find = originalFind;
  }
});

test("notification reads and counts are scoped to the authenticated user", async () => {
  const userId = objectId();
  const otherUserId = objectId();
  const notificationId = objectId();
  const otherNotificationId = objectId();
  const originalFind = Notification.find;
  const originalCountDocuments = Notification.countDocuments;
  const originalFindOneAndUpdate = Notification.findOneAndUpdate;
  const storedNotifications = [
    {
      _id: notificationId,
      user: userId,
      report: { wasteType: "Mixed waste", area: "Central area", landmark: "Library" },
      message: "Your report is in progress.",
      type: "status",
      isRead: false,
      createdAt: fixedNow
    },
    {
      _id: otherNotificationId,
      user: otherUserId,
      report: { wasteType: "Plastic", area: "Other area", landmark: "Other landmark" },
      message: "Another user's notification.",
      type: "response",
      isRead: false,
      createdAt: fixedNow
    }
  ];
  const query = {
    select(projection) {
      assert.equal(projection, "report feedback message type isRead createdAt");
      return this;
    },
    populate(path, projection) {
      if (path === "report") {
        assert.equal(projection, "wasteType area landmark");
      } else {
        assert.equal(path, "feedback");
        assert.equal(projection, "category rating");
      }
      return this;
    },
    sort(sort) {
      assert.deepEqual(sort, { createdAt: -1 });
      return Promise.resolve(
        storedNotifications
          .filter((notification) => String(notification.user) === String(readFilter.user))
          .map(({ user, ...notification }) => notification)
      );
    }
  };
  let readFilter;
  let countFilter;
  let updateFilter;
  Notification.find = (filter) => {
    readFilter = filter;
    return query;
  };
  Notification.countDocuments = async (filter) => {
    countFilter = filter;
    return storedNotifications.filter(
      (notification) =>
        String(notification.user) === String(filter.user) &&
        notification.isRead === filter.isRead
    ).length;
  };
  Notification.findOneAndUpdate = (filter, update) => {
    updateFilter = filter;
    const storedNotification = storedNotifications.find(
      (notification) =>
        String(notification._id) === String(filter._id) &&
        String(notification.user) === String(filter.user)
    );
    if (storedNotification) {
      storedNotification.isRead = update.$set.isRead;
    }
    return {
      select(projection) {
        assert.equal(projection, "report feedback message type isRead createdAt");
        return Promise.resolve(
          storedNotification
            ? {
                _id: storedNotification._id,
                report: storedNotification.report,
                message: storedNotification.message,
                type: storedNotification.type,
                isRead: storedNotification.isRead,
                createdAt: storedNotification.createdAt
              }
            : null
        );
      }
    };
  };

  const response = {
    status(status) {
      this.statusCode = status;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };

  try {
    await getNotifications({ user: { _id: userId } }, response);
    assert.deepEqual(readFilter, { user: userId });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.body.map((notification) => notification._id), [notificationId]);
    assert.equal("user" in response.body[0], false);

    await getUnreadNotificationCount({ user: { _id: userId } }, response);
    assert.deepEqual(countFilter, { user: userId, isRead: false });
    assert.deepEqual(response.body, { count: 1 });

    await markNotificationRead(
      { params: { id: notificationId.toString() }, user: { _id: userId } },
      response
    );
    assert.deepEqual(updateFilter, { _id: notificationId.toString(), user: userId });
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.isRead, true);

    await markNotificationRead(
      { params: { id: otherNotificationId.toString() }, user: { _id: userId } },
      response
    );
    assert.deepEqual(updateFilter, { _id: otherNotificationId.toString(), user: userId });
    assert.equal(response.statusCode, 404);
    assert.equal(response.body.message, "Notification not found.");
    assert.equal(storedNotifications[1].isRead, false);
  } finally {
    Notification.find = originalFind;
    Notification.countDocuments = originalCountDocuments;
    Notification.findOneAndUpdate = originalFindOneAndUpdate;
  }
});
