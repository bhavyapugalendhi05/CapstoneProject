const mongoose = require("mongoose");
const { createImageMetadata, persistReportImages, readReportImage } = require("../utils/reportImageStorage");
const { validateReportImages } = require("../middleware/reportImageUpload");
const {
  classifyWasteType,
  compareDashboardReports,
  decorateReportForDashboard
} = require("../utils/reportClassification");
const LocalAuthority = require("../models/LocalAuthority");
const Notification = require("../models/Notification");
const Report = require("../models/Report");
const Vehicle = require("../models/Vehicle");
const Worker = require("../models/Worker");
const {
  hasOverlappingAssignment,
  isValidObjectId,
  normalizeIdList,
  parseClearanceWindow,
  validateCoordinates
} = require("../utils/clearanceValidation");
const {
  createHttpError,
  sendErrorResponse
} = require("../utils/errorResponse");

const allowedStatuses = [
  "Reported",
  "In Progress",
  "Scheduled for Clearance",
  "Resolved"
];

const addStatusHistory = (report, status, adminId) => {
  if (report.status !== status) {
    report.statusHistory.push({
      from: report.status,
      to: status,
      changedBy: adminId,
      changedAt: new Date()
    });
  }
};

const appendActivity = (report, type, message, actor) => {
  report.activity.push({
    type,
    message,
    actor,
    createdAt: new Date()
  });
};

const createReportNotification = (report, type, message, session) => {
  const notification = {
    user: report.user,
    report: report._id,
    type,
    message
  };

  return session
    ? Notification.create([notification], { session })
    : Notification.create(notification);
};

const archiveCurrentSchedule = (report, outcome) => {
  if (!report.clearanceSchedule) return;

  report.scheduleHistory.push({
    ...(typeof report.clearanceSchedule.toObject === "function"
      ? report.clearanceSchedule.toObject()
      : report.clearanceSchedule),
    municipality: report.municipality,
    outcome,
    archivedAt: new Date()
  });
};

const releaseScheduleResources = async (report, session) => {
  if (!report.clearanceSchedule) return;

  const workerIds = report.clearanceSchedule.workerIds || [];
  const vehicleIds = report.clearanceSchedule.vehicleIds || [];

  if (workerIds.length) {
    await Worker.updateMany(
      { _id: { $in: workerIds } },
      { $pull: { assignments: { report: report._id } } },
      { session }
    );
  }

  if (vehicleIds.length) {
    await Vehicle.updateMany(
      { _id: { $in: vehicleIds } },
      { $pull: { assignments: { report: report._id } } },
      { session }
    );
  }
};

const createReport = async (req, res) => {
  const files = req.files || [];
  const imageValidationError = validateReportImages(files);
  if (imageValidationError) {
    return res.status(400).json({ message: imageValidationError });
  }

  try {
    const { area, landmark, wasteType, description, coordinates } = req.body || {};

    if (
      typeof area !== "string" ||
      typeof landmark !== "string" ||
      typeof wasteType !== "string" ||
      typeof description !== "string" ||
      !area.trim() ||
      !landmark.trim() ||
      !wasteType.trim() ||
      !description.trim() ||
      area.trim().length > 200 ||
      landmark.trim().length > 200 ||
      wasteType.trim().length > 100 ||
      description.trim().length > 5000
    ) {
      return res.status(400).json({
        message: "Fill in all fields within their maximum lengths (area and landmark 200, type 100, description 5000 characters)."
      });
    }

    if (description.trim().length < 10) {
      return res.status(400).json({
        message: "Description must contain at least 10 characters."
      });
    }

    let validatedCoordinates;
    try {
      validatedCoordinates = validateCoordinates(coordinates);
    } catch (error) {
      return res.status(400).json({ message: error.message });
    }

    const images = files.map(createImageMetadata);
    const { priority, reasonCode } = classifyWasteType(wasteType);
    const report = await Report.create({
      user: req.user._id,
      area: area.trim(),
      landmark: landmark.trim(),
      wasteType: wasteType.trim(),
      description: description.trim(),
      priority,
      priorityReasonCode: reasonCode,
      images,
      ...(validatedCoordinates ? { coordinates: validatedCoordinates } : {}),
      statusHistory: [{
        from: null,
        to: "Reported",
        changedBy: req.user._id
      }],
      activity: [{
        type: "submitted",
        message: "Waste complaint submitted.",
        actor: req.user._id
      }]
    });

    if (files.length) {
      try {
        await persistReportImages(files, images);
      } catch (error) {
        await Report.deleteOne({ _id: report._id });
        throw error;
      }
    }

    await createReportNotification(
      report,
      "status",
      "Your report has been received and is now Reported."
    );

    return res.status(201).json({
      message: "Waste report submitted successfully!",
      report
    });
  } catch (error) {
    return sendErrorResponse(res, error, "Failed to submit report.");
  }
};

