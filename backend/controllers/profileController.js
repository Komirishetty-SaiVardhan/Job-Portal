import User from "../models/User.js";
import { formatUserResponse } from "./authController.js";
import {
  RESUMES_DIR,
  savePrivateFile,
  deletePrivateFile,
  sendPrivateFileResponse,
} from "../utils/fileStorage.js";

export const getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).populate("company");
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    res.status(200).json({ user: formatUserResponse(user) });
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const { name, headline, bio, location, phone, skills, experienceYears } =
      req.validatedBody;

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (name !== undefined) user.name = name.trim();
    if (headline !== undefined) user.headline = headline.trim();
    if (bio !== undefined) user.bio = bio.trim();
    if (location !== undefined) user.location = location.trim();
    if (phone !== undefined) user.phone = phone.trim();
    if (skills !== undefined) {
      user.skills = Array.from(
        new Set(skills.map((s) => s.trim()).filter(Boolean))
      ).slice(0, 40);
    }
    if (experienceYears !== undefined) {
      user.experienceYears = experienceYears;
    }

    await user.save();
    const populated = await User.findById(user._id).populate("company");
    res.status(200).json({
      message: "Profile updated successfully",
      user: formatUserResponse(populated),
    });
  } catch (error) {
    next(error);
  }
};

export const uploadResume = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const oldStorageKey = user.resume?.storageKey;
    const storageKey = await savePrivateFile(
      RESUMES_DIR,
      req.file.buffer,
      req.validatedFileExt,
      req.file.mimetype
    );

    user.resume = {
      storageKey,
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
      uploadedAt: new Date(),
    };

    await user.save();

    if (oldStorageKey) {
      await deletePrivateFile(RESUMES_DIR, oldStorageKey);
    }

    const populated = await User.findById(user._id).populate("company");
    res.status(200).json({
      message: "Resume uploaded successfully",
      user: formatUserResponse(populated),
    });
  } catch (error) {
    next(error);
  }
};

export const downloadOwnResume = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user?.resume?.storageKey) {
      return res.status(404).json({ message: "No resume uploaded yet" });
    }

    await sendPrivateFileResponse(res, {
      dir: RESUMES_DIR,
      storageKey: user.resume.storageKey,
      downloadName: user.resume.originalName || "resume.pdf",
      mimeType: user.resume.mimeType || "application/octet-stream",
    });
  } catch (error) {
    next(error);
  }
};

export const deleteOwnResume = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user?.resume?.storageKey) {
      return res.status(404).json({ message: "No resume found" });
    }

    const oldKey = user.resume.storageKey;
    user.resume = null;
    await user.save();
    await deletePrivateFile(RESUMES_DIR, oldKey);

    res.status(200).json({
      message: "Resume removed successfully",
      user: formatUserResponse(user),
    });
  } catch (error) {
    next(error);
  }
};
