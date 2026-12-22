const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;
const OVERDUE_AFTER_DAYS = 3;

const priorityOrder = {
  Critical: 0,
  High: 1,
  Medium: 2,
  Low: 3
};

const classifications = {
  "medical waste": { priority: "Critical", reasonCode: "medical" },
  medical: { priority: "Critical", reasonCode: "medical" },
  "biomedical waste": { priority: "Critical", reasonCode: "biomedical" },
  biomedical: { priority: "Critical", reasonCode: "biomedical" },
  "hazardous chemical waste": { priority: "Critical", reasonCode: "hazardousChemical" },
  "toxic waste": { priority: "Critical", reasonCode: "toxic" },
  toxic: { priority: "Critical", reasonCode: "toxic" },
  "electronic waste": { priority: "High", reasonCode: "electronic" },
  "e-waste": { priority: "High", reasonCode: "electronic" },
  "sharp or dangerous waste": { priority: "High", reasonCode: "sharpDangerous" },
  "sharp waste": { priority: "High", reasonCode: "sharpDangerous" },
  "industrial hazardous waste": { priority: "High", reasonCode: "industrialHazardous" },
  "plastic waste": { priority: "Medium", reasonCode: "plastic" },
  plastic: { priority: "Medium", reasonCode: "plastic" },
  "mixed waste": { priority: "Medium", reasonCode: "mixed" },
  mixed: { priority: "Medium", reasonCode: "mixed" },
  "general garbage": { priority: "Medium", reasonCode: "generalGarbage" },
  garbage: { priority: "Medium", reasonCode: "generalGarbage" },
  household: { priority: "Medium", reasonCode: "household" },
  "household waste": { priority: "Medium", reasonCode: "household" },
  construction: { priority: "Medium", reasonCode: "construction" },
  "construction waste": { priority: "Medium", reasonCode: "construction" },
  "paper waste": { priority: "Low", reasonCode: "paper" },
  paper: { priority: "Low", reasonCode: "paper" },
  cardboard: { priority: "Low", reasonCode: "cardboard" },
  "garden waste": { priority: "Low", reasonCode: "garden" },
  garden: { priority: "Low", reasonCode: "garden" },
  "other non-hazardous recyclable waste": {
    priority: "Low",
    reasonCode: "otherRecyclable"
  }
};

const classifyWasteType = (wasteType) => {
  const normalizedType =
    typeof wasteType === "string"
      ? wasteType.trim().toLowerCase().replace(/\s+/g, " ")
      : "";

  return classifications[normalizedType] || {
    priority: "Medium",
    reasonCode: "unclassified"
  };
};

const getOverdueDetails = (report, now = new Date()) => {
  const createdAt = new Date(report.createdAt);
  const isResolved = ["Resolved", "Collected"].includes(report.status);

  if (Number.isNaN(createdAt.getTime())) {
    return { isOverdue: false, daysPending: null };
  }

  const elapsedMilliseconds = Math.max(0, now.getTime() - createdAt.getTime());
  const daysPending = Math.floor(elapsedMilliseconds / DAY_IN_MILLISECONDS);

  return {
    isOverdue:
      !isResolved &&
      elapsedMilliseconds > OVERDUE_AFTER_DAYS * DAY_IN_MILLISECONDS,
    daysPending: isResolved ? null : daysPending
  };
};

const decorateReportForDashboard = (report, now = new Date()) => {
  const record =
    typeof report.toObject === "function" ? report.toObject() : { ...report };
  const { priority, reasonCode } = classifyWasteType(record.wasteType);

  return {
    ...record,
    priority,
    priorityReasonCode: reasonCode,
    ...getOverdueDetails(record, now)
  };
};

const compareDashboardReports = (left, right) => {
  const priorityDifference =
    priorityOrder[left.priority] - priorityOrder[right.priority];
  if (priorityDifference !== 0) return priorityDifference;

  const leftDate = new Date(left.createdAt).getTime();
  const rightDate = new Date(right.createdAt).getTime();
  return leftDate - rightDate;
};

module.exports = {
  classifyWasteType,
  compareDashboardReports,
  decorateReportForDashboard,
  getOverdueDetails,
  priorityOrder
};
