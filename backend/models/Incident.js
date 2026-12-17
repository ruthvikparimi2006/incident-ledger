const mongoose = require("mongoose");

/**
 * Embedded subdocument schema for postmortem remediation tasks.
 * Embedded inside Incident instead of a separate collection because action items
 * have a 1-to-few relationship with a single incident and are always viewed together.
 */
const actionItemSchema = new mongoose.Schema(
  {
    task: {
      type: String,
      required: [true, "Action item task description is required."],
      trim: true,
      minlength: [3, "Action item task must be at least 3 characters."],
      maxlength: [200, "Action item task cannot exceed 200 characters."],
    },
    owner: {
      type: String,
      required: [true, "Action item owner is required."],
      trim: true,
      minlength: [2, "Action item owner must be at least 2 characters."],
      maxlength: [60, "Action item owner cannot exceed 60 characters."],
    },
    dueDate: {
      type: Date,
      default: null,
    },
    completed: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

/**
 * Incident schema models a production or staging outage through its lifecycle.
 * References Service via ObjectId and embeds postmortem remediation actionItems.
 */
const incidentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Incident title is required."],
      trim: true,
      minlength: [5, "Incident title must be at least 5 characters."],
      maxlength: [140, "Incident title cannot exceed 140 characters."],
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: [true, "Referenced service is required."],
    },
    severity: {
      type: String,
      enum: {
        values: ["SEV1", "SEV2", "SEV3", "SEV4"],
        message: "Severity must be SEV1, SEV2, SEV3, or SEV4.",
      },
      required: [true, "Severity is required."],
      default: "SEV3",
    },
    environment: {
      type: String,
      enum: {
        values: ["production", "staging", "development"],
        message: "Environment must be production, staging, or development.",
      },
      default: "production",
    },
    status: {
      type: String,
      enum: {
        values: ["investigating", "identified", "monitoring", "resolved"],
        message: "Status must be investigating, identified, monitoring, or resolved.",
      },
      default: "investigating",
    },
    summary: {
      type: String,
      required: [true, "Incident summary is required."],
      trim: true,
      minlength: [10, "Incident summary must be at least 10 characters."],
      maxlength: [1000, "Incident summary cannot exceed 1000 characters."],
    },
    rootCause: {
      type: String,
      trim: true,
      maxlength: [1000, "Root cause cannot exceed 1000 characters."],
      default: "",
      // Enforce postmortem documentation before an incident can be marked resolved.
      validate: {
        validator: function (value) {
          if (this.status === "resolved") {
            return typeof value === "string" && value.trim().length >= 5;
          }
          return true;
        },
        message: "A root cause (at least 5 characters) is required when resolving an incident.",
      },
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    durationMinutes: {
      type: Number,
      min: [0, "Duration cannot be negative."],
      default: null,
    },
    actionItems: {
      type: [actionItemSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes tailored to dashboard filters, service health lookups, and MTTR sorting.
incidentSchema.index({ status: 1, severity: 1, createdAt: -1 });
incidentSchema.index({ status: 1, environment: 1 });
incidentSchema.index({ service: 1, status: 1, resolvedAt: -1 });

/**
 * Validates lifecycle timestamps before Mongoose runs field validators.
 * Ensures resolvedAt defaults cleanly when resolved, is never earlier than startedAt,
 * and is never set in the future. Also clears resolution fields when reopened.
 */
incidentSchema.pre("validate", function () {
  // Allow 60s tolerance for minor client/server clock skew on datetime-local inputs.
  const maxAllowedMs = Date.now() + 60000;

  if (this.startedAt && this.startedAt.getTime() > maxAllowedMs) {
    this.invalidate("startedAt", "Start time cannot be in the future.");
  }

  if (this.status === "resolved") {
    if (!this.resolvedAt) {
      this.resolvedAt = new Date();
    }
    if (this.startedAt && this.resolvedAt.getTime() < this.startedAt.getTime()) {
      this.invalidate("resolvedAt", "Resolved time cannot be earlier than incident start time.");
    }
    if (this.resolvedAt.getTime() > maxAllowedMs) {
      this.invalidate("resolvedAt", "Resolved time cannot be in the future.");
    }
  } else {
    this.resolvedAt = null;
    this.durationMinutes = null;
  }
});

/**
 * Automatically computes durationMinutes (MTTR) whenever a resolved incident is saved.
 * Controllers update incidents via findById + save() so pre("validate") and pre("save")
 * always run with full document context.
 */
incidentSchema.pre("save", function () {
  if (this.status === "resolved" && this.resolvedAt) {
    const startMs = this.startedAt ? this.startedAt.getTime() : Date.now();
    const endMs = this.resolvedAt.getTime();
    this.durationMinutes = Math.max(0, Math.round((endMs - startMs) / 60000));
  } else {
    this.resolvedAt = null;
    this.durationMinutes = null;
  }
});

module.exports = mongoose.model("Incident", incidentSchema);
