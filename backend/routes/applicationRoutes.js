import express from "express";
import { z } from "zod";
import {
  applyToJob,
  getMyApplications,
  downloadApplicationResume,
  getMyApplicationAnalytics,
  withdrawApplication,
} from "../controllers/applicationController.js";
import { protect, authorize } from "../middleware/authMiddleware.js";
import { validateBody } from "../middleware/validateMiddleware.js";

const router = express.Router();

const applySchema = z.object({
  jobId: z.string().min(1, "Job ID is required"),
  coverNote: z.string().trim().max(2500).optional(),
});

router.use(protect);

router.post("/", authorize("jobseeker"), validateBody(applySchema), applyToJob);
router.get("/me", authorize("jobseeker"), getMyApplications);
router.get("/analytics/me", authorize("jobseeker"), getMyApplicationAnalytics);
router.get("/:id/resume", downloadApplicationResume);
router.delete("/:id", authorize("jobseeker"), withdrawApplication);

export default router;
