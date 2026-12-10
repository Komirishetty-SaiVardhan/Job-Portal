import express from "express";
import { z } from "zod";
import {
  getSavedJobs,
  toggleSavedJob,
  removeSavedJob,
} from "../controllers/savedJobController.js";
import { protect } from "../middleware/authMiddleware.js";
import { validateBody } from "../middleware/validateMiddleware.js";

const router = express.Router();

const toggleSchema = z.object({
  source: z.enum(["internal", "external"]),
  jobId: z.string().optional(),
  externalJobId: z.string().optional(),
  snapshot: z
    .object({
      title: z.string().trim().min(1),
      companyName: z.string().trim().optional(),
      location: z.string().trim().optional(),
      salaryLabel: z.string().trim().optional(),
      employmentType: z.string().trim().optional(),
      experienceLabel: z.string().trim().optional(),
      workMode: z.string().trim().optional(),
      redirectUrl: z.string().trim().optional(),
      descriptionSnippet: z.string().trim().optional(),
    })
    .optional(),
});

router.use(protect);

router.get("/", getSavedJobs);
router.post("/", validateBody(toggleSchema), toggleSavedJob);
router.delete("/:id", removeSavedJob);

export default router;
