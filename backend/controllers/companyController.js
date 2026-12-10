import mongoose from "mongoose";
import Company from "../models/Company.js";
import Job from "../models/Job.js";
import { formatInternalJob } from "./jobController.js";

/**
 * GET /api/companies/:id
 * Public company profile with paginated active internal job listings.
 */
export const getCompanyById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid company ID" });
    }

    const company = await Company.findById(id).select(
      "name logoUrl website industry size location description verified createdAt"
    );
    if (!company) {
      return res.status(404).json({ message: "Company not found" });
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.max(1, Math.min(30, parseInt(req.query.limit, 10) || 10));

    const filter = { company: company._id, status: "active" };
    const [docs, total] = await Promise.all([
      Job.find(filter)
        .populate("company", "name logoUrl website location industry verified")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Job.countDocuments(filter),
    ]);

    res.status(200).json({
      company,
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
