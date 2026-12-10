import jwt from "jsonwebtoken";
import User from "../models/User.js";

/**
 * Extracts and verifies JWT Bearer token, loads active user, and attaches req.user.
 */
export async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Authentication required" });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({ message: "Authentication required" });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({ message: "Server configuration error" });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select("+passwordChangedAt");

    if (!user) {
      return res.status(401).json({ message: "User no longer exists" });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: "Account has been deactivated" });
    }

    if (user.passwordChangedAt && decoded.iat) {
      const changedAtSec = Math.floor(user.passwordChangedAt.getTime() / 1000);
      if (decoded.iat < changedAtSec) {
        return res.status(401).json({ message: "Session expired due to password change. Please log in again." });
      }
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Invalid or expired token" });
    }
    next(error);
  }
}

/**
 * Attaches req.user if a valid Bearer token is present, otherwise continues anonymously.
 */
export async function optionalAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ") || !process.env.JWT_SECRET) {
      return next();
    }
    const token = authHeader.slice(7).trim();
    if (!token) return next();

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select("+passwordChangedAt");
    if (user && user.isActive) {
      req.user = user;
    }
  } catch {
    // Ignore invalid optional token and proceed as guest
  }
  next();
}

/**
 * Role-based authorization middleware.
 */
export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: "Authentication required" });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: "You do not have permission to perform this action" });
    }
    next();
  };
}

/**
 * Ensures recruiters are verified by an admin before publishing jobs.
 */
export function requireVerifiedRecruiter(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ message: "Authentication required" });
  }
  if (req.user.role === "admin") {
    return next();
  }
  if (req.user.role !== "recruiter") {
    return res.status(403).json({ message: "Recruiter access required" });
  }
  if (req.user.verificationStatus !== "approved") {
    return res.status(403).json({
      message: "Your recruiter account must be verified by an admin before posting jobs",
      verificationStatus: req.user.verificationStatus,
    });
  }
  next();
}
