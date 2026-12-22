const multer = require("multer");

const maximumImageSize = 5 * 1024 * 1024;
const allowedTypes = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp"
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maximumImageSize,
    files: 5
  },
  fileFilter(req, file, callback) {
    const extension = file.originalname
      .slice(file.originalname.lastIndexOf("."))
      .toLowerCase();
    if (allowedTypes[extension] !== file.mimetype) {
      return callback(new Error("Only JPG, JPEG, PNG, and WEBP images are allowed."));
    }
    return callback(null, true);
  }
});

const parseReportImages = (req, res, next) => {
  upload.array("images", 5)(req, res, (error) => {
    if (!error) return next();

    if (error instanceof multer.MulterError) {
      const message =
        error.code === "LIMIT_FILE_SIZE"
          ? "Each image must be 5 MB or smaller."
          : error.code === "LIMIT_FILE_COUNT" || error.code === "LIMIT_UNEXPECTED_FILE"
            ? "A report can include up to 5 images."
            : "Unable to process the uploaded images.";
      return res.status(400).json({ message });
    }

    return res.status(400).json({ message: error.message });
  });
};

const getActualImageType = (buffer) => {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return "image/jpeg";
  }

  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return "image/png";
  }

  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }

  return null;
};

const validateReportImages = (files = []) => {
  if (files.length > 5) return "A report can include up to 5 images.";

  for (const file of files) {
    const extension = file.originalname
      .slice(file.originalname.lastIndexOf("."))
      .toLowerCase();
    const actualType = getActualImageType(file.buffer);

    if (
      !actualType ||
      allowedTypes[extension] !== file.mimetype ||
      file.mimetype !== actualType
    ) {
      return "The uploaded file content does not match a supported image format.";
    }
    if (file.size > maximumImageSize) {
      return "Each image must be 5 MB or smaller.";
    }
  }

  return null;
};

module.exports = {
  maximumImageSize,
  parseReportImages,
  validateReportImages
};
