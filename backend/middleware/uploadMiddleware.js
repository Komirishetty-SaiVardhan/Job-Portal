import multer from "multer";
import {
  MAX_RESUME_SIZE,
  MAX_LOGO_SIZE,
  validateResumeFile,
  validateLogoFile,
} from "../utils/fileStorage.js";

const memoryStorage = multer.memoryStorage();

const resumeMulter = multer({
  storage: memoryStorage,
  limits: { fileSize: MAX_RESUME_SIZE, files: 1 },
});

const logoMulter = multer({
  storage: memoryStorage,
  limits: { fileSize: MAX_LOGO_SIZE, files: 1 },
});

export function uploadResumeMiddleware(req, res, next) {
  resumeMulter.single("resume")(req, res, (err) => {
    if (err) return next(err);
    const check = validateResumeFile(req.file);
    if (!check.valid) {
      return res.status(400).json({ message: check.message });
    }
    req.validatedFileExt = check.ext;
    next();
  });
}

export function uploadLogoMiddleware(req, res, next) {
  logoMulter.single("logo")(req, res, (err) => {
    if (err) return next(err);
    const check = validateLogoFile(req.file);
    if (!check.valid) {
      return res.status(400).json({ message: check.message });
    }
    req.validatedFileExt = check.ext;
    next();
  });
}
