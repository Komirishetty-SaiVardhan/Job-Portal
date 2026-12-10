import crypto from "node:crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Company from "../models/Company.js";
import { notifyPasswordReset } from "../services/emailService.js";

const BCRYPT_ROUNDS = 12;

function signToken(user) {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured");
  }
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
}

export function formatUserResponse(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    verificationStatus: user.verificationStatus,
    verificationNote: user.verificationNote || "",
    headline: user.headline || "",
    bio: user.bio || "",
    location: user.location || "",
    phone: user.phone || "",
    skills: user.skills || [],
    experienceYears: user.experienceYears ?? 0,
    resume: user.resume
      ? {
          originalName: user.resume.originalName,
          mimeType: user.resume.mimeType,
          size: user.resume.size,
          uploadedAt: user.resume.uploadedAt,
        }
      : null,
    company: user.company || null,
    createdAt: user.createdAt,
  };
}

export const registerUser = async (req, res, next) => {
  try {
    const { name, email, password, role, companyName } = req.validatedBody;

    // Never allow public users to register as admin
    if (role === "admin") {
      return res.status(403).json({
        message: "Admin registration is restricted",
      });
    }

    const assignedRole = role === "recruiter" ? "recruiter" : "jobseeker";
    const normalizedEmail = email.toLowerCase().trim();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        message: "An account with this email already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: assignedRole,
      verificationStatus: assignedRole === "recruiter" ? "pending" : "none",
    });

    if (assignedRole === "recruiter") {
      const company = await Company.create({
        owner: user._id,
        name: companyName?.trim() || `${user.name}'s Company`,
        verified: false,
      });
      user.company = company._id;
      await user.save();
    }

    const populated = await User.findById(user._id).populate("company");
    const token = signToken(user);

    res.status(201).json({
      success: true,
      message:
        assignedRole === "recruiter"
          ? "Recruiter registered successfully. Your account is pending admin verification."
          : "User registered successfully",
      token,
      user: formatUserResponse(populated),
    });
  } catch (error) {
    next(error);
  }
};

export const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.validatedBody;
    const normalizedEmail = email.toLowerCase().trim();

    const user = await User.findOne({ email: normalizedEmail })
      .select("+password")
      .populate("company");

    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        message: "Your account has been deactivated. Please contact support.",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    const token = signToken(user);

    res.status(200).json({
      message: "Login successful",
      token,
      user: formatUserResponse(user),
    });
  } catch (error) {
    next(error);
  }
};

export const getCurrentUser = async (req, res, next) => {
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

export const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.validatedBody;
    const user = await User.findById(req.user._id).select("+password");

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Current password is incorrect" });
    }

    user.password = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    user.passwordChangedAt = new Date();
    await user.save();

    const token = signToken(user);
    res.status(200).json({
      message: "Password updated successfully",
      token,
    });
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const normalizedEmail = req.validatedBody.email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });

    if (user && user.isActive) {
      const rawToken = crypto.randomBytes(32).toString("hex");
      const hashedToken = crypto
        .createHash("sha256")
        .update(rawToken)
        .digest("hex");

      user.resetPasswordToken = hashedToken;
      user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000);
      await user.save();

      const frontendBase = (
        process.env.FRONTEND_URL || "http://localhost:5173"
      ).replace(/\/$/, "");
      const resetUrl = `${frontendBase}/reset-password?token=${rawToken}`;

      await notifyPasswordReset({
        email: user.email,
        name: user.name,
        resetUrl,
      });
    }

    res.status(200).json({
      message:
        "If an active account with that email exists, a password reset link has been sent.",
    });
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.validatedBody;
    const hashedToken = crypto
      .createHash("sha256")
      .update(token.trim())
      .digest("hex");

    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() },
    }).select("+resetPasswordToken +resetPasswordExpires");

    if (!user) {
      return res.status(400).json({
        message: "Password reset token is invalid or has expired",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        message: "Account has been deactivated",
      });
    }

    user.password = await bcrypt.hash(password, BCRYPT_ROUNDS);
    user.passwordChangedAt = new Date();
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    res.status(200).json({
      message: "Password has been reset successfully. You can now sign in.",
    });
  } catch (error) {
    next(error);
  }
};
