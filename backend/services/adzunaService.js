import axios from "axios";
import { stripHtml, sanitizeHttpUrl, formatSalaryRange } from "../utils/sanitize.js";

const CACHE_TTL_MS = 5 * 60 * 1000;
const STALE_TTL_MS = 30 * 60 * 1000;
const adzunaCache = new Map();
const inFlightRequests = new Map();

function mapContractType(job) {
  if (job.contract_time === "part_time") return "part-time";
  if (job.contract_type === "contract") return "contract";
  if (job.contract_time === "full_time") return "full-time";
  if (/intern/i.test(job.title || "")) return "internship";
  return "full-time";
}

function inferWorkMode(text = "") {
  const lower = text.toLowerCase();
  if (/\bremote\b|\bwork from home\b|\bwfh\b/.test(lower)) return "remote";
  if (/\bhybrid\b/.test(lower)) return "hybrid";
  return "onsite";
}

function inferExperienceLevel(text = "") {
  const lower = text.toLowerCase();
  if (/\b(lead|principal|staff|architect)\b/.test(lower)) return "lead";
  if (/\b(senior|sr\.?|5\+|6\+|7\+)\b/.test(lower)) return "senior";
  if (/\b(intern|fresher|junior|jr\.?|entry|0-1|0-2)\b/.test(lower)) return "entry";
  return "mid";
}

export function normalizeAdzunaJob(raw) {
  const title = stripHtml(raw.title || "Untitled Position");
  const description = stripHtml(raw.description || "");
  const combinedText = `${title} ${description}`;
  const salaryMin = typeof raw.salary_min === "number" ? Math.round(raw.salary_min) : null;
  const salaryMax = typeof raw.salary_max === "number" ? Math.round(raw.salary_max) : null;

  return {
    id: `adzuna_${raw.id}`,
    externalId: String(raw.id),
    source: "external",
    sourceLabel: "External · Adzuna",
    title,
    description,
    requirements: [],
    skillsRequired: [],
    company: {
      name: stripHtml(raw.company?.display_name || "External Employer"),
      logoUrl: "",
      verified: false,
    },
    location: stripHtml(raw.location?.display_name || "India"),
    workMode: inferWorkMode(combinedText),
    employmentType: mapContractType(raw),
    experienceLevel: inferExperienceLevel(combinedText),
    experienceLabel: "",
    salaryMin,
    salaryMax,
    currency: "INR",
    salaryLabel: formatSalaryRange(salaryMin, salaryMax, "INR"),
    applyUrl: sanitizeHttpUrl(raw.redirect_url || ""),
    category: stripHtml(raw.category?.label || ""),
    status: "active",
    createdAt: raw.created || new Date().toISOString(),
  };
}

/**
 * Fetches jobs from the Adzuna API with query forwarding and short TTL caching.
 */
export async function fetchAdzunaJobs({
  q = "software developer",
  location = "",
  page = 1,
  limit = 10,
  salaryMin = null,
  employmentType = "",
  workMode = "",
  experienceLevel = "",
} = {}) {
  const appId = process.env.ADZUNA_APP_ID;
  const appKey = process.env.ADZUNA_APP_KEY;

  if (!appId || !appKey) {
    throw new Error("Adzuna API credentials are not configured");
  }

  const safePage = Math.max(1, Math.min(50, Number(page) || 1));
  const safeLimit = Math.max(1, Math.min(50, Number(limit) || 10));

  const queryParts = [q?.trim() || "software developer"];
  if (workMode === "remote" || workMode === "hybrid") {
    queryParts.push(workMode);
  }
  if (experienceLevel === "entry") {
    queryParts.push("junior");
  } else if (experienceLevel === "senior" || experienceLevel === "lead") {
    queryParts.push(experienceLevel);
  }
  const searchQuery = queryParts.join(" ");

  const params = new URLSearchParams({
    app_id: appId,
    app_key: appKey,
    results_per_page: String(safeLimit),
    what: searchQuery,
    "content-type": "application/json",
  });

  if (location?.trim()) {
    params.set("where", location.trim());
  }
  if (salaryMin && Number(salaryMin) > 0) {
    params.set("salary_min", String(Math.round(Number(salaryMin))));
  }
  if (employmentType === "full-time") {
    params.set("full_time", "1");
  } else if (employmentType === "part-time") {
    params.set("part_time", "1");
  } else if (employmentType === "contract") {
    params.set("contract", "1");
  }

  const cacheKey = `${safePage}:${params.toString()}`;
  const cached = adzunaCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }

  if (inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey);
  }

  const url = `https://api.adzuna.com/v1/api/jobs/in/search/${safePage}?${params.toString()}`;

  const requestPromise = (async () => {
    let lastError;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await axios.get(url, { timeout: 10000 });
        const results = Array.isArray(response.data?.results)
          ? response.data.results.map(normalizeAdzunaJob)
          : [];
        const total = Number(response.data?.count) || results.length;

        const payload = {
          jobs: results,
          total,
        };

        adzunaCache.set(cacheKey, { timestamp: Date.now(), data: payload });
        return payload;
      } catch (err) {
        lastError = err;
        const status = err?.response?.status;
        if ((status === 429 || status === 503) && attempt === 0 && process.env.NODE_ENV !== "test") {
          await new Promise((resolve) => setTimeout(resolve, 750));
          continue;
        }
        break;
      }
    }

    if (cached && Date.now() - cached.timestamp < STALE_TTL_MS) {
      return cached.data;
    }

    throw lastError;
  })();

  inFlightRequests.set(cacheKey, requestPromise);
  try {
    return await requestPromise;
  } finally {
    inFlightRequests.delete(cacheKey);
  }
}

export function clearAdzunaCache() {
  adzunaCache.clear();
  inFlightRequests.clear();
}
