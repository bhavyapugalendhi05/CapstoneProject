const mongoose = require("mongoose");

const DEFAULT_CLEARANCE_DURATION_MINUTES = 60;
const MAX_CLEARANCE_DURATION_MINUTES = 24 * 60;

const isValidObjectId = (value) => mongoose.isObjectIdOrHexString(value);

const validateCoordinates = (coordinates) => {
  if (coordinates === undefined || coordinates === null) {
    return null;
  }

  if (
    typeof coordinates !== "object" ||
    Array.isArray(coordinates) ||
    typeof coordinates.latitude !== "number" ||
    typeof coordinates.longitude !== "number" ||
    !Number.isFinite(coordinates.latitude) ||
    !Number.isFinite(coordinates.longitude) ||
    coordinates.latitude < -90 ||
    coordinates.latitude > 90 ||
    coordinates.longitude < -180 ||
    coordinates.longitude > 180
  ) {
    throw new Error("Provide valid latitude and longitude coordinates together.");
  }

  return {
    latitude: coordinates.latitude,
    longitude: coordinates.longitude
  };
};

const normalizeIdList = (values, fieldName) => {
  if (!Array.isArray(values)) {
    throw new Error(`${fieldName} must be an array.`);
  }

  if (values.some((value) => !isValidObjectId(value))) {
    throw new Error(`${fieldName} contains an invalid ID.`);
  }

  const normalized = values.map((value) => String(value));

  if (new Set(normalized).size !== normalized.length) {
    throw new Error(`${fieldName} must not contain duplicate IDs.`);
  }

  if (normalized.length === 0) {
    throw new Error(`Select at least one ${fieldName === "workerIds" ? "worker" : "vehicle"}.`);
  }

  return normalized;
};

const parseClearanceWindow = (scheduledAt, durationMinutes, now = new Date()) => {
  if (typeof scheduledAt !== "string" && !(scheduledAt instanceof Date)) {
    throw new Error("A valid clearance date and time is required.");
  }
  if (
    typeof scheduledAt === "string" &&
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/i.test(scheduledAt)
  ) {
    throw new Error("Clearance date and time must include an ISO timezone.");
  }

  const startAt = new Date(scheduledAt);
  if (!Number.isFinite(startAt.getTime())) {
    throw new Error("A valid clearance date and time is required.");
  }

  if (startAt.getTime() <= now.getTime()) {
    throw new Error("Clearance cannot be scheduled in the past.");
  }

  const duration = durationMinutes === undefined
    ? DEFAULT_CLEARANCE_DURATION_MINUTES
    : Number(durationMinutes);

  if (
    !Number.isInteger(duration) ||
    duration < 1 ||
    duration > MAX_CLEARANCE_DURATION_MINUTES
  ) {
    throw new Error("Clearance duration must be between 1 and 1440 minutes.");
  }

  return {
    scheduledAt: startAt,
    endAt: new Date(startAt.getTime() + duration * 60 * 1000),
    durationMinutes: duration
  };
};

const hasOverlappingAssignment = (assignments, startAt, endAt) =>
  assignments.some((assignment) => {
    const assignedStart = new Date(assignment.startAt).getTime();
    const assignedEnd = new Date(assignment.endAt).getTime();
    return assignedStart < endAt.getTime() && assignedEnd > startAt.getTime();
  });

module.exports = {
  DEFAULT_CLEARANCE_DURATION_MINUTES,
  MAX_CLEARANCE_DURATION_MINUTES,
  hasOverlappingAssignment,
  isValidObjectId,
  normalizeIdList,
  parseClearanceWindow,
  validateCoordinates
};
