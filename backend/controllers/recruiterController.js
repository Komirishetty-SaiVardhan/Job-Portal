import path from "node:path";
import mongoose from "mongoose";
import Company from "../models/Company.js";
import Job from "../models/Job.js";
import Application from "../models/Application.js";
import User from "../models/User.js";
import { formatInternalJob } from "./jobController.js";
import {
  LOGOS_DIR,
  savePrivateFile,
  deletePrivateFile,
  sendPrivateFileResponse,
} from "../utils/fileStorage.js";
import { sanitizeHttpUrl, toCleanString } from "../utils/sanitize.js";
import { notifyApplicationStatusChanged } from "../services/emailService.js";

export const getCompanyProfile = async (req, res, next) => {
  try {
    let company = await Company.findOne({ owner: req.user._id });
    if (!company) {
      company = await Company.create({
        owner: req.user._id,
        name: `${req.user.name}'s Company`,
        verified: req.user.verificationStatus === "approved",
      });
      await User.findByIdAndUpdate(req.user._id, { company: company._id });
    }
    res.status(200).json({ company });
  } catch (error) {
    next(error);
  }
};

export const updateCompanyProfile = async (req, res, next) => {
  try {
    const { name, logoUrl, website, industry, size, location, description } =
      req.validatedBody;

    let company = await Company.findOne({ owner: req.user._id });
    if (!company) {
      company = new Company({ owner: req.user._id, name: name || `${req.user.name}'s Company` });
    }

    if (name !== undefined) company.name = name.trim();
    if (logoUrl !== undefined) company.logoUrl = sanitizeHttpUrl(logoUrl);
    if (website !== undefined) company.website = sanitizeHttpUrl(website);
    if (industry !== undefined) company.industry = industry.trim();
    if (size !== undefined) company.size = size;
    if (location !== undefined) company.location = location.trim();
    if (description !== undefined) company.description = description.trim();
    company.verified = req.user.verificationStatus === "approved";

    await company.save();
    await User.findByIdAndUpdate(req.user._id, { company: company._id });

    res.status(200).json({ message: "Company profile updated", company });
  } catch (error) {
    next(error);
  }
};

export const uploadCompanyLogo = async (req, res, next) => {
  try {
    let company = await Company.findOne({ owner: req.user._id }).select("+logoStorageKey");
    if (!company) {
      company = new Company({
        owner: req.user._id,
        name: `${req.user.name}'s Company`,
      });
    }

    const oldKey = company.logoStorageKey;
    const storageKey = await savePrivateFile(
      LOGOS_DIR,
      req.file.buffer,
      req.validatedFileExt,
      req.file.mimetype
    );

    company.logoStorageKey = storageKey;
    company.logoUrl = `/api/recruiter/logos/${path.basename(storageKey)}`;
    await company.save();

    if (oldKey) {
      await deletePrivateFile(LOGOS_DIR, oldKey);
    }

    res.status(200).json({
      message: "Company logo uploaded",
      logoUrl: company.logoUrl,
      company,
    });
  } catch (error) {
    next(error);
  }
};

export const serveCompanyLogo = async (req, res, next) => {
  try {
    const filename = path.basename(req.params.filename || "");
    if (!filename || !/^[a-f0-9-]+\.(png|jpg|jpeg|webp)$/i.test(filename)) {
      return res.status(400).json({ message: "Invalid logo filename" });
    }

    const storageKey =
      process.env.STORAGE_DRIVER === "s3" ? `logos/${filename}` : filename;
    const ext = path.extname(filename).toLowerCase();
    const mimeMap = {
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".webp": "image/webp",
    };

    await sendPrivateFileResponse(res, {
      dir: LOGOS_DIR,
      storageKey,
      downloadName: filename,
      mimeType: mimeMap[ext] || "image/png",
      inline: true,
    });
  } catch (error) {
    next(error);
  }
};

