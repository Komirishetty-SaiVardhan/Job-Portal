import express from "express";
import { z } from "zod";
import {
  getCompanyProfile,
  updateCompanyProfile,
  uploadCompanyLogo,
  serveCompanyLogo,
  getRecruiterJobs,
  createJob,
  updateJob,
  deleteJob,
  getJobApplicants,
  updateApplicationStatus,
  getRecruiterAnalytics,
} from "../controllers/recruiterController.js";
import {
  protect,
  authorize,
  requireVerifiedRecruiter,
} from "../middleware/authMiddleware.js";
import { validateBody, safeHttpUrl } from "../middleware/validateMiddleware.js";
import { requireDbConnected } from "../middleware/errorMiddleware.js";
import { uploadLogoMiddleware } from "../middleware/uploadMiddleware.js";

const router = express.Router();

const companySchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  logoUrl: safeHttpUrl.optional(),
  website: safeHttpUrl.optional(),
  industry: z.string().trim().max(100).optional(),
  size: z
    .enum(["1-10", "11-50", "51-200", "201-500", "501-1000", "1000+", ""])
    .optional(),
  location: z.string().trim().max(120).optional(),
  description: z.string().trim().max(3000).optional(),
});

const jobCreateSchema = z.object({
  title: z.string().trim().min(3, "Job title must be at least 3 characters").max(160),
  description: z.string().trim().min(20, "Description must be at least 20 characters").max(8000),
  requirements: z.array(z.string().trim().min(1).max(300)).max(30).optional(),
  skillsRequired: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  location: z.string().trim().min(2, "Location is required").max(140),
  workMode: z.enum(["onsite", "remote", "hybrid"]).default("onsite"),
  employmentType: z
    .enum(["full-time", "part-time", "contract", "internship"])
    .default("full-time"),
  experienceLevel: z.enum(["entry", "mid", "senior", "lead"]).default("mid"),
  experienceMin: z.coerce.number().min(0).max(50).optional(),
  experienceMax: z.coerce.number().min(0).max(50).optional(),
  salaryMin: z.coerce.number().min(0).nullable().optional(),
  salaryMax: z.coerce.number().min(0).nullable().optional(),
  currency: z.string().trim().min(3).max(5).optional(),
  applicationDeadline: z.string().datetime().nullable().optional(),
});

const jobUpdateSchema = jobCreateSchema.partial().extend({
  status: z.enum(["active", "closed"]).optional(),
});

const applicationStatusSchema = z.object({
  status: z.enum([
    "applied",
    "under_review",
    "shortlisted",
    "interview",
    "rejected",
    "hired",
  ]),
  note: z.string().trim().max(500).optional(),
});

// Public validated logo serving
router.get("/logos/:filename", serveCompanyLogo);

router.use(requireDbConnected, protect, authorize("recruiter", "admin"));

router.get("/company", getCompanyProfile);
router.put("/company", validateBody(companySchema), updateCompanyProfile);
router.post("/company/logo", uploadLogoMiddleware, uploadCompanyLogo);

router.get("/analytics", getRecruiterAnalytics);
router.get("/jobs", getRecruiterJobs);
router.post("/jobs", requireVerifiedRecruiter, validateBody(jobCreateSchema), createJob);
router.put("/jobs/:id", validateBody(jobUpdateSchema), updateJob);
router.delete("/jobs/:id", deleteJob);

router.get("/jobs/:id/applicants", getJobApplicants);
router.patch(
  "/applications/:applicationId/status",
  validateBody(applicationStatusSchema),
  updateApplicationStatus
);

export default router;
