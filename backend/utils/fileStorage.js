import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOADS_ROOT = path.resolve(__dirname, "..", "uploads");
export const RESUMES_DIR = path.join(UPLOADS_ROOT, "resumes");
export const LOGOS_DIR = path.join(UPLOADS_ROOT, "logos");

export const MAX_RESUME_SIZE = 5 * 1024 * 1024; // 5 MB
export const MAX_LOGO_SIZE = 2 * 1024 * 1024; // 2 MB

const ALLOWED_RESUME_EXTENSIONS = new Set([".pdf", ".docx"]);
const ALLOWED_RESUME_MIMES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

const ALLOWED_LOGO_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const ALLOWED_LOGO_MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);

let cachedS3Client = null;

function isS3Enabled() {
  return (
    process.env.STORAGE_DRIVER === "s3" &&
    Boolean(process.env.S3_BUCKET) &&
    Boolean(process.env.S3_ACCESS_KEY_ID) &&
    Boolean(process.env.S3_SECRET_ACCESS_KEY)
  );
}

function getS3Client() {
  if (cachedS3Client) return cachedS3Client;
  cachedS3Client = new S3Client({
    region: process.env.S3_REGION || "auto",
    ...(process.env.S3_ENDPOINT ? { endpoint: process.env.S3_ENDPOINT } : {}),
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
    },
  });
  return cachedS3Client;
}

/**
 * Checks magic-byte signatures so spoofed extensions/MIME types are rejected.
 */
export function hasValidResumeSignature(buffer, ext) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 5) return false;
  if (ext === ".pdf") {
    return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
  }
  if (ext === ".docx") {
    return (
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07) &&
      (buffer[3] === 0x04 || buffer[3] === 0x06 || buffer[3] === 0x08)
    );
  }
  return false;
}

export function hasValidImageSignature(buffer, ext) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;
  if (ext === ".png") {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (ext === ".jpg" || ext === ".jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (ext === ".webp") {
    return (
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

export function validateResumeFile(file) {
  if (!file) {
    return { valid: false, message: "No resume file provided" };
  }
  const ext = path.extname(file.originalname || "").toLowerCase();
  if (!ALLOWED_RESUME_EXTENSIONS.has(ext) || !ALLOWED_RESUME_MIMES.has(file.mimetype)) {
    return {
      valid: false,
      message: "Only PDF and DOCX resume files are allowed",
    };
  }
  if (file.size > MAX_RESUME_SIZE) {
    return {
      valid: false,
      message: "Resume file size must be 5 MB or less",
    };
  }
  if (!hasValidResumeSignature(file.buffer, ext)) {
    return {
      valid: false,
      message: "Invalid or corrupted PDF/DOCX file signature",
    };
  }
  return { valid: true, ext };
}

export function validateLogoFile(file) {
  if (!file) {
    return { valid: false, message: "No image file provided" };
  }
  const ext = path.extname(file.originalname || "").toLowerCase();
  if (!ALLOWED_LOGO_EXTENSIONS.has(ext) || !ALLOWED_LOGO_MIMES.has(file.mimetype)) {
    return {
      valid: false,
      message: "Only PNG, JPG, JPEG, and WEBP logo images are allowed",
    };
  }
  if (file.size > MAX_LOGO_SIZE) {
    return {
      valid: false,
      message: "Logo image size must be 2 MB or less",
    };
  }
  if (!hasValidImageSignature(file.buffer, ext)) {
    return {
      valid: false,
      message: "Invalid or corrupted image file signature",
    };
  }
  return { valid: true, ext };
}

export async function savePrivateFile(dir, buffer, ext, mimeType = "application/octet-stream") {
  const folderName = path.basename(dir);
  const fileKey = `${crypto.randomUUID()}${ext}`;

  if (isS3Enabled()) {
    const objectKey = `${folderName}/${fileKey}`;
    await getS3Client().send(
      new PutObjectCommand({
        Bucket: process.env.S3_BUCKET,
        Key: objectKey,
        Body: buffer,
        ContentType: mimeType,
      })
    );
    return objectKey;
  }

  await fsp.mkdir(dir, { recursive: true });
  const fullPath = resolveSafePath(dir, fileKey);
  await fsp.writeFile(fullPath, buffer);
  return fileKey;
}

export function resolveSafePath(baseDir, storageKey) {
  const safeName = path.basename(String(storageKey || ""));
  const resolved = path.resolve(baseDir, safeName);
  const baseResolved = path.resolve(baseDir);
  if (!resolved.startsWith(baseResolved + path.sep)) {
    throw new Error("Invalid file path");
  }
  return resolved;
}

/**
 * Streams a protected file from either S3/R2 or private local disk.
 */
export async function sendPrivateFileResponse(
  res,
  { dir, storageKey, downloadName = "file", mimeType = "application/octet-stream", inline = false }
) {
  if (!storageKey) {
    return res.status(404).json({ message: "File not found" });
  }

  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Type", mimeType);

  if (storageKey.includes("/") && isS3Enabled()) {
    try {
      const obj = await getS3Client().send(
        new GetObjectCommand({
          Bucket: process.env.S3_BUCKET,
          Key: storageKey,
        })
      );
      const safeDownload = path.basename(downloadName).replace(/["\r\n]/g, "");
      res.setHeader(
        "Content-Disposition",
        `${inline ? "inline" : "attachment"}; filename="${safeDownload}"`
      );
      obj.Body.pipe(res);
      return;
    } catch {
      return res.status(404).json({ message: "File not found in cloud storage" });
    }
  }

  const filePath = resolveSafePath(dir, storageKey);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ message: "File not found on server" });
  }

  if (inline) {
    return res.sendFile(filePath);
  }
  return res.download(filePath, downloadName);
}

export async function deletePrivateFile(dir, storageKey) {
  if (!storageKey) return;
  try {
    if (storageKey.includes("/") && isS3Enabled()) {
      await getS3Client().send(
        new DeleteObjectCommand({
          Bucket: process.env.S3_BUCKET,
          Key: storageKey,
        })
      );
      return;
    }
    const fullPath = resolveSafePath(dir, storageKey);
    await fsp.unlink(fullPath);
  } catch {
    // Ignore missing files on cleanup
  }
}
