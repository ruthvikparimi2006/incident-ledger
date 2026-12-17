const mongoose = require("mongoose");
const { validationResult } = require("express-validator");

/**
 * Wraps async Express route handlers so any rejected promise is forwarded
 * to errorHandler via next(), avoiding unhandled promise rejections in Express 4.
 */
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Validates that a route parameter (e.g., :id or :actionId) is a valid MongoDB ObjectId
 * before the controller touches the database.
 */
function validateObjectId(paramName = "id") {
  return (req, res, next) => {
    const value = req.params[paramName];
    if (!mongoose.Types.ObjectId.isValid(value)) {
      return res.status(400).json({
        message: `Invalid ${paramName} format.`,
      });
    }
    return next();
  };
}

/**
 * Inspects express-validator results and returns a structured 400 response
 * if any request body or query validation rules failed.
 */
function handleValidationErrors(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    return res.status(400).json({
      message: "Validation failed.",
      errors: result.array().map((item) => ({
        field: item.path,
        message: item.msg,
      })),
    });
  }
  return next();
}

module.exports = {
  asyncHandler,
  validateObjectId,
  handleValidationErrors,
};