export const getRecruiterJobs = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(toCleanString(req.query.page), 10) || 1);
    const limit = Math.max(
      1,
      Math.min(30, parseInt(toCleanString(req.query.limit), 10) || 10)
    );
    const status = toCleanString(req.query.status);

    const filter = {
      recruiter: req.user._id,
      status: { $ne: "removed" },
    };
    if (status && ["active", "closed", "flagged"].includes(status)) {
      filter.status = status;
    }

    const [docs, total] = await Promise.all([
      Job.find(filter)
        .populate("company", "name logoUrl verified")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Job.countDocuments(filter),
    ]);

    res.status(200).json({
      jobs: docs.map(formatInternalJob),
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

export const createJob = async (req, res, next) => {
  try {
    const data = req.validatedBody;

    let company = await Company.findOne({ owner: req.user._id });
    if (!company) {
      company = await Company.create({
        owner: req.user._id,
        name: `${req.user.name}'s Company`,
        verified: req.user.verificationStatus === "approved",
      });
      await User.findByIdAndUpdate(req.user._id, { company: company._id });
    }

    if (
      data.salaryMin != null &&
      data.salaryMax != null &&
      data.salaryMax < data.salaryMin
    ) {
      return res.status(400).json({
        message: "Maximum salary must be greater than or equal to minimum salary",
      });
    }

    if (
      data.experienceMin != null &&
      data.experienceMax != null &&
      data.experienceMax < data.experienceMin
    ) {
      return res.status(400).json({
        message: "Maximum experience must be greater than or equal to minimum experience",
      });
    }

    const job = await Job.create({
      source: "internal",
      recruiter: req.user._id,
      company: company._id,
      title: data.title,
      description: data.description,
      requirements: data.requirements || [],
      skillsRequired: data.skillsRequired || [],
      location: data.location,
      workMode: data.workMode,
      employmentType: data.employmentType,
      experienceLevel: data.experienceLevel,
      experienceMin: data.experienceMin ?? 0,
      experienceMax: data.experienceMax ?? 5,
      salaryMin: data.salaryMin ?? null,
      salaryMax: data.salaryMax ?? null,
      currency: data.currency || "INR",
      applicationDeadline: data.applicationDeadline || null,
      status: "active",
    });

    const populated = await Job.findById(job._id).populate(
      "company",
      "name logoUrl website location industry verified"
    );

    res.status(201).json({
      message: "Job posted successfully",
      job: formatInternalJob(populated),
    });
  } catch (error) {
    next(error);
  }
};

export const updateJob = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid job ID" });
    }

    const job = await Job.findById(id);
    if (!job || job.status === "removed") {
      return res.status(404).json({ message: "Job not found" });
    }

    if (
      req.user.role !== "admin" &&
      String(job.recruiter) !== String(req.user._id)
    ) {
      return res.status(403).json({ message: "You are not authorized to edit this job" });
    }

    const data = req.validatedBody;
    const editableFields = [
      "title",
      "description",
      "requirements",
      "skillsRequired",
      "location",
      "workMode",
      "employmentType",
      "experienceLevel",
      "experienceMin",
      "experienceMax",
      "salaryMin",
      "salaryMax",
      "currency",
      "applicationDeadline",
      "status",
    ];

    for (const field of editableFields) {
      if (data[field] !== undefined) {
        if (field === "status" && !["active", "closed"].includes(data.status)) {
          continue;
        }
        job[field] = data[field];
      }
    }

    if (
      job.salaryMin != null &&
      job.salaryMax != null &&
      job.salaryMax < job.salaryMin
    ) {
      return res.status(400).json({
        message: "Maximum salary must be greater than or equal to minimum salary",
      });
    }

    await job.save();
    const populated = await Job.findById(job._id).populate(
      "company",
      "name logoUrl website location industry verified"
    );

    res.status(200).json({
      message: "Job updated successfully",
      job: formatInternalJob(populated),
    });
  } catch (error) {
    next(error);
  }
};

export const deleteJob = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid job ID" });
    }

    const job = await Job.findById(id);
    if (!job || job.status === "removed") {
      return res.status(404).json({ message: "Job not found" });
    }

    if (
      req.user.role !== "admin" &&
      String(job.recruiter) !== String(req.user._id)
    ) {
      return res.status(403).json({ message: "You are not authorized to delete this job" });
    }

    job.status = "removed";
    await job.save();

    res.status(200).json({ message: "Job deleted successfully" });
  } catch (error) {
    next(error);
  }
};

