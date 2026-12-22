const LocalAuthority = require("../models/LocalAuthority");
const Vehicle = require("../models/Vehicle");
const Worker = require("../models/Worker");
const { isValidObjectId } = require("../utils/clearanceValidation");
const { sendErrorResponse } = require("../utils/errorResponse");

const workerAvailabilityValues = ["Available", "On Duty", "Unavailable"];
const vehicleAvailabilityValues = ["Available", "Unavailable", "Maintenance"];

const validateMunicipality = async (municipalityId) => {
  if (!isValidObjectId(municipalityId)) return false;
  return Boolean(await LocalAuthority.exists({ _id: municipalityId }));
};

const getWorkers = async (req, res) => {
  try {
    const filter = {};
    if (req.query.municipalityId) {
      if (!isValidObjectId(req.query.municipalityId)) {
        return res.status(400).json({ message: "Invalid municipality ID." });
      }
      filter.municipality = req.query.municipalityId;
    }

    const workers = await Worker.find(filter)
      .populate("municipality", "name type district")
      .sort({ name: 1 });
    const counts = {
      total: workers.length,
      available: workers.filter((worker) =>
        worker.availability === "Available" && worker.assignments.length === 0
      ).length,
      assigned: workers.filter((worker) => worker.assignments.length > 0).length,
      onDuty: workers.filter((worker) => worker.availability === "On Duty").length,
      unavailable: workers.filter((worker) => worker.availability === "Unavailable").length
    };

    return res.status(200).json({ workers, counts });
  } catch (error) {
    return sendErrorResponse(res, error, "Failed to fetch workers.");
  }
};

const createWorker = async (req, res) => {
  const { name, employeeId, role, phone, municipalityId } = req.body || {};
  if (typeof name !== "string" || !name.trim() || name.trim().length > 120) {
    return res.status(400).json({ message: "A worker name is required (maximum 120 characters)." });
  }
  if (!(await validateMunicipality(municipalityId))) {
    return res.status(400).json({ message: "Select a valid municipality." });
  }
  if (employeeId !== undefined && (typeof employeeId !== "string" || employeeId.trim().length > 80)) {
    return res.status(400).json({ message: "Employee ID must be a string of at most 80 characters." });
  }

  try {
    const worker = await Worker.create({
      name: name.trim(),
      employeeId: employeeId?.trim() || undefined,
      role: typeof role === "string" ? role.trim() : "",
      phone: typeof phone === "string" ? phone.trim() : "",
      municipality: municipalityId
    });
    return res.status(201).json({ message: "Worker created.", worker });
  } catch (error) {
    return sendErrorResponse(res, error, "Failed to create worker.");
  }
};

const updateWorker = async (req, res) => {
  const body = req.body || {};
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid worker ID." });
  }

  const allowedFields = ["name", "employeeId", "role", "phone", "availability", "municipalityId"];
  if (Object.keys(body).some((key) => !allowedFields.includes(key))) {
    return res.status(400).json({ message: "Request contains unsupported worker fields." });
  }

  try {
    const worker = await Worker.findById(req.params.id);
    if (!worker) return res.status(404).json({ message: "Worker not found." });

    if (body.availability !== undefined) {
      if (!workerAvailabilityValues.includes(body.availability)) {
        return res.status(400).json({ message: "Invalid worker availability." });
      }
      if (
        body.availability !== "Available" &&
        worker.assignments.length > 0
      ) {
        return res.status(409).json({
          message: "Release or complete assigned work before changing this worker's availability."
        });
      }
      worker.availability = body.availability;
    }

    if (body.name !== undefined) {
      if (typeof body.name !== "string" || !body.name.trim() || body.name.trim().length > 120) {
        return res.status(400).json({ message: "Worker name is required (maximum 120 characters)." });
      }
      worker.name = body.name.trim();
    }
    if (body.employeeId !== undefined) {
      if (typeof body.employeeId !== "string" || body.employeeId.trim().length > 80) {
        return res.status(400).json({ message: "Employee ID must be a string of at most 80 characters." });
      }
      worker.employeeId = body.employeeId.trim() || undefined;
    }
    if (body.role !== undefined) {
      if (typeof body.role !== "string" || body.role.length > 100) {
        return res.status(400).json({ message: "Worker role must be at most 100 characters." });
      }
      worker.role = body.role.trim();
    }
    if (body.phone !== undefined) {
      if (typeof body.phone !== "string" || body.phone.length > 40) {
        return res.status(400).json({ message: "Worker phone must be at most 40 characters." });
      }
      worker.phone = body.phone.trim();
    }
    if (body.municipalityId !== undefined) {
      if (worker.assignments.length > 0) {
        return res.status(409).json({ message: "A worker with assigned work cannot be reassigned to another municipality." });
      }
      if (!(await validateMunicipality(body.municipalityId))) {
        return res.status(400).json({ message: "Select a valid municipality." });
      }
      worker.municipality = body.municipalityId;
    }

    await worker.save();
    return res.status(200).json({ message: "Worker updated.", worker });
  } catch (error) {
    return sendErrorResponse(res, error, "Failed to update worker.");
  }
};

