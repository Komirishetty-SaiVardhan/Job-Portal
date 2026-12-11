import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import authRoutes from "./routes/authRoutes.js";
import jobRoutes from "./routes/jobRoutes.js";
import profileRoutes from "./routes/profileRoutes.js";
import savedJobRoutes from "./routes/savedJobRoutes.js";
import applicationRoutes from "./routes/applicationRoutes.js";
import recruiterRoutes from "./routes/recruiterRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import reportRoutes from "./routes/reportRoutes.js";
import companyRoutes from "./routes/companyRoutes.js";
import { getDbStatus } from "./config/db.js";
import { notFound, errorHandler, requireDbConnected } from "./middleware/errorMiddleware.js";

const app = express();

app.set("trust proxy", 1);

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  skip: () => process.env.NODE_ENV === "test",
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests. Please slow down and try again shortly." },
});

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

const normalizeOrigin = (url = "") => url.trim().replace(/\/+$/, "");

const defaultOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "https://talent-bridge-frontend-qeat.onrender.com",
];

const envOrigins = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map(normalizeOrigin)
  .filter(Boolean);

const allowedOrigins = Array.from(
  new Set([
    ...(envOrigins.length ? envOrigins : defaultOrigins),
    ...(process.env.FRONTEND_URL ? [normalizeOrigin(process.env.FRONTEND_URL)] : []),
  ])
);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(normalizeOrigin(origin))) {
        return callback(null, true);
      }
      const err = new Error("Not allowed by CORS");
      err.statusCode = 403;
      return callback(err);
    },
    credentials: true,
  })
);

app.use(express.json({ limit: "1mb" }));

app.get("/", (_req, res) => {
  res.json({ message: "Job Portal Backend Running", status: "ok" });
});

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    database: getDbStatus(),
    timestamp: new Date().toISOString(),
  });
});

app.use("/api", apiLimiter);

app.use("/api/auth", requireDbConnected, authRoutes);
app.use("/api/jobs", jobRoutes);
app.use("/api/companies", requireDbConnected, companyRoutes);
app.use("/api/profile", requireDbConnected, profileRoutes);
app.use("/api/saved-jobs", requireDbConnected, savedJobRoutes);
app.use("/api/applications", requireDbConnected, applicationRoutes);
app.use("/api/recruiter", recruiterRoutes);
app.use("/api/admin", requireDbConnected, adminRoutes);
app.use("/api/reports", requireDbConnected, reportRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