const getReportImage = async (req, res) => {
  const { id, storageKey } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ message: "Invalid report ID." });
  }
  if (!/^[a-f0-9]{32}\.(jpg|jpeg|png|webp)$/.test(storageKey)) {
    return res.status(404).json({ message: "Report image not found." });
  }

  try {
    const report = await Report.findById(id).select("user images");
    if (!report) {
      return res.status(404).json({ message: "Waste report not found." });
    }
    if (
      String(report.user) !== String(req.user._id) &&
      req.user.role !== "admin"
    ) {
      return res.status(403).json({ message: "Access denied. This report belongs to another user." });
    }

    const image = (report.images || []).find(
      (record) => record.storageKey === storageKey
    );
    if (!image) {
      return res.status(404).json({ message: "Report image not found." });
    }

    const contents = await readReportImage(storageKey);
    res.set({
      "Content-Type": image.mimeType,
      "Content-Length": contents.length,
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff"
    });
    return res.status(200).send(contents);
  } catch (error) {
    if (error.code === "ENOENT") {
      return res.status(404).json({ message: "Report image file is unavailable." });
    }
    return sendErrorResponse(res, error, "Failed to fetch report image.");
  }
};

const getMyReports = async (req, res) => {
  try {
    const reports = await Report.find({ user: req.user._id })
      .select("-internalNotes -municipalityMessages")
      .populate("municipality")
      .populate("clearanceSchedule.workerIds", "name role")
      .populate("clearanceSchedule.vehicleIds", "type capacity capacityUnit")
      .populate("scheduleHistory.workerIds", "name role")
      .populate("scheduleHistory.vehicleIds", "type capacity capacityUnit")
      .sort({ createdAt: -1 });

    const now = new Date();
    return res.status(200).json(
      reports.map((report) => decorateReportForDashboard(report, now))
    );
  } catch (error) {
    return sendErrorResponse(res, error, "Failed to fetch reports.");
  }
};

const getAllReports = async (req, res) => {
  try {
    const reports = await Report.find()
      .populate("user", "name email")
      .populate("municipality")
      .populate("municipalityMessages.municipality", "name")
      .populate("municipalityMessages.admin", "name")
      .populate("clearanceSchedule.workerIds", "name role availability")
      .populate("clearanceSchedule.vehicleIds", "registrationNumber type capacity capacityUnit availability")
      .sort({ createdAt: 1 });

    const now = new Date();
    const dashboardReports = reports
      .map((report) => decorateReportForDashboard(report, now))
      .sort(compareDashboardReports);

    return res.status(200).json(dashboardReports);
  } catch (error) {
    return sendErrorResponse(res, error, "Failed to fetch all reports.");
  }
};

