import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FiArrowRight,
  FiAward,
  FiBriefcase,
  FiGlobe,
  FiShield,
} from "react-icons/fi";
import api, { getErrorMessage } from "../services/api";
import { useAuth } from "../context/useAuth";
import SearchBar from "../components/SearchBar";
import JobCard from "../components/JobCard";
import {
  EmptyState,
  ErrorState,
  JobCardSkeleton,
} from "../components/UIStates";

const QUICK_ROLES = [
  "Software Developer",
  "Frontend React",
  "Node.js Backend",
  "Full Stack",
  "Data Analyst",
  "UI/UX Designer",
];

export default function Home() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [keyword, setKeyword] = useState("");
  const [location, setLocation] = useState("");
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [reloadKey, setReloadKey] = useState(0);

  const fetchFeatured = () => {
    setLoading(true);
    setError("");
    setReloadKey((k) => k + 1);
  };

  useEffect(() => {
    let cancelled = false;
    api
      .get("/jobs", { params: { page: 1, limit: 6 } })
      .then((res) => {
        if (!cancelled) {
          setJobs(res.data.jobs || []);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, "Unable to load featured jobs right now."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const handleSearch = () => {
    const params = new URLSearchParams();
    if (keyword.trim()) params.set("q", keyword.trim());
    if (location.trim()) params.set("location", location.trim());
    navigate(`/jobs${params.toString() ? `?${params.toString()}` : ""}`);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200 bg-gradient-to-br from-indigo-50 via-white to-sky-50 px-6 py-12 shadow-sm sm:px-12 sm:py-16 dark:border-slate-800 dark:from-slate-900 dark:via-slate-950 dark:to-indigo-950/40">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white/80 px-3.5 py-1 text-xs font-semibold text-indigo-700 shadow-2xs dark:border-indigo-800 dark:bg-slate-900 dark:text-indigo-300">
            <FiGlobe className="h-3.5 w-3.5" />
            Internal Direct Hiring + Live Adzuna Jobs
          </span>

          <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
            Find roles that match your{" "}
            <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent dark:from-indigo-400 dark:to-violet-400">
              skills & ambition
            </span>
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-600 sm:text-lg dark:text-slate-300">
            Discover verified internal opportunities with direct applications, alongside thousands of live listings from Adzuna.
          </p>

          <div className="mt-8">
            <SearchBar
              keyword={keyword}
              location={location}
              onKeywordChange={setKeyword}
              onLocationChange={setLocation}
              onSubmit={handleSearch}
            />
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Popular:
            </span>
            {QUICK_ROLES.map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => navigate(`/jobs?q=${encodeURIComponent(role)}`)}
                className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-indigo-700 dark:hover:text-indigo-300"
              >
                {role}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Value Pillars */}
      <section className="mt-12 grid gap-5 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
            <FiAward className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
            For Job Seekers
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Upload your resume once, apply in seconds, and track every application status in real time.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
            <FiBriefcase className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
            For Recruiters
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Build your verified company profile, publish structured job posts, and review candidate resumes securely.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400">
            <FiShield className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
            Verified & Transparent
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Clear badges separate Direct Apply internal roles from External Adzuna listings, backed by admin moderation.
          </p>
        </div>
      </section>

      {/* Latest Jobs */}
      <section className="mt-14">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
              Latest Opportunities
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Live roles from verified employers and Adzuna
            </p>
          </div>

          <div className="flex items-center gap-3">
            {!user && (
              <Link
                to="/signup"
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Post a Job
              </Link>
            )}
            <Link
              to="/jobs"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              Browse All Jobs
              <FiArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="grid gap-5 md:grid-cols-2">
            {Array.from({ length: 4 }).map((_, idx) => (
              <JobCardSkeleton key={idx} />
            ))}
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={fetchFeatured} />
        ) : jobs.length === 0 ? (
          <EmptyState
            title="No jobs found right now"
            description="Check back soon or try searching the full jobs directory."
            action={
              <Link
                to="/jobs"
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Explore Jobs
              </Link>
            }
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {jobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
