import mongoose from "mongoose";
import JobReport from "../models/JobReport.js";
import Job from "../models/Job.js";
import { sanitizeHttpUrl } from "../utils/sanitize.js";

export const createJobReport = async (req, res, next) => {
  try {
    const { source, jobId, externalJobId, jobSnapshot, reason, details } =
      req.validatedBody;

    if (source === "internal") {
      if (!jobId || !mongoose.isValidObjectId(jobId)) {
        return res.status(400).json({ message: "Valid internal job ID is required" });
      }
      const job = await Job.findById(jobId).populate("company", "name");
      if (!job) {
        return res.status(404).json({ message: "Job not found" });
      }

      const report = await JobReport.create({
        reporter: req.user._id,
        source: "internal",
        internalJob: job._id,
        jobSnapshot: {
          title: job.title,
          companyName: job.company?.name || "",
          redirectUrl: "",
        },
        reason,
        details: details || "",
      });

      return res.status(201).json({
        message: "Report submitted. Our moderation team will review it shortly.",
        report,
      });
    }

    const cleanExternalId = String(externalJobId || "").replace(/^adzuna_/, "").trim();
    if (!cleanExternalId || !jobSnapshot?.title) {
      return res.status(400).json({
        message: "External job ID and title snapshot are required",
      });
    }

    const report = await JobReport.create({
      reporter: req.user._id,
      source: "external",
      externalJobId: cleanExternalId,
      jobSnapshot: {
        title: jobSnapshot.title,
        companyName: jobSnapshot.companyName || "",
        redirectUrl: sanitizeHttpUrl(jobSnapshot.redirectUrl || ""),
      },
      reason,
      details: details || "",
    });

    res.status(201).json({
      message: "Report submitted. Our moderation team will review it shortly.",
      report,
    });
  } catch (error) {
    next(error);
  }
};
