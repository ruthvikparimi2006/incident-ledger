const mongoose = require("mongoose");

/**
 * Service schema represents an independent microservice or component owned by a team.
 * Kept in its own collection (referenced by Incident) so service metadata can be updated
 * in one place and duplicate service names are prevented via a unique index.
 */
const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Service name is required."],
      unique: true,
      trim: true,
      lowercase: true,
      minlength: [2, "Service name must be at least 2 characters."],
      maxlength: [60, "Service name cannot exceed 60 characters."],
    },
    ownerTeam: {
      type: String,
      required: [true, "Owner team is required."],
      trim: true,
      minlength: [2, "Owner team must be at least 2 characters."],
      maxlength: [60, "Owner team cannot exceed 60 characters."],
    },
    tier: {
      type: String,
      enum: {
        values: ["critical", "high", "standard"],
        message: "Tier must be critical, high, or standard.",
      },
      default: "standard",
    },
    description: {
      type: String,
      trim: true,
      maxlength: [300, "Description cannot exceed 300 characters."],
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Service", serviceSchema);