const getVehicles = async (req, res) => {
  try {
    const filter = {};
    if (req.query.municipalityId) {
      if (!isValidObjectId(req.query.municipalityId)) {
        return res.status(400).json({ message: "Invalid municipality ID." });
      }
      filter.municipality = req.query.municipalityId;
    }

    const vehicles = await Vehicle.find(filter)
      .populate("municipality", "name type district")
      .sort({ registrationNumber: 1 });
    const counts = {
      total: vehicles.length,
      available: vehicles.filter((vehicle) =>
        vehicle.availability === "Available" && vehicle.assignments.length === 0
      ).length,
      assigned: vehicles.filter((vehicle) => vehicle.assignments.length > 0).length,
      maintenance: vehicles.filter((vehicle) => vehicle.availability === "Maintenance").length,
      unavailable: vehicles.filter((vehicle) => vehicle.availability === "Unavailable").length
    };

    return res.status(200).json({ vehicles, counts });
  } catch (error) {
    return sendErrorResponse(res, error, "Failed to fetch vehicles.");
  }
};

const createVehicle = async (req, res) => {
  const body = req.body || {};
  const {
    registrationNumber,
    type,
    capacity,
    capacityUnit,
    municipalityId
  } = body;

  if (
    typeof registrationNumber !== "string" ||
    !registrationNumber.trim() ||
    registrationNumber.trim().length > 30
  ) {
    return res.status(400).json({ message: "A valid vehicle registration number is required." });
  }
  if (typeof type !== "string" || !type.trim() || type.trim().length > 80) {
    return res.status(400).json({ message: "A vehicle type is required (maximum 80 characters)." });
  }
  if (typeof capacity !== "number" || !Number.isFinite(capacity) || capacity <= 0) {
    return res.status(400).json({ message: "Vehicle capacity must be a positive number." });
  }
  if (!(await validateMunicipality(municipalityId))) {
    return res.status(400).json({ message: "Select a valid municipality." });
  }

  try {
    const vehicle = await Vehicle.create({
      registrationNumber: registrationNumber.trim(),
      type: type.trim(),
      capacity,
      capacityUnit: typeof capacityUnit === "string" ? capacityUnit.trim() : "tonnes",
      municipality: municipalityId
    });
    return res.status(201).json({ message: "Vehicle created.", vehicle });
  } catch (error) {
    return sendErrorResponse(res, error, "Failed to create vehicle.");
  }
};

const updateVehicle = async (req, res) => {
  const body = req.body || {};
  if (!isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: "Invalid vehicle ID." });
  }

  const allowedFields = [
    "registrationNumber",
    "type",
    "capacity",
    "capacityUnit",
    "availability",
    "municipalityId"
  ];
  if (Object.keys(body).some((key) => !allowedFields.includes(key))) {
    return res.status(400).json({ message: "Request contains unsupported vehicle fields." });
  }

  try {
    const vehicle = await Vehicle.findById(req.params.id);
    if (!vehicle) return res.status(404).json({ message: "Vehicle not found." });

    if (body.availability !== undefined) {
      if (!vehicleAvailabilityValues.includes(body.availability)) {
        return res.status(400).json({ message: "Invalid vehicle availability." });
      }
      if (
        body.availability !== "Available" &&
        vehicle.assignments.length > 0
      ) {
        return res.status(409).json({
          message: "Release or complete assigned work before changing this vehicle's availability."
        });
      }
      vehicle.availability = body.availability;
    }

    if (body.registrationNumber !== undefined) {
      if (
        typeof body.registrationNumber !== "string" ||
        !body.registrationNumber.trim() ||
        body.registrationNumber.trim().length > 30
      ) {
        return res.status(400).json({ message: "A valid vehicle registration number is required." });
      }
      vehicle.registrationNumber = body.registrationNumber.trim();
    }
    if (body.type !== undefined) {
      if (typeof body.type !== "string" || !body.type.trim() || body.type.trim().length > 80) {
        return res.status(400).json({ message: "Vehicle type is required (maximum 80 characters)." });
      }
      vehicle.type = body.type.trim();
    }
    if (body.capacity !== undefined) {
      if (typeof body.capacity !== "number" || !Number.isFinite(body.capacity) || body.capacity <= 0) {
        return res.status(400).json({ message: "Vehicle capacity must be a positive number." });
      }
      vehicle.capacity = body.capacity;
    }
    if (body.capacityUnit !== undefined) {
      if (typeof body.capacityUnit !== "string" || body.capacityUnit.length > 24) {
        return res.status(400).json({ message: "Capacity unit must be at most 24 characters." });
      }
      vehicle.capacityUnit = body.capacityUnit.trim();
    }
    if (body.municipalityId !== undefined) {
      if (vehicle.assignments.length > 0) {
        return res.status(409).json({ message: "A vehicle with assigned work cannot be reassigned to another municipality." });
      }
      if (!(await validateMunicipality(body.municipalityId))) {
        return res.status(400).json({ message: "Select a valid municipality." });
      }
      vehicle.municipality = body.municipalityId;
    }

    await vehicle.save();
    return res.status(200).json({ message: "Vehicle updated.", vehicle });
  } catch (error) {
    return sendErrorResponse(res, error, "Failed to update vehicle.");
  }
};

module.exports = {
  createVehicle,
  createWorker,
  getVehicles,
  getWorkers,
  updateVehicle,
  updateWorker
};
