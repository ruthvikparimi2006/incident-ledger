/**
 * Fallback middleware for unmatched API routes.
 * Creates a 404 Error and forwards it to the centralized errorHandler.
 */
function notFound(req, res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
}

/**
 * Centralized Express error-handling middleware.
 * Normalizes Mongoose, MongoDB, JSON parsing, and custom operational errors
 * into a consistent JSON shape: { message, errors? }.
 */
function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal server error.";
  let errors = err.errorsList || undefined;

  // Invalid JSON body sent by client
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    statusCode = 400;
    message = "Malformed JSON in request body.";
  }

  // Mongoose invalid ObjectId cast error (truncate raw value to avoid echoing large payloads)
  if (err.name === "CastError") {
    statusCode = 400;
    const safeValue = String(err.value ?? "").slice(0, 50);
    message = `Invalid value for ${err.path}: ${safeValue}`;
  }

  // Mongoose schema validation error
  if (err.name === "ValidationError") {
    statusCode = 400;
    message = "Validation failed.";
    errors = Object.values(err.errors).map((fieldErr) => ({
      field: fieldErr.path,
      message: fieldErr.message,
    }));
  }

  // MongoDB unique index violation (e.g., duplicate service name)
  if (err.code === 11000) {
    statusCode = 409;
    const duplicateField = Object.keys(err.keyPattern || {})[0] || "field";
    message = `A record with that ${duplicateField} already exists.`;
  }

  if (statusCode >= 500) {
    console.error(`[ERROR] ${req.method} ${req.originalUrl}:`, err);
    // Never expose raw internal/database error messages on unexpected 500 responses.
    message = "Internal server error.";
  }

  res.status(statusCode).json({
    message,
    ...(errors ? { errors } : {}),
  });
}

module.exports = {
  notFound,
  errorHandler,
};
