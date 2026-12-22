const test = require("node:test");
const assert = require("node:assert/strict");
const Report = require("../models/Report");
const { getAllReports } = require("../controllers/reportController");
const {
  classifyWasteType,
  compareDashboardReports,
  decorateReportForDashboard,
  getOverdueDetails
} = require("../utils/reportClassification");

const fixedNow = new Date("2030-01-10T12:00:00.000Z");
const day = 24 * 60 * 60 * 1000;

test("waste priority classification assigns the specified initial levels", () => {
  assert.equal(classifyWasteType("Medical Waste").priority, "Critical");
  assert.equal(classifyWasteType("Hazardous Chemical Waste").priority, "Critical");
  assert.equal(classifyWasteType("Electronic Waste").priority, "High");
  assert.equal(classifyWasteType("Industrial Hazardous Waste").priority, "High");
  assert.equal(classifyWasteType("Plastic").priority, "Medium");
  assert.equal(classifyWasteType("Mixed Waste").priority, "Medium");
  assert.equal(classifyWasteType("Paper Waste").priority, "Low");
  assert.equal(classifyWasteType("Cardboard").priority, "Low");
  assert.equal(
    classifyWasteType("Other Non-Hazardous Recyclable Waste").priority,
    "Low"
  );
  assert.equal(classifyWasteType("Unlisted material").priority, "Medium");
});

test("overdue identification uses server time, a strict three-day threshold, and current status", () => {
  assert.deepEqual(
    getOverdueDetails(
      { status: "Reported", createdAt: new Date(fixedNow.getTime() - 4 * day) },
      fixedNow
    ),
    { isOverdue: true, daysPending: 4 }
  );
  assert.deepEqual(
    getOverdueDetails(
      { status: "In Progress", createdAt: new Date(fixedNow.getTime() - 3 * day) },
      fixedNow
    ),
    { isOverdue: false, daysPending: 3 }
  );
  for (const status of ["Resolved", "Collected"]) {
    assert.deepEqual(
      getOverdueDetails(
        { status, createdAt: new Date(fixedNow.getTime() - 8 * day) },
        fixedNow
      ),
      { isOverdue: false, daysPending: null }
    );
  }
});

test("existing reports get safe calculated values and report sorting honors priority then age", () => {
  const oldReport = decorateReportForDashboard(
    {
      wasteType: "Paper Waste",
      status: "Reported",
      createdAt: new Date(fixedNow.getTime() - 5 * day)
    },
    fixedNow
  );
  assert.equal(oldReport.priority, "Low");
  assert.equal(oldReport.priorityReasonCode, "paper");
  assert.equal(oldReport.isOverdue, true);

  const reports = [
    { priority: "Low", createdAt: new Date("2030-01-01T00:00:00Z") },
    { priority: "Critical", createdAt: new Date("2030-01-08T00:00:00Z") },
    { priority: "Critical", createdAt: new Date("2030-01-02T00:00:00Z") }
  ].sort(compareDashboardReports);
  assert.deepEqual(
    reports.map((report) => report.createdAt.toISOString()),
    ["2030-01-02T00:00:00.000Z", "2030-01-08T00:00:00.000Z", "2030-01-01T00:00:00.000Z"]
  );
});

test("admin report API returns live priority and overdue details in priority order", async () => {
  const originalFind = Report.find;
  const now = new Date();
  const records = [
    {
      _id: "critical-new",
      wasteType: "Medical Waste",
      status: "Reported",
      createdAt: new Date(now.getTime() - day)
    },
    {
      _id: "low-overdue",
      wasteType: "Paper Waste",
      status: "In Progress",
      createdAt: new Date(now.getTime() - 8 * day)
    },
    {
      _id: "critical-old",
      wasteType: "Medical Waste",
      status: "Reported",
      createdAt: new Date(now.getTime() - 9 * day)
    },
    {
      _id: "collected",
      wasteType: "Plastic",
      status: "Resolved",
      createdAt: new Date(now.getTime() - 10 * day)
    }
  ];
  let sortValue;
  const query = {
    populate() {
      return this;
    },
    sort(sort) {
      sortValue = sort;
      return Promise.resolve(records);
    }
  };
  Report.find = () => query;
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
    await getAllReports({}, response);
    assert.deepEqual(sortValue, { createdAt: 1 });
    assert.equal(response.statusCode, 200);
    assert.deepEqual(
      response.body.map((report) => report._id),
      ["critical-old", "critical-new", "collected", "low-overdue"]
    );
    assert.equal(response.body[0].priority, "Critical");
    assert.equal(response.body[0].isOverdue, true);
    assert.equal(response.body[2].isOverdue, false);
    assert.equal(response.body[3].isOverdue, true);
  } finally {
    Report.find = originalFind;
  }
});
