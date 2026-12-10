import mongoose from "mongoose";
import Job from "../models/Job.js";
import Application from "../models/Application.js";
import SavedJob from "../models/SavedJob.js";
import { fetchAdzunaJobs } from "../services/adzunaService.js";
import { escapeRegex, formatSalaryRange, toCleanString } from "../utils/sanitize.js";

export function formatInternalJob(job) {
  const companyDoc = job.company && typeof job.company === "object" ? job.company : null;
  const expMin = job.experienceMin ?? 0;
  const expMax = job.experienceMax ?? expMin;
  const experienceLabel =
    expMax > expMin ? `${expMin}-${expMax} yrs` : `${expMin}+ yrs`;

  return {
    id: String(job._id),
    _id: String(job._id),
    source: "internal",
    sourceLabel: "Direct Apply",
    title: job.title,
    description: job.description,
    requirements: job.requirements || [],
    skillsRequired: job.skillsRequired || [],
    company: {
      id: companyDoc?._id ? String(companyDoc._id) : null,
      name: companyDoc?.name || "Verified Employer",
      logoUrl: companyDoc?.logoUrl || "",
      website: companyDoc?.website || "",
      location: companyDoc?.location || "",
      industry: companyDoc?.industry || "",
      verified: Boolean(companyDoc?.verified),
    },
    recruiterId: job.recruiter?._id ? String(job.recruiter._id) : String(job.recruiter),
    location: job.location,
    workMode: job.workMode,
    employmentType: job.employmentType,
    experienceLevel: job.experienceLevel,
    experienceMin: expMin,
    experienceMax: expMax,
    experienceLabel,
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
    currency: job.currency || "INR",
    salaryLabel: formatSalaryRange(job.salaryMin, job.salaryMax, job.currency || "INR"),
    status: job.status,
    applicantsCount: job.applicantsCount || 0,
    viewsCount: job.viewsCount || 0,
    applicationDeadline: job.applicationDeadline || null,
    createdAt: job.createdAt,
  };
}

function buildInternalFilter({
  q,
  location,
  workMode,
  employmentType,
  experienceLevel,
  salaryMin,
}) {
  const filter = { status: "active" };

  if (q?.trim()) {
    const regex = new RegExp(escapeRegex(q.trim()), "i");
    filter.$or = [
      { title: regex },
      { description: regex },
      { skillsRequired: regex },
      { location: regex },
    ];
  }

  if (location?.trim()) {
    filter.location = new RegExp(escapeRegex(location.trim()), "i");
  }

  if (workMode && ["onsite", "remote", "hybrid"].includes(workMode)) {
    filter.workMode = workMode;
  }

  if (
    employmentType &&
    ["full-time", "part-time", "contract", "internship"].includes(employmentType)
  ) {
    filter.employmentType = employmentType;
  }

  if (
    experienceLevel &&
    ["entry", "mid", "senior", "lead"].includes(experienceLevel)
  ) {
    filter.experienceLevel = experienceLevel;
  }

  if (salaryMin && Number(salaryMin) > 0) {
    const minVal = Number(salaryMin);
    filter.$and = [
      ...(filter.$and || []),
      {
        $or: [{ salaryMax: { $gte: minVal } }, { salaryMin: { $gte: minVal } }],
      },
    ];
  }

  return filter;
}

/**
 * GET /api/jobs
 * Unified, paginated job listings combining internal MongoDB postings and Adzuna external jobs.
 */