const updateReportStatus = async (req, res) => {
  const reportId = req.params.id;
  const { status } = req.body || {};
  const nextStatus = status === "Collected" ? "Resolved" : status;
  const displayStatus =
    status === "Collected" || status === "Resolved"
      ? "Collected"
      : status === "Scheduled for Clearance"
      ? "In Progress"
      : status;

  if (!isValidObjectId(reportId)) {
    return res.status(400).json({ message: "Invalid report ID." });
  }

  if (!allowedStatuses.includes(nextStatus)) {
    return res.status(400).json({ message: "Invalid report status." });
  }

  let session;
  try {
    if (nextStatus === "Resolved") {
      const completionMessage =
        displayStatus === "Collected"
          ? "Report marked as collected."
          : "Report marked as resolved.";
      const currentReport = await Report.findById(reportId);
      if (!currentReport) {
        return res.status(404).json({ message: "Waste report not found." });
      }
      if (currentReport.status === "Resolved") {
        return res.status(200).json({
          message: "Report is already resolved.",
          report: currentReport
        });
      }

      if (!currentReport.clearanceSchedule) {
        const completedAt = new Date();
        const completedReport = await Report.findOneAndUpdate(
          {
            _id: reportId,
            status: currentReport.status,
            $or: [
              { clearanceSchedule: { $exists: false } },
              { clearanceSchedule: null }
            ]
          },
          {
            $set: { status: "Resolved", completedAt },
            $push: {
              statusHistory: {
                from: currentReport.status,
                to: "Resolved",
                changedBy: req.user._id,
                changedAt: completedAt
              },
              activity: {
                type: "completed",
                message: "Your waste complaint has been successfully cleared.",
                actor: req.user._id,
                createdAt: completedAt
              }
            }
          },
          { new: true, runValidators: true }
        );

        if (completedReport) {
          await createReportNotification(
            completedReport,
            "status",
            "Your report status changed to Collected."
          );
          return res.status(200).json({
            message: completionMessage,
            report: completedReport
          });
        }

        const latestReport = await Report.findById(reportId);
        if (!latestReport) {
          return res.status(404).json({ message: "Waste report not found." });
        }
        if (latestReport.status === "Resolved") {
          return res.status(200).json({
            message: "Report is already resolved.",
            report: latestReport
          });
        }
        if (!latestReport.clearanceSchedule) {
          return res.status(409).json({
            message: "Report changed while being updated. Retry the status update."
          });
        }
      }

      session = await mongoose.startSession();
      let updatedReport;

      await session.withTransaction(async () => {
        const report = await Report.findById(reportId).session(session);
        if (!report) throw createHttpError(404, "Waste report not found.");
        if (report.status === "Resolved") {
          updatedReport = report;
          return;
        }

        archiveCurrentSchedule(report, "completed");
        await releaseScheduleResources(report, session);

        report.status = "Resolved";
        report.completedAt = new Date();
        addStatusHistory(report, "Resolved", req.user._id);
        appendActivity(
          report,
          "completed",
          "Your waste complaint has been successfully cleared.",
          req.user._id
        );

        await report.save({ session });
        await createReportNotification(
          report,
          "status",
          "Your report status changed to Collected.",
          session
        );
        updatedReport = report;
      });

      return res.status(200).json({
        message: completionMessage,
        report: updatedReport
      });
    }

    const report = await Report.findById(reportId);
    if (!report) {
      return res.status(404).json({ message: "Waste report not found." });
    }
    if (report.status === "Resolved") {
      return res.status(409).json({
        message: "A resolved complaint cannot be moved to another status."
      });
    }

    if (nextStatus === "Scheduled for Clearance" && !report.clearanceSchedule) {
      return res.status(400).json({
        message: "Schedule a clearance before setting this status."
      });
    }

    if (report.status === nextStatus) {
      return res.status(200).json({
        message: "Report status is unchanged.",
        report
      });
    }

    if (status === "Reported" && report.clearanceSchedule) {
      session = await mongoose.startSession();
      let updatedReport;

      await session.withTransaction(async () => {
        const currentReport = await Report.findById(reportId).session(session);
        if (!currentReport) throw createHttpError(404, "Waste report not found.");
        archiveCurrentSchedule(currentReport, "cancelled");
        await releaseScheduleResources(currentReport, session);
        currentReport.clearanceSchedule = undefined;
        currentReport.status = "Reported";
        addStatusHistory(currentReport, "Reported", req.user._id);
        appendActivity(currentReport, "status", "Complaint status changed to Reported.", req.user._id);
        await currentReport.save({ session });
        await createReportNotification(
          currentReport,
          "status",
          "Your report status changed to Reported.",
          session
        );
        updatedReport = currentReport;
      });

      return res.status(200).json({
        message: "Report status updated successfully!",
        report: updatedReport
      });
    }

    addStatusHistory(report, nextStatus, req.user._id);
    report.status = nextStatus;
    appendActivity(report, "status", `Complaint status changed to ${displayStatus}.`, req.user._id);
    await report.save();
    await createReportNotification(
      report,
      "status",
      `Your report status changed to ${displayStatus}.`
    );

    return res.status(200).json({
      message: "Report status updated successfully!",
      report
    });
  } catch (error) {
    if (
      error.code === 20 ||
      error.code === 251 ||
      /transaction numbers are only allowed|replica set|mongos/i.test(error.message || "")
    ) {
      return res.status(503).json({
        message: "This operation requires MongoDB transaction support. Configure MongoDB as a replica set."
      });
    }

    return sendErrorResponse(res, error, "Failed to update report status.");
  } finally {
    if (session) await session.endSession();
  }
};

