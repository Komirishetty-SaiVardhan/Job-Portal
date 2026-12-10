import mongoose from "mongoose";
import User from "../models/User.js";
import Company from "../models/Company.js";
import Job from "../models/Job.js";
import Application from "../models/Application.js";
import JobReport from "../models/JobReport.js";
import { formatUserResponse } from "./authController.js";
import { formatInternalJob } from "./jobController.js";
import { escapeRegex, toCleanString } from "../utils/sanitize.js";
import { notifyRecruiterVerification } from "../services/emailService.js";

export const getAdminAnalytics = async (_req, res, next) => {
  try {
    const [
      userCounts,
      pendingRecruiters,
      jobCounts,
      applicationCounts,
      openReports,
      recentUsers,
    ] = await Promise.all([
      User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
      User.countDocuments({ role: "recruiter", verificationStatus: "pending" }),
      Job.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Application.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      JobReport.countDocuments({ status: "open" }),
      User.find().sort({ createdAt: -1 }).limit(5).select("name email role verificationStatus createdAt"),
    ]);

    const usersByRole = { jobseeker: 0, recruiter: 0, admin: 0 };
    for (const row of userCounts) {
      if (row._id in usersByRole) usersByRole[row._id] = row.count;
    }

    const jobsByStatus = { active: 0, closed: 0, flagged: 0, removed: 0 };
    for (const row of jobCounts) {
      if (row._id in jobsByStatus) jobsByStatus[row._id] = row.count;
    }

    const appsByStatus = {
      applied: 0,
      under_review: 0,
      shortlisted: 0,
      interview: 0,
      rejected: 0,
      hired: 0,
    };
    let totalApplications = 0;
    for (const row of applicationCounts) {
      if (row._id in appsByStatus) {
        appsByStatus[row._id] = row.count;
        totalApplications += row.count;
      }
    }

    res.status(200).json({
      summary: {
        totalUsers: usersByRole.jobseeker + usersByRole.recruiter + usersByRole.admin,
        pendingRecruiters,
        activeJobs: jobsByStatus.active,
        flaggedJobs: jobsByStatus.flagged,
        totalApplications,
        openReports,
      },
      usersByRole,
      jobsByStatus,
      appsByStatus,
      recentUsers,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminUsers = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(toCleanString(req.query.page), 10) || 1);
    const limit = Math.max(
      1,
      Math.min(50, parseInt(toCleanString(req.query.limit), 10) || 12)
    );
    const role = toCleanString(req.query.role);
    const verificationStatus = toCleanString(req.query.verificationStatus);
    const q = toCleanString(req.query.q);
    const isActive = toCleanString(req.query.isActive);

    const filter = {};
    if (role && ["jobseeker", "recruiter", "admin"].includes(role)) {
      filter.role = role;
    }
    if (
      verificationStatus &&
      ["none", "pending", "approved", "rejected"].includes(verificationStatus)
    ) {
      filter.verificationStatus = verificationStatus;
    }
    if (isActive === "true") filter.isActive = true;
    if (isActive === "false") filter.isActive = false;

    if (q) {
      const regex = new RegExp(escapeRegex(q), "i");
      filter.$or = [{ name: regex }, { email: regex }];
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .populate("company", "name industry location website verified")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      User.countDocuments(filter),
    ]);

    res.status(200).json({
      users: users.map(formatUserResponse),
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

export const toggleUserStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { isActive } = req.validatedBody;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }

    if (String(id) === String(req.user._id) && isActive === false) {
      return res.status(400).json({ message: "You cannot deactivate your own admin account" });
    }

    const user = await User.findByIdAndUpdate(
      id,
      { isActive },
      { new: true }
    ).populate("company");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.status(200).json({
      message: `User ${isActive ? "activated" : "deactivated"} successfully`,
      user: formatUserResponse(user),
    });
  } catch (error) {
    next(error);
  }
};

export const verifyRecruiter = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, note } = req.validatedBody;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid recruiter ID" });
    }

    const user = await User.findById(id).populate("company");
    if (!user || user.role !== "recruiter") {
      return res.status(404).json({ message: "Recruiter account not found" });
    }

    user.verificationStatus = status;
    user.verificationNote = note?.trim() || "";
    await user.save();

    await Company.findOneAndUpdate(
      { owner: user._id },
      { verified: status === "approved" }
    );

    await notifyRecruiterVerification({
      recruiterEmail: user.email,
      recruiterName: user.name,
      status,
      note: user.verificationNote,
    });

    const refreshed = await User.findById(user._id).populate("company");
    res.status(200).json({
      message: `Recruiter verification updated to ${status}`,
      user: formatUserResponse(refreshed),
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminJobs = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(toCleanString(req.query.page), 10) || 1);
    const limit = Math.max(
      1,
      Math.min(50, parseInt(toCleanString(req.query.limit), 10) || 12)
    );
    const status = toCleanString(req.query.status);
    const q = toCleanString(req.query.q);

    const filter = {};
    if (status && ["active", "closed", "flagged", "removed"].includes(status)) {
      filter.status = status;
    }
    if (q) {
      const regex = new RegExp(escapeRegex(q), "i");
      filter.$or = [{ title: regex }, { location: regex }];
    }

    const [jobs, total] = await Promise.all([
      Job.find(filter)
        .populate("company", "name logoUrl verified")
        .populate("recruiter", "name email")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Job.countDocuments(filter),
    ]);

    res.status(200).json({
      jobs: jobs.map((j) => ({
        ...formatInternalJob(j),
        recruiter: j.recruiter
          ? { id: String(j.recruiter._id), name: j.recruiter.name, email: j.recruiter.email }
          : null,
      })),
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

export const updateAdminJobStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status } = req.validatedBody;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid job ID" });
    }

    const job = await Job.findByIdAndUpdate(id, { status }, { new: true }).populate(
      "company",
      "name logoUrl verified"
    );

    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }

    res.status(200).json({
      message: `Job status updated to ${status}`,
      job: formatInternalJob(job),
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminReports = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(toCleanString(req.query.page), 10) || 1);
    const limit = Math.max(
      1,
      Math.min(50, parseInt(toCleanString(req.query.limit), 10) || 12)
    );
    const status = toCleanString(req.query.status);

    const filter = {};
    if (status && ["open", "reviewed", "dismissed", "action_taken"].includes(status)) {
      filter.status = status;
    }

    const [reports, total] = await Promise.all([
      JobReport.find(filter)
        .populate("reporter", "name email role")
        .populate("internalJob", "title status")
        .populate("reviewedBy", "name email")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      JobReport.countDocuments(filter),
    ]);

    res.status(200).json({
      reports,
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

export const resolveJobReport = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, resolutionNote, jobAction } = req.validatedBody;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid report ID" });
    }

    const report = await JobReport.findById(id);
    if (!report) {
      return res.status(404).json({ message: "Report not found" });
    }

    report.status = status;
    report.resolutionNote = resolutionNote?.trim() || "";
    report.reviewedBy = req.user._id;
    report.reviewedAt = new Date();
    await report.save();

    if (
      report.source === "internal" &&
      report.internalJob &&
      jobAction &&
      ["flagged", "removed"].includes(jobAction)
    ) {
      await Job.findByIdAndUpdate(report.internalJob, { status: jobAction });
    }

    const populated = await JobReport.findById(report._id)
      .populate("reporter", "name email role")
      .populate("internalJob", "title status")
      .populate("reviewedBy", "name email");

    res.status(200).json({
      message: "Report updated successfully",
      report: populated,
    });
  } catch (error) {
    next(error);
  }
};
