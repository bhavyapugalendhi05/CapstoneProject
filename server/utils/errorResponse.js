const sendErrorResponse = (res, error, fallbackMessage) => {
  if (Number.isInteger(error.statusCode)) {
    return res.status(error.statusCode).json({ message: error.message });
  }

  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({
      message: error.message || "Invalid request data."
    });
  }

  if (error.code === 11000) {
    return res.status(409).json({
      message: "A record with the supplied unique value already exists."
    });
  }

  console.error(fallbackMessage, error);
  return res.status(500).json({ message: fallbackMessage });
};

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

module.exports = {
  createHttpError,
  sendErrorResponse
};
