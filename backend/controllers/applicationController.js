import mongoose from "mongoose";
import Application from "../models/Application.js";
import Job from "../models/Job.js";
import User from "../models/User.js";
import { RESUMES_DIR, sendPrivateFileResponse } from "../utils/fileStorage.js";
import { notifyApplicationSubmitted } from "../services/emailService.js";
import { toCleanString } from "../utils/sanitize.js";

export const applyToJob = async (req, res, next) => {
  try {
    const { jobId, coverNote } = req.validatedBody;

    if (!mongoose.isValidObjectId(jobId)) {
      return res.status(400).json({ message: "Invalid job ID" });
    }

    const job = await Job.findById(jobId).populate("company", "name");
    if (!job || job.status !== "active") {
      return res.status(404).json({ message: "Job is no longer accepting applications" });
    }

    if (String(job.recruiter) === String(req.user._id)) {
      return res.status(400).json({ message: "You cannot apply to your own job posting" });
    }

    const applicant = await User.findById(req.user._id);
    if (!applicant?.resume?.storageKey) {
      return res.status(400).json({
        message: "Please upload your resume in your profile before applying",
      });
    }

    const existing = await Application.findOne({
      job: job._id,
      applicant: req.user._id,
    });
    if (existing) {
      return res.status(409).json({
        message: "You have already applied for this job",
      });
    }

    const application = await Application.create({
      job: job._id,
      applicant: req.user._id,
      recruiter: job.recruiter,
      resumeSnapshot: {
        storageKey: applicant.resume.storageKey,
        originalName: applicant.resume.originalName,
        mimeType: applicant.resume.mimeType,
        size: applicant.resume.size,
      },
      coverNote: coverNote?.trim() || "",
      status: "applied",
      statusHistory: [
        {
          status: "applied",
          note: "Application submitted",
          changedBy: req.user._id,
        },
      ],
    });

    await Job.findByIdAndUpdate(job._id, { $inc: { applicantsCount: 1 } });

    await notifyApplicationSubmitted({
      applicantEmail: applicant.email,
      applicantName: applicant.name,
      jobTitle: job.title,
      companyName: job.company?.name || "Employer",
    });

    const populated = await Application.findById(application._id)
      .populate({
        path: "job",
        select: "title location workMode employmentType salaryMin salaryMax currency status company",
        populate: { path: "company", select: "name logoUrl" },
      });

    res.status(201).json({
      message: "Application submitted successfully",
      application: populated,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: "You have already applied for this job" });
    }
    next(error);
  }
};

export const getMyApplications = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(toCleanString(req.query.page), 10) || 1);
    const limit = Math.max(
      1,
      Math.min(30, parseInt(toCleanString(req.query.limit), 10) || 10)
    );
    const statusFilter = toCleanString(req.query.status);

    const filter = { applicant: req.user._id };
    if (
      statusFilter &&
      ["applied", "under_review", "shortlisted", "interview", "rejected", "hired"].includes(
        statusFilter
      )
    ) {
      filter.status = statusFilter;
    }

    const [applications, total] = await Promise.all([
      Application.find(filter)
        .populate({
          path: "job",
          select: "title location workMode employmentType salaryMin salaryMax currency status company",
          populate: { path: "company", select: "name logoUrl verified" },
        })
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Application.countDocuments(filter),
    ]);

    res.status(200).json({
      applications,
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

export const downloadApplicationResume = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid application ID" });
    }

    const application = await Application.findById(id);
    if (!application) {
      return res.status(404).json({ message: "Application not found" });
    }

    const userId = String(req.user._id);
    const isApplicant = String(application.applicant) === userId;
    const isOwningRecruiter =
      req.user.role === "recruiter" && String(application.recruiter) === userId;
    const isAdmin = req.user.role === "admin";

    if (!isApplicant && !isOwningRecruiter && !isAdmin) {
      return res.status(403).json({
        message: "You are not authorized to access this resume",
      });
    }

    await sendPrivateFileResponse(res, {
      dir: RESUMES_DIR,
      storageKey: application.resumeSnapshot?.storageKey,
      downloadName: application.resumeSnapshot?.originalName || "resume.pdf",
      mimeType: application.resumeSnapshot?.mimeType || "application/octet-stream",
    });
  } catch (error) {
    next(error);
  }
};

export const getMyApplicationAnalytics = async (req, res, next) => {
  try {
    const [statusCounts, totalApps] = await Promise.all([
      Application.aggregate([
        { $match: { applicant: req.user._id } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Application.countDocuments({ applicant: req.user._id }),
    ]);

    const byStatus = {
      applied: 0,
      under_review: 0,
      shortlisted: 0,
      interview: 0,
      rejected: 0,
      hired: 0,
    };
    for (const row of statusCounts) {
      if (row._id in byStatus) byStatus[row._id] = row.count;
    }

    res.status(200).json({
      totalApplications: totalApps,
      byStatus,
    });
  } catch (error) {
    next(error);
  }
};

export const withdrawApplication = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid application ID" });
    }

    const application = await Application.findById(id);
    if (!application) {
      return res.status(404).json({ message: "Application not found" });
    }

    if (String(application.applicant) !== String(req.user._id)) {
      return res.status(403).json({
        message: "You are not authorized to withdraw this application",
      });
    }

    if (!["applied", "under_review"].includes(application.status)) {
      return res.status(400).json({
        message: `Cannot withdraw an application with status "${application.status.replace(/_/g, " ")}"`,
      });
    }

    await application.deleteOne();
    await Job.findOneAndUpdate(
      { _id: application.job, applicantsCount: { $gt: 0 } },
      { $inc: { applicantsCount: -1 } }
    );

    res.status(200).json({
      message: "Application withdrawn successfully",
      id: String(application._id),
    });
  } catch (error) {
    next(error);
  }
};
