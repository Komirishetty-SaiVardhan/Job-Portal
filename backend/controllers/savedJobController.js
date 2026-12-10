import mongoose from "mongoose";
import SavedJob from "../models/SavedJob.js";
import Job from "../models/Job.js";
import { formatSalaryRange, sanitizeHttpUrl } from "../utils/sanitize.js";

export const getSavedJobs = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(30, parseInt(req.query.limit, 10) || 10));

    const filter = { user: req.user._id };
    const [items, total] = await Promise.all([
      SavedJob.find(filter)
        .populate({
          path: "internalJob",
          populate: { path: "company", select: "name logoUrl verified" },
        })
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      SavedJob.countDocuments(filter),
    ]);

    res.status(200).json({
      savedJobs: items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const toggleSavedJob = async (req, res, next) => {
  try {
    const { source, jobId, externalJobId, snapshot } = req.validatedBody;

    if (source === "internal") {
      if (!jobId || !mongoose.isValidObjectId(jobId)) {
        return res.status(400).json({ message: "Valid internal job ID is required" });
      }

      const existing = await SavedJob.findOne({
        user: req.user._id,
        internalJob: jobId,
      });

      if (existing) {
        await existing.deleteOne();
        return res.status(200).json({ saved: false, message: "Removed from saved jobs" });
      }

      const job = await Job.findById(jobId).populate("company", "name logoUrl");
      if (!job || job.status === "removed") {
        return res.status(404).json({ message: "Job not found" });
      }

      const saved = await SavedJob.create({
        user: req.user._id,
        source: "internal",
        internalJob: job._id,
        snapshot: {
          title: job.title,
          companyName: job.company?.name || "Verified Employer",
          companyLogo: job.company?.logoUrl || "",
          location: job.location,
          salaryLabel: formatSalaryRange(job.salaryMin, job.salaryMax, job.currency),
          employmentType: job.employmentType,
          experienceLabel: `${job.experienceMin ?? 0}-${job.experienceMax ?? 5} yrs`,
          workMode: job.workMode,
          redirectUrl: "",
          descriptionSnippet: job.description.slice(0, 240),
        },
      });

      return res.status(201).json({
        saved: true,
        message: "Job saved",
        savedJob: saved,
      });
    }

    // External (Adzuna) bookmark
    const cleanExternalId = String(externalJobId || "").replace(/^adzuna_/, "").trim();
    if (!cleanExternalId) {
      return res.status(400).json({ message: "External job ID is required" });
    }

    const existing = await SavedJob.findOne({
      user: req.user._id,
      externalJobId: cleanExternalId,
    });

    if (existing) {
      await existing.deleteOne();
      return res.status(200).json({ saved: false, message: "Removed from saved jobs" });
    }

    if (!snapshot?.title) {
      return res.status(400).json({ message: "Job details snapshot is required" });
    }

    const saved = await SavedJob.create({
      user: req.user._id,
      source: "external",
      externalJobId: cleanExternalId,
      snapshot: {
        title: snapshot.title,
        companyName: snapshot.companyName || "External Employer",
        companyLogo: "",
        location: snapshot.location || "India",
        salaryLabel: snapshot.salaryLabel || "Salary not disclosed",
        employmentType: snapshot.employmentType || "full-time",
        experienceLabel: snapshot.experienceLabel || "",
        workMode: snapshot.workMode || "",
        redirectUrl: sanitizeHttpUrl(snapshot.redirectUrl || ""),
        descriptionSnippet: (snapshot.descriptionSnippet || "").slice(0, 240),
      },
    });

    res.status(201).json({
      saved: true,
      message: "External job saved",
      savedJob: saved,
    });
  } catch (error) {
    next(error);
  }
};

export const removeSavedJob = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid saved job ID" });
    }

    const deleted = await SavedJob.findOneAndDelete({
      _id: id,
      user: req.user._id,
    });

    if (!deleted) {
      return res.status(404).json({ message: "Saved job not found" });
    }

    res.status(200).json({ message: "Removed from saved jobs" });
  } catch (error) {
    next(error);
  }
};
