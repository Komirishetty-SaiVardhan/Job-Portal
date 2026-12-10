import express from "express";
import { getJobs, getJobById } from "../controllers/jobController.js";
import { optionalAuth } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/", optionalAuth, getJobs);
router.get("/:id", optionalAuth, getJobById);

export default router;
