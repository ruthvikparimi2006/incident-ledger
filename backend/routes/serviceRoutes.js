const express = require("express");
const { body } = require("express-validator");
const {
  getServices,
  createService,
  updateService,
  deleteService,
} = require("../controllers/serviceController");
const {
  asyncHandler,
  validateObjectId,
  handleValidationErrors,
} = require("../middleware/validateRequest");

const router = express.Router();

const createServiceRules = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Service name is required.")
    .isLength({ min: 2, max: 60 })
    .withMessage("Service name must be between 2 and 60 characters."),
  body("ownerTeam")
    .trim()
    .notEmpty()
    .withMessage("Owner team is required.")
    .isLength({ min: 2, max: 60 })
    .withMessage("Owner team must be between 2 and 60 characters."),
  body("tier")
    .optional()
    .isIn(["critical", "high", "standard"])
    .withMessage("Tier must be critical, high, or standard."),
  body("description")
    .optional()
    .trim()
    .isLength({ max: 300 })
    .withMessage("Description cannot exceed 300 characters."),
];

const updateServiceRules = [
  body("name")
    .optional()
    .trim()
    .isLength({ min: 2, max: 60 })
    .withMessage("Service name must be between 2 and 60 characters."),
  body("ownerTeam")
    .optional()
    .trim()
    .isLength({ min: 2, max: 60 })
    .withMessage("Owner team must be between 2 and 60 characters."),
  body("tier")
    .optional()
    .isIn(["critical", "high", "standard"])
    .withMessage("Tier must be critical, high, or standard."),
  body("description")
    .optional()
    .trim()
    .isLength({ max: 300 })
    .withMessage("Description cannot exceed 300 characters."),
];

router.get("/", asyncHandler(getServices));
router.post("/", createServiceRules, handleValidationErrors, asyncHandler(createService));
router.patch(
  "/:id",
  validateObjectId("id"),
  updateServiceRules,
  handleValidationErrors,
  asyncHandler(updateService)
);
router.delete("/:id", validateObjectId("id"), asyncHandler(deleteService));

module.exports = router;