export const getJobApplicants = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid job ID" });
    }

    const job = await Job.findById(id);
    if (!job) {
      return res.status(404).json({ message: "Job not found" });
    }

    if (
      req.user.role !== "admin" &&
      String(job.recruiter) !== String(req.user._id)
    ) {
      return res.status(403).json({
        message: "You are not authorized to view applicants for this job",
      });
    }

    const page = Math.max(1, parseInt(toCleanString(req.query.page), 10) || 1);
    const limit = Math.max(
      1,
      Math.min(30, parseInt(toCleanString(req.query.limit), 10) || 10)
    );
    const status = toCleanString(req.query.status);

    const filter = { job: job._id };
    if (
      status &&
      ["applied", "under_review", "shortlisted", "interview", "rejected", "hired"].includes(
        status
      )
    ) {
      filter.status = status;
    }

    const [applicants, total] = await Promise.all([
      Application.find(filter)
        .populate("applicant", "name email headline location skills experienceYears")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Application.countDocuments(filter),
    ]);

    res.status(200).json({
      job: { id: String(job._id), title: job.title, status: job.status },
      applicants,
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

export const updateApplicationStatus = async (req, res, next) => {
  try {
    const { applicationId } = req.params;
    const { status, note } = req.validatedBody;

    if (!mongoose.isValidObjectId(applicationId)) {
      return res.status(400).json({ message: "Invalid application ID" });
    }

    const application = await Application.findById(applicationId)
      .populate("applicant", "name email")
      .populate({
        path: "job",
        select: "title company",
        populate: { path: "company", select: "name" },
      });

    if (!application) {
      return res.status(404).json({ message: "Application not found" });
    }

    if (
      req.user.role !== "admin" &&
      String(application.recruiter) !== String(req.user._id)
    ) {
      return res.status(403).json({
        message: "You are not authorized to update this application",
      });
    }

    application.status = status;
    application.statusHistory.push({
      status,
      note: note?.trim() || "",
      changedBy: req.user._id,
    });
    await application.save();

    if (application.applicant?.email) {
      await notifyApplicationStatusChanged({
        applicantEmail: application.applicant.email,
        applicantName: application.applicant.name,
        jobTitle: application.job?.title || "Position",
        companyName: application.job?.company?.name || "Employer",
        status,
        note: note?.trim() || "",
      });
    }

    res.status(200).json({
      message: "Application status updated",
      application,
    });
  } catch (error) {
    next(error);
  }
};

export const getRecruiterAnalytics = async (req, res, next) => {
  try {
    const recruiterId = req.user._id;

    const [jobs, statusAgg] = await Promise.all([
      Job.find({ recruiter: recruiterId, status: { $ne: "removed" } })
        .select("title status viewsCount applicantsCount createdAt")
        .sort({ createdAt: -1 }),
      Application.aggregate([
        { $match: { recruiter: recruiterId } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
    ]);

    const statusBreakdown = {
      applied: 0,
      under_review: 0,
      shortlisted: 0,
      interview: 0,
      rejected: 0,
      hired: 0,
    };

    let totalApplications = 0;
    for (const row of statusAgg) {
      if (row._id in statusBreakdown) {
        statusBreakdown[row._id] = row.count;
        totalApplications += row.count;
      }
    }

    const totalJobs = jobs.length;
    const activeJobs = jobs.filter((j) => j.status === "active").length;
    const totalViews = jobs.reduce((acc, j) => acc + (j.viewsCount || 0), 0);

    res.status(200).json({
      summary: {
        totalJobs,
        activeJobs,
        totalViews,
        totalApplications,
        shortlistedCount: statusBreakdown.shortlisted,
        hiredCount: statusBreakdown.hired,
      },
      statusBreakdown,
      topJobs: jobs.slice(0, 5),
    });
  } catch (error) {
    next(error);
  }
};
