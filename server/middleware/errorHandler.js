const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  let status = err.status || 500;
  let message = err.message || "Internal Server Error";

  if (err.name === "ValidationError") {
    status = 400;
    message = Object.values(err.errors)
      .map((error) => error.message)
      .join(", ");
  }

  if (err.code === 11000) {
    status = 409;
    const field = Object.keys(err.keyValue || {})[0] || "Field";
    message = `${field} already exists`;
  }

  if (err.name === "CastError") {
    status = 400;
    message = "Invalid resource identifier";
  }

  if (err.name === "MulterError") {
    status = 400;
    message =
      err.code === "LIMIT_FILE_SIZE"
        ? "Uploaded file exceeds the 5 MB limit"
        : err.field === "imageFile"
          ? "Invalid product image upload"
          : "Invalid payment proof upload";
  }

  if (process.env.NODE_ENV !== "test") {
    console.error("Server Error:", err);
  }

  return res.status(status).json({
    message,
  });
};

module.exports = errorHandler;
