import mongoose from "mongoose";

const jobReportSchema = new mongoose.Schema(
  {
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    source: {
      type: String,
      enum: ["internal", "external"],
      required: true,
    },
    internalJob: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Job",
      default: null,
    },
    externalJobId: {
      type: String,
      default: null,
    },
    jobSnapshot: {
      title: { type: String, required: true },
      companyName: { type: String, default: "" },
      redirectUrl: { type: String, default: "" },
    },
    reason: {
      type: String,
      enum: ["spam", "scam", "misleading", "inappropriate", "expired", "other"],
      required: true,
    },
    details: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: "",
    },
    status: {
      type: String,
      enum: ["open", "reviewed", "dismissed", "action_taken"],
      default: "open",
      index: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    resolutionNote: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

const JobReport = mongoose.model("JobReport", jobReportSchema);

export default JobReport;
