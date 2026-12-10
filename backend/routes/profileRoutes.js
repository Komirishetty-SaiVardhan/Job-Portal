import express from "express";
import { z } from "zod";
import {
  getProfile,
  updateProfile,
  uploadResume,
  downloadOwnResume,
  deleteOwnResume,
} from "../controllers/profileController.js";
import { protect } from "../middleware/authMiddleware.js";
import { validateBody } from "../middleware/validateMiddleware.js";
import { uploadResumeMiddleware } from "../middleware/uploadMiddleware.js";

const router = express.Router();

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  headline: z.string().trim().max(160).optional(),
  bio: z.string().trim().max(2000).optional(),
  location: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(30).optional(),
  skills: z.array(z.string().trim().min(1).max(50)).max(40).optional(),
  experienceYears: z.coerce.number().min(0).max(60).optional(),
});

router.use(protect);

router.get("/", getProfile);
router.put("/", validateBody(updateProfileSchema), updateProfile);
router.post("/resume", uploadResumeMiddleware, uploadResume);
router.get("/resume", downloadOwnResume);
router.delete("/resume", deleteOwnResume);

export default router;