const addAdminResponse = async (req, res) => {
  const reportId = req.params.id;
  const body = req.body || {};
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (!isValidObjectId(reportId)) {
    return res.status(400).json({ message: "Invalid report ID." });
  }
  if (!message || message.length > 2000) {
    return res.status(400).json({
      message: "Response must contain between 1 and 2000 characters."
    });
  }

  try {
    const report = await Report.findById(reportId);
    if (!report) return res.status(404).json({ message: "Waste report not found." });

    report.responses.push({ message, admin: req.user._id, createdAt: new Date() });
    appendActivity(report, "response", "The administration sent you an update.", req.user._id);
    await report.save();
    await createReportNotification(
      report,
      "response",
      "An admin has added a response to your report."
    );

    return res.status(201).json({
      message: "Response sent to the user.",
      report
    });
  } catch (error) {
    return sendErrorResponse(res, error, "Failed to save admin response.");
  }
};

const addInternalNote = async (req, res) => {
  const reportId = req.params.id;
  const body = req.body || {};
  const note = typeof body.note === "string" ? body.note.trim() : "";

  if (!isValidObjectId(reportId)) {
    return res.status(400).json({ message: "Invalid report ID." });
  }
  if (!note || note.length > 2000) {
    return res.status(400).json({
      message: "Internal note must contain between 1 and 2000 characters."
    });
  }

  try {
    const report = await Report.findById(reportId);
    if (!report) return res.status(404).json({ message: "Waste report not found." });

    report.internalNotes.push({ note, admin: req.user._id, createdAt: new Date() });
    await report.save();

    return res.status(201).json({
      message: "Internal note saved.",
      report
    });
  } catch (error) {
    return sendErrorResponse(res, error, "Failed to save internal note.");
  }
};

const setReportMunicipality = async (req, res) => {
  const reportId = req.params.id;
  const { municipalityId } = req.body || {};

  if (!isValidObjectId(reportId)) {
    return res.status(400).json({ message: "Invalid report ID." });
  }
  if (municipalityId !== null && !isValidObjectId(municipalityId)) {
    return res.status(400).json({ message: "Invalid municipality ID." });
  }

  try {
    const report = await Report.findById(reportId);
    if (!report) return res.status(404).json({ message: "Waste report not found." });

    if (municipalityId) {
      const authority = await LocalAuthority.findById(municipalityId);
      if (!authority) {
        return res.status(404).json({ message: "Municipality not found." });
      }
      if (!authority.verified) {
        return res.status(400).json({
          message: "Only verified municipality records can be assigned."
        });
      }
    }

    report.municipality = municipalityId || null;
    appendActivity(
      report,
      "municipality",
      municipalityId
        ? "A municipality has been assigned to your complaint."
        : "The municipality assignment was removed.",
      req.user._id
    );
    await report.save();

    return res.status(200).json({
      message: "Complaint municipality updated.",
      report
    });
  } catch (error) {
    return sendErrorResponse(res, error, "Failed to update complaint municipality.");
  }
};

