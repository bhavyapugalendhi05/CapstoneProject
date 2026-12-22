
const LocalAuthority = require("../models/LocalAuthority");
const { isValidObjectId } = require("../utils/clearanceValidation");
const { sendErrorResponse } = require("../utils/errorResponse");

const searchAuthority = async (req, res) => {
  try {
    const { location } = req.query;

    if (!location || !location.trim()) {
      return res.status(400).json({
        message: "Please provide a location."
      });
    }

    const searchTerm = location.trim();

    // 1. Exact authority name
    let authorities = await LocalAuthority.find({
      name: { $regex: `^${searchTerm}$`, $options: "i" }
    });

    // 2. Exact covered area
    if (authorities.length === 0) {
      authorities = await LocalAuthority.find({
        coveredAreas: { $regex: `^${searchTerm}$`, $options: "i" }
      });
    }

    // 3. Partial name or area match
    if (authorities.length === 0) {
      authorities = await LocalAuthority.find({
        $or: [
          { name: { $regex: searchTerm, $options: "i" } },
          { coveredAreas: { $regex: searchTerm, $options: "i" } }
        ]
      });
    }

    // 4. District fallback
    if (authorities.length === 0) {
      authorities = await LocalAuthority.find({
        district: { $regex: `^${searchTerm}$`, $options: "i" }
      });
    }

    res.status(200).json(authorities);

  } catch (error) {
    res.status(500).json({
      message: "Failed to search local authorities.",
      error: error.message
    });
  }
};

const getAuthoritiesForAdmin = async (req, res) => {
  try {
    const authorities = await LocalAuthority.find().sort({ district: 1, name: 1 });
    return res.status(200).json(authorities);
  } catch (error) {
    return sendErrorResponse(res, error, "Failed to fetch municipalities.");
  }
};

const updateAuthority = async (req, res) => {
  const { id } = req.params;
  const body = req.body || {};
  const fields = [
    "name",
    "type",
    "district",
    "state",
    "officeAddress",
    "officeLatitude",
    "officeLongitude",
    "phone",
    "email",
    "headOfficerName",
    "headOfficerDesignation",
    "coveredAreas",
    "verified",
    "verificationSource"
  ];

  if (!isValidObjectId(id)) {
    return res.status(400).json({ message: "Invalid municipality ID." });
  }
  if (Object.keys(body).some((key) => !fields.includes(key))) {
    return res.status(400).json({ message: "Request contains unsupported municipality fields." });
  }
  if (body.verified !== undefined && typeof body.verified !== "boolean") {
    return res.status(400).json({ message: "verified must be a boolean." });
  }
  if (body.verified === true) {
    if (
      typeof body.verificationSource !== "string" ||
      !body.verificationSource.trim()
    ) {
      return res.status(400).json({
        message: "Provide an official verification source before marking municipality information verified."
      });
    }
  }

  const stringLimits = {
    name: 150,
    district: 100,
    state: 100,
    officeAddress: 300,
    phone: 50,
    email: 254,
    headOfficerName: 120,
    headOfficerDesignation: 120,
    verificationSource: 500
  };
  for (const [field, maximum] of Object.entries(stringLimits)) {
    if (
      body[field] !== undefined &&
      (typeof body[field] !== "string" || body[field].length > maximum)
    ) {
      return res.status(400).json({
        message: `${field} must be a string of at most ${maximum} characters.`
      });
    }
  }
  if (
    typeof body.email === "string" &&
    body.email.trim() &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())
  ) {
    return res.status(400).json({ message: "Provide a valid official email address." });
  }
  if (
    body.coveredAreas !== undefined &&
    (
      !Array.isArray(body.coveredAreas) ||
      body.coveredAreas.length > 100 ||
      body.coveredAreas.some((area) => typeof area !== "string" || area.length > 150)
    )
  ) {
    return res.status(400).json({
      message: "coveredAreas must contain no more than 100 strings of up to 150 characters."
    });
  }

  try {
    const authority = await LocalAuthority.findById(id);
    if (!authority) {
      return res.status(404).json({ message: "Municipality not found." });
    }

    for (const field of fields) {
      if (body[field] === undefined) continue;

      const value = body[field];
      if (["officeLatitude", "officeLongitude"].includes(field)) {
        if (value !== null && (typeof value !== "number" || !Number.isFinite(value))) {
          return res.status(400).json({ message: `${field} must be a number or null.` });
        }
      } else if (field === "coveredAreas") {
        if (!Array.isArray(value) || value.some((area) => typeof area !== "string")) {
          return res.status(400).json({ message: "coveredAreas must be an array of strings." });
        }
      } else if (field !== "verified" && typeof value !== "string") {
        return res.status(400).json({ message: `${field} must be a string.` });
      }

      authority[field] = typeof value === "string" ? value.trim() : value;
    }

    if (body.verified === true) {
      authority.verifiedAt = new Date();
      authority.lastVerifiedBy = req.user._id;
    } else if (body.verified === false) {
      authority.verifiedAt = null;
      authority.lastVerifiedBy = null;
      authority.verificationSource = "";
    }

    await authority.save();
    return res.status(200).json({
      message: "Municipality information updated.",
      authority
    });
  } catch (error) {
    return sendErrorResponse(res, error, "Failed to update municipality information.");
  }
};

module.exports = {
  getAuthoritiesForAdmin,
  searchAuthority,
  updateAuthority
};
