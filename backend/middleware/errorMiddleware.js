import mongoose from "mongoose";

export function notFound(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

export function requireDbConnected(req, res, next) {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      message:
        "Database is currently disconnected. Verify MongoDB Atlas IP whitelist or MongoDB connection.",
    });
  }
  next();
}

export function errorHandler(err, _req, res, _next) {
  if (
    err?.name === "MongooseError" &&
    /buffering timed out/i.test(err.message || "")
  ) {
    return res.status(503).json({
      message:
        "Database connection unavailable. Verify MongoDB Atlas IP whitelist or MongoDB connection.",
    });
  }
  if (err?.name === "MulterError") {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ message: "Uploaded file exceeds maximum allowed size" });
    }
    return res.status(400).json({ message: err.message || "File upload error" });
  }

  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || "record";
    return res.status(409).json({ message: `Duplicate ${field} already exists` });
  }

  if (err?.name === "ValidationError") {
    const firstMsg = Object.values(err.errors || {})[0]?.message || "Validation error";
    return res.status(400).json({ message: firstMsg });
  }

  if (err?.name === "CastError") {
    return res.status(400).json({ message: "Invalid resource identifier" });
  }

  const statusCode = err?.statusCode || 500;
  const message = statusCode < 500 ? err.message : "Internal server error";

  if (statusCode >= 500 && process.env.NODE_ENV !== "test") {
    console.error("Server error:", err?.message || err);
  }

  res.status(statusCode).json({ message });
}