const addMunicipalityMessage = async (req, res) => {
  const reportId = req.params.id;
  const body = req.body || {};
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (!isValidObjectId(reportId)) {
    return res.status(400).json({ message: "Invalid report ID." });
  }
  if (!message || message.length > 2000) {
    return res.status(400).json({
      message: "Message must contain between 1 and 2000 characters."
    });
  }
  if (
    body.includeComplaintDetails !== undefined &&
    typeof body.includeComplaintDetails !== "boolean"
  ) {
    return res.status(400).json({
      message: "includeComplaintDetails must be a boolean."
    });
  }

  try {
    const report = await Report.findById(reportId).populate("municipality");
    if (!report) return res.status(404).json({ message: "Waste report not found." });
    if (!report.municipality) {
      return res.status(400).json({
        message: "Assign a verified municipality before recording a message."
      });
    }
    if (!report.municipality.verified) {
      return res.status(400).json({
        message: "A verified municipality must be assigned before recording a message."
      });
    }

    const complaintDetails = body.includeComplaintDetails
      ? [
          `Report ID: ${report._id}`,
          `Area: ${report.area}`,
          `Landmark: ${report.landmark}`,
          `Waste type: ${report.wasteType}`,
          `Description: ${report.description}`,
          `Reported date: ${report.createdAt.toISOString()}`
        ].join("\n")
      : "";

    report.municipalityMessages.push({
      municipality: report.municipality._id,
      message,
      complaintDetails,
      deliveryStatus: "recorded_only",
      admin: req.user._id,
      createdAt: new Date()
    });
    appendActivity(
      report,
      "municipality",
      "A municipality communication record was saved in EcoTrack.",
      req.user._id
    );
    await report.save();

    const messageRecord = report.municipalityMessages[report.municipalityMessages.length - 1];
    return res.status(201).json({
      message: "Communication record saved in EcoTrack. It was not delivered externally.",
      messageRecord
    });
  } catch (error) {
    return sendErrorResponse(res, error, "Failed to save municipality communication.");
  }
};