export const getJobs = async (req, res, next) => {
  try {
    const source = toCleanString(req.query.source) || "all";
    const q = toCleanString(req.query.q);
    const location = toCleanString(req.query.location);
    const workMode = toCleanString(req.query.workMode);
    const employmentType = toCleanString(req.query.employmentType);
    const experienceLevel = toCleanString(req.query.experienceLevel);
    const salaryMin = toCleanString(req.query.salaryMin);
    const currentPage = Math.max(1, parseInt(toCleanString(req.query.page), 10) || 1);
    const pageLimit = Math.max(
      1,
      Math.min(30, parseInt(toCleanString(req.query.limit), 10) || 12)
    );
    const normalizedSource = ["all", "internal", "external"].includes(source)
      ? source
      : "all";

    let internalJobs = [];
    let internalTotal = 0;
    let externalJobs = [];
    let externalTotal = 0;
    let externalWarning = null;

    const dbConnected = mongoose.connection.readyState === 1;

    if (normalizedSource === "internal") {
      if (!dbConnected) {
        return res.status(503).json({
          message:
            "Database is currently disconnected. Internal jobs require an active MongoDB connection.",
        });
      }
      const filter = buildInternalFilter({
        q,
        location,
        workMode,
        employmentType,
        experienceLevel,
        salaryMin,
      });

      const [docs, count] = await Promise.all([
        Job.find(filter)
          .populate("company", "name logoUrl website location industry verified")
          .sort({ createdAt: -1 })
          .skip((currentPage - 1) * pageLimit)
          .limit(pageLimit),
        Job.countDocuments(filter),
      ]);

      internalJobs = docs.map(formatInternalJob);
      internalTotal = count;
    } else if (normalizedSource === "external") {
      try {
        const adzuna = await fetchAdzunaJobs({
          q: q || "software developer",
          location,
          page: currentPage,
          limit: pageLimit,
          salaryMin,
          employmentType,
          workMode,
          experienceLevel,
        });
        externalJobs = adzuna.jobs;
        externalTotal = adzuna.total;
      } catch (err) {
        return res.status(502).json({
          message: "Unable to fetch external Adzuna listings right now",
          detail: err.message,
        });
      }
    } else {
      // Combined feed: split page budget across internal + external while keeping internal jobs prominent
      const internalSkip = (currentPage - 1) * pageLimit;

      if (dbConnected) {
        const filter = buildInternalFilter({
          q,
          location,
          workMode,
          employmentType,
          experienceLevel,
          salaryMin,
        });

        internalTotal = await Job.countDocuments(filter);

        if (internalSkip < internalTotal) {
          const docs = await Job.find(filter)
            .populate("company", "name logoUrl website location industry verified")
            .sort({ createdAt: -1 })
            .skip(internalSkip)
            .limit(pageLimit);
          internalJobs = docs.map(formatInternalJob);
        }
      } else {
        externalWarning =
          "Database is disconnected (check MongoDB Atlas IP whitelist). Showing live Adzuna listings only.";
      }

      const remainingSlots = pageLimit - internalJobs.length;
      if (remainingSlots > 0) {
        const externalOffset = Math.max(0, internalSkip - internalTotal);
        const adzunaPage = Math.floor(externalOffset / pageLimit) + 1;

        try {
          const adzuna = await fetchAdzunaJobs({
            q: q || "software developer",
            location,
            page: adzunaPage,
            limit: remainingSlots,
            salaryMin,
            employmentType,
            workMode,
            experienceLevel,
          });
          externalJobs = adzuna.jobs;
          externalTotal = adzuna.total;
        } catch (err) {
          const status = err?.response?.status;
          externalWarning =
            status === 429 || status === 503
              ? "External Adzuna search is temporarily rate-limited. Please wait a few seconds and try again."
              : "External Adzuna listings are temporarily unavailable.";
          console.error("Adzuna fetch failed:", err.message);
        }
      } else {
        // Still probe/estimate external count so total pages reflects combined inventory
        try {
          const adzuna = await fetchAdzunaJobs({
            q: q || "software developer",
            location,
            page: 1,
            limit: 1,
            salaryMin,
            employmentType,
            workMode,
            experienceLevel,
          });
          externalTotal = adzuna.total;
        } catch {
          externalWarning = "External Adzuna listings are temporarily unavailable.";
        }
      }
    }

    // Note: workMode and experienceLevel are forwarded to Adzuna's search query directly;
    // do not over-filter external snippets on the server since short snippets often omit them.
    let combined = [...internalJobs, ...externalJobs];

    // Attach saved/applied flags for authenticated users
    if (req.user && dbConnected && combined.length > 0) {
      const internalIds = combined
        .filter((j) => j.source === "internal")
        .map((j) => j.id);
      const externalIds = combined
        .filter((j) => j.source === "external")
        .map((j) => j.externalId);

      const [savedDocs, appliedDocs] = await Promise.all([
        SavedJob.find({
          user: req.user._id,
          $or: [
            ...(internalIds.length ? [{ internalJob: { $in: internalIds } }] : []),
            ...(externalIds.length ? [{ externalJobId: { $in: externalIds } }] : []),
          ],
        }).select("internalJob externalJobId"),
        internalIds.length
          ? Application.find({
              applicant: req.user._id,
              job: { $in: internalIds },
            }).select("job status")
          : [],
      ]);

      const savedSet = new Set(
        savedDocs.map((s) =>
          s.internalJob ? String(s.internalJob) : `adzuna_${s.externalJobId}`
        )
      );
      const appliedMap = new Map(
        appliedDocs.map((a) => [String(a.job), a.status])
      );

      combined = combined.map((job) => ({
        ...job,
        isSaved: savedSet.has(job.id),
        applicationStatus:
          job.source === "internal" ? appliedMap.get(job.id) || null : null,
      }));
    }

    const total = internalTotal + externalTotal;
    const totalPages = Math.max(1, Math.ceil(total / pageLimit));

    res.status(200).json({
      jobs: combined,
      pagination: {
        page: currentPage,
        limit: pageLimit,
        total,
        totalPages,
      },
      meta: {
        source: normalizedSource,
        internalCount: internalTotal,
        externalCount: externalTotal,
        warning: externalWarning,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/jobs/:id
 * Returns full details for an internal job and increments view counter.
 */
export const getJobById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid job ID" });
    }

    const job = await Job.findByIdAndUpdate(
      id,
      { $inc: { viewsCount: 1 } },
      { new: true }
    ).populate("company", "name logoUrl website location industry size description verified");

    if (!job || job.status === "removed") {
      return res.status(404).json({ message: "Job not found" });
    }

    const formatted = formatInternalJob(job);

    if (req.user) {
      const [saved, existingApp] = await Promise.all([
        SavedJob.findOne({ user: req.user._id, internalJob: job._id }),
        Application.findOne({ job: job._id, applicant: req.user._id }).select("status createdAt"),
      ]);
      formatted.isSaved = Boolean(saved);
      formatted.applicationStatus = existingApp?.status || null;
      formatted.appliedAt = existingApp?.createdAt || null;
    }

    res.status(200).json({ job: formatted });
  } catch (error) {
    next(error);
  }
};
