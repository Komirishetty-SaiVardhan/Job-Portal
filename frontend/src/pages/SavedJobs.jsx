import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FiBookmark, FiExternalLink, FiMapPin, FiTrash2 } from "react-icons/fi";
import api, { getErrorMessage } from "../services/api";
import {
  CompanyLogo,
  EmptyState,
  ErrorState,
  JobCardSkeleton,
  Pagination,
} from "../components/UIStates";

export default function SavedJobs() {
  const [savedJobs, setSavedJobs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchSaved = () => {
    setLoading(true);
    setError("");
    setReloadKey((k) => k + 1);
  };

  useEffect(() => {
    let cancelled = false;
    api
      .get("/saved-jobs", { params: { page, limit: 8 } })
      .then((res) => {
        if (!cancelled) {
          setSavedJobs(res.data.savedJobs || []);
          setPagination(res.data.pagination || { page: 1, totalPages: 1, total: 0 });
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, "Failed to load saved jobs."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [page, reloadKey]);

  const handleRemove = async (id) => {
    try {
      await api.delete(`/saved-jobs/${id}`);
      setSavedJobs((prev) => prev.filter((item) => item._id !== id));
    } catch (err) {
      setError(getErrorMessage(err, "Unable to remove saved job."));
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">
          Saved Jobs
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Bookmarked internal and external Adzuna listings.
        </p>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <JobCardSkeleton key={i} />
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={fetchSaved} />
      ) : savedJobs.length === 0 ? (
        <EmptyState
          icon={FiBookmark}
          title="No saved jobs yet"
          description="Bookmark roles while browsing to compare them and apply later."
          action={
            <Link
              to="/jobs"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Browse Jobs
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {savedJobs.map((item) => {
              const isInternal = item.source === "internal";
              const snap = item.snapshot || {};
              const companyName =
                item.internalJob?.company?.name || snap.companyName || "Employer";
              const logoUrl =
                item.internalJob?.company?.logoUrl || snap.companyLogo || "";

              return (
                <div
                  key={item._id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <CompanyLogo name={companyName} logoUrl={logoUrl} />
                        <div>
                          <h2 className="font-bold text-slate-900 dark:text-white">
                            {item.internalJob?.title || snap.title}
                          </h2>
                          <p className="text-sm text-slate-500 dark:text-slate-400">
                            {companyName}
                          </p>
                        </div>
                      </div>

                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          isInternal
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                        }`}
                      >
                        {isInternal ? "Internal" : "External · Adzuna"}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
                        <FiMapPin className="h-3.5 w-3.5" />
                        {item.internalJob?.location || snap.location}
                      </span>
                      <span className="rounded-lg bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                        {snap.salaryLabel || "Salary not disclosed"}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => handleRemove(item._id)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 hover:underline dark:text-rose-400"
                    >
                      <FiTrash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>

                    {isInternal && item.internalJob?._id ? (
                      <Link
                        to={`/jobs/${item.internalJob._id}`}
                        className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        View &amp; Apply
                      </Link>
                    ) : snap.redirectUrl ? (
                      <a
                        href={snap.redirectUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
                      >
                        Open on Adzuna
                        <FiExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>

          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
