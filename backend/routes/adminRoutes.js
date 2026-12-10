import express from "express";
import { z } from "zod";
import {
  getAdminAnalytics,
  getAdminUsers,
  toggleUserStatus,
  verifyRecruiter,
  getAdminJobs,
  updateAdminJobStatus,
  getAdminReports,
  resolveJobReport,
} from "../controllers/adminController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";
import { validateBody } from "../middleware/validateMiddleware.js";

const router = express.Router();

const userStatusSchema = z.object({
  isActive: z.boolean(),
});

const verifyRecruiterSchema = z.object({
  status: z.enum(["approved", "rejected", "pending"]),
  note: z.string().trim().max(500).optional(),
});

const jobStatusSchema = z.object({
  status: z.enum(["active", "closed", "flagged", "removed"]),
});

const resolveReportSchema = z.object({
  status: z.enum(["reviewed", "dismissed", "action_taken"]),
  resolutionNote: z.string().trim().max(1000).optional(),
  jobAction: z.enum(["none", "flagged", "removed"]).optional(),
});

router.use(protect, authorize("admin"));

router.get("/analytics", getAdminAnalytics);
router.get("/users", getAdminUsers);
router.patch("/users/:id/status", validateBody(userStatusSchema), toggleUserStatus);
router.patch(
  "/recruiters/:id/verification",
  validateBody(verifyRecruiterSchema),
  verifyRecruiter
);

router.get("/jobs", getAdminJobs);
router.patch("/jobs/:id/status", validateBody(jobStatusSchema), updateAdminJobStatus);

router.get("/reports", getAdminReports);
router.patch("/reports/:id", validateBody(resolveReportSchema), resolveJobReport);

export default router;
