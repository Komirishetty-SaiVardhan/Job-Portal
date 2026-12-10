import express from "express";
import { getCompanyById } from "../controllers/companyController.js";

const router = express.Router();

router.get("/:id", getCompanyById);

export default router;
