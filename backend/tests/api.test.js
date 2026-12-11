import fs from "node:fs";
import crypto from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import bcrypt from "bcrypt";
import { MongoMemoryServer } from "mongodb-memory-server";
import axios from "axios";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-super-secret-jwt-key-123456";
process.env.ADZUNA_APP_ID = "test-adzuna-id";
process.env.ADZUNA_APP_KEY = "test-adzuna-key";

import app from "../app.js";
import User from "../models/User.js";
import { clearAdzunaCache } from "../services/adzunaService.js";
import { deletePrivateFile, RESUMES_DIR } from "../utils/fileStorage.js";

let mongoServer;
const createdResumeKeys = [];

// Minimal valid PDF buffer (%PDF-1.4 header)
const VALID_PDF_BUFFER = Buffer.from(
  "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF",
  "utf8"
);

describe("Job Portal API — Auth, RBAC, Jobs, Resumes & Applications", () => {
  let jobSeekerToken = "";
  let otherSeekerToken = "";
  let recruiterToken = "";
  let otherRecruiterToken = "";
  let adminToken = "";
  let recruiterId = "";
  let postedJobId = "";
  let secondJobId = "";
  let thirdJobId = "";
  let applicationId = "";

  beforeAll(async () => {
    const localMongod = "C:\\Program Files\\MongoDB\\Server\\8.3\\bin\\mongod.exe";
    const binaryOpts = fs.existsSync(localMongod) ? { systemBinary: localMongod } : undefined;
    mongoServer = await MongoMemoryServer.create({
      ...(binaryOpts ? { binary: binaryOpts } : {}),
    });
    await mongoose.connect(mongoServer.getUri());

    // Seed an admin directly (never via public registration)
    const adminPassword = await bcrypt.hash("AdminPass123!", 10);
    await User.create({
      name: "System Admin",
      email: "admin@talentbridge.test",
      password: adminPassword,
      role: "admin",
      isActive: true,
      verificationStatus: "approved",
    });
  });

  afterAll(async () => {
    for (const key of createdResumeKeys) {
      await deletePrivateFile(RESUMES_DIR, key);
    }
    await mongoose.disconnect();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  describe("1. Authentication & Security", () => {
    it("blocks public registration with role=admin", async () => {
      const res = await request(app).post("/api/auth/register").send({
        name: "Hacker",
        email: "hacker@test.com",
        password: "Password123!",
        role: "admin",
      });
      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/restricted/i);
    });

    it("registers a job seeker, hashes password, and omits password from response", async () => {
      const res = await request(app).post("/api/auth/register").send({
        name: "Alice Seeker",
        email: "alice@test.com",
        password: "Password123!",
        role: "jobseeker",
      });

      expect(res.status).toBe(201);
      expect(res.body.token).toBeTruthy();
      expect(res.body.user.role).toBe("jobseeker");
      expect(res.body.user.password).toBeUndefined();
      jobSeekerToken = res.body.token;

      const dbUser = await User.findOne({ email: "alice@test.com" }).select("+password");
      expect(dbUser.password).not.toBe("Password123!");
      expect(await bcrypt.compare("Password123!", dbUser.password)).toBe(true);
    });

    it("registers a second job seeker and two recruiters (pending verification)", async () => {
      const seeker2 = await request(app).post("/api/auth/register").send({
        name: "Bob Seeker",
        email: "bob@test.com",
        password: "Password123!",
        role: "jobseeker",
      });
      expect(seeker2.status).toBe(201);
      otherSeekerToken = seeker2.body.token;

      const rec1 = await request(app).post("/api/auth/register").send({
        name: "Rachel Recruiter",
        email: "rachel@acme.test",
        password: "Password123!",
        role: "recruiter",
        companyName: "Acme Corp",
      });
      expect(rec1.status).toBe(201);
      expect(rec1.body.user.role).toBe("recruiter");
      expect(rec1.body.user.verificationStatus).toBe("pending");
      recruiterToken = rec1.body.token;
      recruiterId = rec1.body.user.id;

      const rec2 = await request(app).post("/api/auth/register").send({
        name: "Other Recruiter",
        email: "other@beta.test",
        password: "Password123!",
        role: "recruiter",
        companyName: "Beta LLC",
      });
      expect(rec2.status).toBe(201);
      otherRecruiterToken = rec2.body.token;
    });

    it("authenticates admin and rejects wrong passwords", async () => {
      const bad = await request(app).post("/api/auth/login").send({
        email: "admin@talentbridge.test",
        password: "WrongPassword",
      });
      expect(bad.status).toBe(401);

      const good = await request(app).post("/api/auth/login").send({
        email: "admin@talentbridge.test",
        password: "AdminPass123!",
      });
      expect(good.status).toBe(200);
      expect(good.body.user.role).toBe("admin");
      adminToken = good.body.token;
    });
  });

  describe("2. Authorization, Recruiter Verification & Resume File Validation", () => {
    it("blocks unauthenticated and unauthorized role access", async () => {
      const unauth = await request(app).get("/api/profile");
      expect(unauth.status).toBe(401);

      const seekerToAdmin = await request(app)
        .get("/api/admin/analytics")
        .set("Authorization", `Bearer ${jobSeekerToken}`);
      expect(seekerToAdmin.status).toBe(403);

      const seekerToRecruiter = await request(app)
        .get("/api/recruiter/jobs")
        .set("Authorization", `Bearer ${jobSeekerToken}`);
      expect(seekerToRecruiter.status).toBe(403);
    });

    it("prevents unverified recruiter from posting jobs until admin approves", async () => {
      const blocked = await request(app)
        .post("/api/recruiter/jobs")
        .set("Authorization", `Bearer ${recruiterToken}`)
        .send({
          title: "Backend Engineer",
          description: "Build scalable Node.js microservices and APIs for our platform.",
          location: "Bengaluru",
        });
      expect(blocked.status).toBe(403);

      const verifyRes = await request(app)
        .patch(`/api/admin/recruiters/${recruiterId}/verification`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "approved", note: "Verified business" });
      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.user.verificationStatus).toBe("approved");
    });

    it("rejects invalid resume file types and spoofed magic bytes", async () => {
      const badExt = await request(app)
        .post("/api/profile/resume")
        .set("Authorization", `Bearer ${jobSeekerToken}`)
        .attach("resume", Buffer.from("plain text"), {
          filename: "resume.txt",
          contentType: "text/plain",
        });
      expect(badExt.status).toBe(400);

      const spoofedPdf = await request(app)
        .post("/api/profile/resume")
        .set("Authorization", `Bearer ${jobSeekerToken}`)
        .attach("resume", Buffer.from("NOT_A_REAL_PDF_HEADER"), {
          filename: "fake.pdf",
          contentType: "application/pdf",
        });
      expect(spoofedPdf.status).toBe(400);
      expect(spoofedPdf.body.message).toMatch(/signature/i);
    });

    it("uploads a valid PDF resume and protects download with authorization", async () => {
      await request(app)
        .put("/api/profile")
        .set("Authorization", `Bearer ${jobSeekerToken}`)
        .send({ skills: ["React", "Node.js", "MongoDB"], experienceYears: 3 });

      const uploadRes = await request(app)
        .post("/api/profile/resume")
        .set("Authorization", `Bearer ${jobSeekerToken}`)
        .attach("resume", VALID_PDF_BUFFER, {
          filename: "alice-resume.pdf",
          contentType: "application/pdf",
        });
      expect(uploadRes.status).toBe(200);
      expect(uploadRes.body.user.resume.originalName).toBe("alice-resume.pdf");

      const seekerDb = await User.findOne({ email: "alice@test.com" });
      if (seekerDb?.resume?.storageKey) {
        createdResumeKeys.push(seekerDb.resume.storageKey);
      }

      const unauthDownload = await request(app).get("/api/profile/resume");
      expect(unauthDownload.status).toBe(401);

      const ownDownload = await request(app)
        .get("/api/profile/resume")
        .set("Authorization", `Bearer ${jobSeekerToken}`);
      expect(ownDownload.status).toBe(200);
    });
  });

  describe("3. Job Posting, Adzuna Integration & Pagination", () => {
    it("allows verified recruiter to post jobs and enforces ownership on edits", async () => {
      const payloads = [
        {
          title: "Senior React Engineer",
          description: "Lead frontend engineering using React, TypeScript, and Tailwind CSS.",
          skillsRequired: ["React", "TypeScript", "Docker"],
          location: "Bengaluru",
          workMode: "hybrid",
          employmentType: "full-time",
          experienceLevel: "senior",
          experienceMin: 2,
          experienceMax: 5,
          salaryMin: 1200000,
          salaryMax: 1800000,
        },
        {
          title: "Node.js Backend Developer",
          description: "Design Express REST APIs, MongoDB schemas, and authentication flows.",
          skillsRequired: ["Node.js", "MongoDB"],
          location: "Hyderabad",
          workMode: "remote",
          employmentType: "full-time",
          experienceLevel: "mid",
        },
        {
          title: "Full Stack Intern",
          description: "Assist the engineering team in building modern web features.",
          skillsRequired: ["JavaScript"],
          location: "Remote",
          workMode: "remote",
          employmentType: "internship",
          experienceLevel: "entry",
        },
      ];

      const r1 = await request(app)
        .post("/api/recruiter/jobs")
        .set("Authorization", `Bearer ${recruiterToken}`)
        .send(payloads[0]);
      expect(r1.status).toBe(201);
      expect(r1.body.job.source).toBe("internal");
      postedJobId = r1.body.job.id;

      const r2 = await request(app)
        .post("/api/recruiter/jobs")
        .set("Authorization", `Bearer ${recruiterToken}`)
        .send(payloads[1]);
      secondJobId = r2.body.job.id;

      const r3 = await request(app)
        .post("/api/recruiter/jobs")
        .set("Authorization", `Bearer ${recruiterToken}`)
        .send(payloads[2]);
      thirdJobId = r3.body.job.id;

      // IDOR check: another recruiter cannot edit or delete Rachel's job
      const idorEdit = await request(app)
        .put(`/api/recruiter/jobs/${postedJobId}`)
        .set("Authorization", `Bearer ${otherRecruiterToken}`)
        .send({ title: "Hijacked Title" });
      expect(idorEdit.status).toBe(403);
    });

    it("paginates internal jobs accurately", async () => {
      const page1 = await request(app).get("/api/jobs?source=internal&page=1&limit=2");
      expect(page1.status).toBe(200);
      expect(page1.body.jobs).toHaveLength(2);
      expect(page1.body.jobs[0].source).toBe("internal");
      expect(page1.body.pagination).toMatchObject({
        page: 1,
        limit: 2,
        total: 3,
        totalPages: 2,
      });

      const page2 = await request(app).get("/api/jobs?source=internal&page=2&limit=2");
      expect(page2.status).toBe(200);
      expect(page2.body.jobs).toHaveLength(1);

      // Object-shaped query parameter injection must not crash the server
      const objQuery = await request(app).get("/api/jobs?source=internal&q[$ne]=1");
      expect(objQuery.status).toBe(200);

      // CORS allows deployed Render origin by default and rejects unknown origins with 403
      const allowedCors = await request(app)
        .get("/api/health")
        .set("Origin", "https://talent-bridge-frontend-qeat.onrender.com");
      expect(allowedCors.status).toBe(200);
      expect(allowedCors.headers["access-control-allow-origin"]).toBe(
        "https://talent-bridge-frontend-qeat.onrender.com"
      );

      const blockedCors = await request(app)
        .get("/api/health")
        .set("Origin", "https://evil-site.example.com");
      expect(blockedCors.status).toBe(403);
    });

    it("preserves Adzuna external integration and marks source=external", async () => {
      clearAdzunaCache();
      const spy = vi.spyOn(axios, "get").mockResolvedValueOnce({
        data: {
          count: 1,
          results: [
            {
              id: "998877",
              title: "<strong>Software</strong> Engineer",
              description: "<p>Build distributed cloud services in Node.js.</p>",
              company: { display_name: "CloudScale" },
              location: { display_name: "Pune, India" },
              contract_time: "full_time",
              salary_min: 900000,
              salary_max: 1400000,
              redirect_url: "https://www.adzuna.in/details/998877",
              created: "2026-12-01T10:00:00Z",
            },
          ],
        },
      });

      const res = await request(app).get("/api/jobs?source=external&q=software&page=1&limit=5");
      expect(res.status).toBe(200);
      expect(res.body.jobs).toHaveLength(1);
      expect(res.body.jobs[0]).toMatchObject({
        source: "external",
        sourceLabel: "External · Adzuna",
        title: "Software Engineer",
        applyUrl: "https://www.adzuna.in/details/998877",
      });
      spy.mockRestore();
    });
  });

  describe("4. Applications, Duplicate Prevention & Applicant Pagination", () => {
    it("allows job seeker to apply once and rejects duplicate application with 409", async () => {
      const apply1 = await request(app)
        .post("/api/applications")
        .set("Authorization", `Bearer ${jobSeekerToken}`)
        .send({ jobId: postedJobId, coverNote: "Excited to join Acme!" });
      expect(apply1.status).toBe(201);
      expect(apply1.body.application.status).toBe("applied");
      applicationId = apply1.body.application._id;

      const duplicate = await request(app)
        .post("/api/applications")
        .set("Authorization", `Bearer ${jobSeekerToken}`)
        .send({ jobId: postedJobId });
      expect(duplicate.status).toBe(409);
      expect(duplicate.body.message).toMatch(/already applied/i);
    });

    it("protects applicant resume downloads and paginates applicants", async () => {
      // Upload resume for Bob and apply to same job so there are 2 applicants
      await request(app)
        .post("/api/profile/resume")
        .set("Authorization", `Bearer ${otherSeekerToken}`)
        .attach("resume", VALID_PDF_BUFFER, {
          filename: "bob-resume.pdf",
          contentType: "application/pdf",
        });

      const bobDb = await User.findOne({ email: "bob@test.com" });
      if (bobDb?.resume?.storageKey) {
        createdResumeKeys.push(bobDb.resume.storageKey);
      }

      await request(app)
        .post("/api/applications")
        .set("Authorization", `Bearer ${otherSeekerToken}`)
        .send({ jobId: postedJobId });

      // Unauthorized user cannot download Alice's application resume
      const forbiddenResume = await request(app)
        .get(`/api/applications/${applicationId}/resume`)
        .set("Authorization", `Bearer ${otherSeekerToken}`);
      expect(forbiddenResume.status).toBe(403);

      const otherRecruiterResume = await request(app)
        .get(`/api/applications/${applicationId}/resume`)
        .set("Authorization", `Bearer ${otherRecruiterToken}`);
      expect(otherRecruiterResume.status).toBe(403);

      // Owning recruiter CAN download resume and paginate applicants
      const ownerResume = await request(app)
        .get(`/api/applications/${applicationId}/resume`)
        .set("Authorization", `Bearer ${recruiterToken}`);
      expect(ownerResume.status).toBe(200);

      const page1 = await request(app)
        .get(`/api/recruiter/jobs/${postedJobId}/applicants?page=1&limit=1`)
        .set("Authorization", `Bearer ${recruiterToken}`);
      expect(page1.status).toBe(200);
      expect(page1.body.applicants).toHaveLength(1);
      expect(page1.body.pagination).toMatchObject({
        page: 1,
        limit: 1,
        total: 2,
        totalPages: 2,
      });

      // Shortlist candidate
      const shortlist = await request(app)
        .patch(`/api/recruiter/applications/${applicationId}/status`)
        .set("Authorization", `Bearer ${recruiterToken}`)
        .send({ status: "shortlisted", note: "Strong React profile" });
      expect(shortlist.status).toBe(200);
      expect(shortlist.body.application.status).toBe("shortlisted");
    });

    it("supports saved jobs, reporting, and admin moderation", async () => {
      const saveRes = await request(app)
        .post("/api/saved-jobs")
        .set("Authorization", `Bearer ${jobSeekerToken}`)
        .send({ source: "internal", jobId: secondJobId });
      expect(saveRes.status).toBe(201);
      expect(saveRes.body.saved).toBe(true);

      const reportRes = await request(app)
        .post("/api/reports")
        .set("Authorization", `Bearer ${jobSeekerToken}`)
        .send({
          source: "internal",
          jobId: thirdJobId,
          reason: "misleading",
          details: "Suspicious compensation range",
        });
      expect(reportRes.status).toBe(201);

      const resolveRes = await request(app)
        .patch(`/api/admin/reports/${reportRes.body.report._id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "action_taken", jobAction: "flagged" });
      expect(resolveRes.status).toBe(200);
      expect(resolveRes.body.report.status).toBe("action_taken");
    });

    it("returns public company profile with paginated active internal jobs", async () => {
      const jobRes = await request(app).get(`/api/jobs/${postedJobId}`);
      expect(jobRes.status).toBe(200);
      const companyId = jobRes.body.job.company.id;

      const compRes = await request(app).get(`/api/companies/${companyId}?page=1&limit=2`);
      expect(compRes.status).toBe(200);
      expect(compRes.body.company.name).toBe("Acme Corp");
      expect(compRes.body.company.verified).toBe(true);
      expect(compRes.body.jobs.length).toBeGreaterThan(0);
      expect(compRes.body.pagination.limit).toBe(2);
    });

    it("supports application withdrawal for applied status and blocks withdrawal after shortlisting", async () => {
      // Alice's first application is already shortlisted -> cannot withdraw
      const blockedWithdraw = await request(app)
        .delete(`/api/applications/${applicationId}`)
        .set("Authorization", `Bearer ${jobSeekerToken}`);
      expect(blockedWithdraw.status).toBe(400);

      // Alice applies to secondJobId, then withdraws cleanly
      const applySecond = await request(app)
        .post("/api/applications")
        .set("Authorization", `Bearer ${jobSeekerToken}`)
        .send({ jobId: secondJobId });
      expect(applySecond.status).toBe(201);

      const withdrawRes = await request(app)
        .delete(`/api/applications/${applySecond.body.application._id}`)
        .set("Authorization", `Bearer ${jobSeekerToken}`);
      expect(withdrawRes.status).toBe(200);
      expect(withdrawRes.body.message).toMatch(/withdrawn/i);
    });

    it("supports forgot-password and reset-password token lifecycle", async () => {
      const forgotRes = await request(app)
        .post("/api/auth/forgot-password")
        .send({ email: "alice@test.com" });
      expect(forgotRes.status).toBe(200);

      // Simulate token issued to email by setting known token hash in DB
      const rawToken = "test-reset-token-abcdef123456";
      const hashed = crypto.createHash("sha256").update(rawToken).digest("hex");
      await User.findOneAndUpdate(
        { email: "alice@test.com" },
        {
          resetPasswordToken: hashed,
          resetPasswordExpires: new Date(Date.now() + 10 * 60 * 1000),
        }
      );

      const resetRes = await request(app)
        .post("/api/auth/reset-password")
        .send({ token: rawToken, password: "NewPassword123!" });
      expect(resetRes.status).toBe(200);

      const oldLogin = await request(app)
        .post("/api/auth/login")
        .send({ email: "alice@test.com", password: "Password123!" });
      expect(oldLogin.status).toBe(401);

      const newLogin = await request(app)
        .post("/api/auth/login")
        .send({ email: "alice@test.com", password: "NewPassword123!" });
      expect(newLogin.status).toBe(200);
    });
  });
});