const scheduleClearance = async (req, res) => {
  const reportId = req.params.id;
  const body = req.body || {};
  if (!isValidObjectId(reportId)) {
    return res.status(400).json({ message: "Invalid report ID." });
  }

  let scheduleWindow;
  let workerIds;
  let vehicleIds;
  if (!isValidObjectId(body.municipalityId)) {
    return res.status(400).json({ message: "Select a valid municipality." });
  }

  try {
    scheduleWindow = parseClearanceWindow(
      body.scheduledAt,
      body.durationMinutes
    );
    workerIds = normalizeIdList(body.workerIds, "workerIds");
    vehicleIds = normalizeIdList(body.vehicleIds, "vehicleIds");
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }

  let session;
  try {
    session = await mongoose.startSession();
    let scheduledReport;

    await session.withTransaction(async () => {
      const report = await Report.findById(reportId).session(session);
      if (!report) throw createHttpError(404, "Waste report not found.");
      if (report.status === "Resolved") {
        throw createHttpError(409, "A resolved complaint cannot be scheduled.");
      }
      const statusChanged = report.status !== "Scheduled for Clearance";

      const municipality = await LocalAuthority.findById(body.municipalityId).session(session);
      if (!municipality) {
        throw createHttpError(404, "Municipality not found.");
      }

      const oldWorkerIds = report.clearanceSchedule?.workerIds || [];
      const oldVehicleIds = report.clearanceSchedule?.vehicleIds || [];
      if (oldWorkerIds.length) {
        await Worker.updateMany(
          { _id: { $in: oldWorkerIds } },
          { $pull: { assignments: { report: report._id } } },
          { session }
        );
      }
      if (oldVehicleIds.length) {
        await Vehicle.updateMany(
          { _id: { $in: oldVehicleIds } },
          { $pull: { assignments: { report: report._id } } },
          { session }
        );
      }

      const workers = await Worker.find({ _id: { $in: workerIds } }).session(session);
      const vehicles = await Vehicle.find({ _id: { $in: vehicleIds } }).session(session);

      if (workers.length !== workerIds.length || vehicles.length !== vehicleIds.length) {
        throw createHttpError(404, "One or more selected resources were not found.");
      }

      for (const worker of workers) {
        if (String(worker.municipality) !== String(municipality._id)) {
          throw createHttpError(400, "Every worker must belong to the selected municipality.");
        }
        if (worker.availability !== "Available") {
          throw createHttpError(409, `Worker ${worker.name} is unavailable.`);
        }
        if (hasOverlappingAssignment(
          worker.assignments,
          scheduleWindow.scheduledAt,
          scheduleWindow.endAt
        )) {
          throw createHttpError(409, `Worker ${worker.name} has an overlapping assignment.`);
        }
      }

      for (const vehicle of vehicles) {
        if (String(vehicle.municipality) !== String(municipality._id)) {
          throw createHttpError(400, "Every vehicle must belong to the selected municipality.");
        }
        if (vehicle.availability !== "Available") {
          throw createHttpError(409, `Vehicle ${vehicle.registrationNumber} is unavailable.`);
        }
        if (hasOverlappingAssignment(
          vehicle.assignments,
          scheduleWindow.scheduledAt,
          scheduleWindow.endAt
        )) {
          throw createHttpError(409, `Vehicle ${vehicle.registrationNumber} has an overlapping assignment.`);
        }
      }

      if (report.clearanceSchedule) {
        archiveCurrentSchedule(report, "rescheduled");
      }

      for (const worker of workers) {
        worker.assignments.push({
          report: report._id,
          startAt: scheduleWindow.scheduledAt,
          endAt: scheduleWindow.endAt
        });
        await worker.save({ session });
      }

      for (const vehicle of vehicles) {
        vehicle.assignments.push({
          report: report._id,
          startAt: scheduleWindow.scheduledAt,
          endAt: scheduleWindow.endAt
        });
        await vehicle.save({ session });
      }

      addStatusHistory(report, "Scheduled for Clearance", req.user._id);
      report.status = "Scheduled for Clearance";
      report.municipality = municipality._id;
      report.clearanceSchedule = {
        ...scheduleWindow,
        scheduledBy: req.user._id,
        workerIds: workers.map((worker) => worker._id),
        vehicleIds: vehicles.map((vehicle) => vehicle._id),
        createdAt: new Date()
      };
      report.completedAt = null;
      appendActivity(
        report,
        "scheduled",
        "Clearance has been scheduled for your complaint.",
        req.user._id
      );
      await report.save({ session });
      if (statusChanged) {
        await createReportNotification(
          report,
          "status",
          "Your report status changed to In Progress.",
          session
        );
      }
      scheduledReport = report;
    });

    return res.status(200).json({
      message: "Clearance scheduled and resources assigned.",
      report: scheduledReport
    });
  } catch (error) {
    if (
      error.code === 20 ||
      error.code === 251 ||
      /transaction numbers are only allowed|replica set|mongos/i.test(error.message || "")
    ) {
      return res.status(503).json({
        message: "Clearance scheduling requires MongoDB transaction support. Configure MongoDB as a replica set."
      });
    }

    return sendErrorResponse(res, error, "Failed to schedule clearance.");
  } finally {
    if (session) await session.endSession();
  }
};

module.exports = {
  addAdminResponse,
  addInternalNote,
  addMunicipalityMessage,
  createReport,
  getAllReports,
  getMyReports,
  getReportImage,
  scheduleClearance,
  setReportMunicipality,
  updateReportStatus
};
