import express from "express";
import { z } from "zod";
import { createJobReport } from "../controllers/reportController.js";
import { protect } from "../middleware/authMiddleware.js";
import { validateBody } from "../middleware/validateMiddleware.js";

const router = express.Router();

const reportSchema = z.object({
  source: z.enum(["internal", "external"]),
  jobId: z.string().optional(),
  externalJobId: z.string().optional(),
  jobSnapshot: z
    .object({
      title: z.string().trim().min(1),
      companyName: z.string().trim().optional(),
      redirectUrl: z.string().trim().optional(),
    })
    .optional(),
  reason: z.enum(["spam", "scam", "misleading", "inappropriate", "expired", "other"]),
  details: z.string().trim().max(1500).optional(),
});

router.post("/", protect, validateBody(reportSchema), createJobReport);

export default router;
