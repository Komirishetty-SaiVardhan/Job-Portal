import mongoose from "mongoose";

const savedJobSchema = new mongoose.Schema(
  {
    user: {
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
    snapshot: {
      title: { type: String, required: true, trim: true },
      companyName: { type: String, default: "Unknown Company", trim: true },
      companyLogo: { type: String, default: "" },
      location: { type: String, default: "Location not specified", trim: true },
      salaryLabel: { type: String, default: "Salary not disclosed" },
      employmentType: { type: String, default: "full-time" },
      experienceLabel: { type: String, default: "" },
      workMode: { type: String, default: "" },
      redirectUrl: { type: String, default: "" },
      descriptionSnippet: { type: String, default: "" },
    },
  },
  { timestamps: true }
);

savedJobSchema.index(
  { user: 1, internalJob: 1 },
  {
    unique: true,
    partialFilterExpression: { internalJob: { $type: "objectId" } },
  }
);

savedJobSchema.index(
  { user: 1, externalJobId: 1 },
  {
    unique: true,
    partialFilterExpression: { externalJobId: { $type: "string" } },
  }
);

const SavedJob = mongoose.model("SavedJob", savedJobSchema);

export default SavedJob;
