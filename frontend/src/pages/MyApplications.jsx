import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FiBriefcase, FiDownload, FiTrash2 } from "react-icons/fi";
import api, { downloadProtectedFile, getErrorMessage } from "../services/api";
import {
  CompanyLogo,
  EmptyState,
  ErrorState,
  LoadingSpinner,
  Pagination,
  StatusBadge,
} from "../components/UIStates";

export default function MyApplications() {
  const [applications, setApplications] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [withdrawingId, setWithdrawingId] = useState(null);

  const fetchApplications = () => {
    setLoading(true);
    setError("");
    setReloadKey((k) => k + 1);
  };

  const handleWithdraw = async (appId) => {
    if (!window.confirm("Withdraw this job application? This cannot be undone.")) {
      return;
    }
    setWithdrawingId(appId);
    setError("");
    try {
      await api.delete(`/applications/${appId}`);
      fetchApplications();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to withdraw application."));
    } finally {
      setWithdrawingId(null);
    }
  };

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.get("/applications/me", {
        params: { page, limit: 8, ...(statusFilter ? { status: statusFilter } : {}) },
      }),
      api.get("/applications/analytics/me"),
    ])
      .then(([appsRes, analyticsRes]) => {
        if (!cancelled) {
          setApplications(appsRes.data.applications || []);
          setPagination(appsRes.data.pagination || { page: 1, totalPages: 1, total: 0 });
          setAnalytics(analyticsRes.data);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, "Unable to load your applications."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [page, statusFilter, reloadKey]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">
            My Applications
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track status updates and your complete application history.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="">All Statuses</option>
          <option value="applied">Applied</option>
          <option value="under_review">Under Review</option>
          <option value="shortlisted">Shortlisted</option>
          <option value="interview">Interview</option>
          <option value="hired">Hired</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {/* Analytics Summary */}
      {analytics && (
        <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Total Applied</p>
            <p className="mt-1 text-2xl font-extrabold">{analytics.totalApplications}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Shortlisted / Interview</p>
            <p className="mt-1 text-2xl font-extrabold text-indigo-600 dark:text-indigo-400">
              {(analytics.byStatus?.shortlisted || 0) + (analytics.byStatus?.interview || 0)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Offers / Hired</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
              {analytics.byStatus?.hired || 0}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Under Review</p>
            <p className="mt-1 text-2xl font-extrabold">
              {analytics.byStatus?.under_review || 0}
            </p>
          </div>
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Loading application history..." />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchApplications} />
      ) : applications.length === 0 ? (
        <EmptyState
          icon={FiBriefcase}
          title="No applications found"
          description="Apply to internal direct-apply roles to track your application progress here."
          action={
            <Link
              to="/jobs?source=internal"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Browse Internal Jobs
            </Link>
          }
        />
      ) : (
        <>
          <div className="space-y-4">
            {applications.map((app) => (
              <div
                key={app._id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <CompanyLogo
                      name={app.job?.company?.name || "Company"}
                      logoUrl={app.job?.company?.logoUrl}
                    />
                    <div>
                      <Link
                        to={app.job?._id ? `/jobs/${app.job._id}` : "/jobs"}
                        className="text-lg font-bold text-slate-900 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400"
                      >
                        {app.job?.title || "Position"}
                      </Link>
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        {app.job?.company?.name} · {app.job?.location}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Applied on {new Date(app.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={app.status} />
                  </div>
                </div>

                {app.statusHistory?.length > 0 && (
                  <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Status Timeline
                    </p>
                    <div className="flex flex-wrap gap-3">
                      {app.statusHistory.map((step, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800/70"
                        >
                          <span className="font-semibold capitalize">
                            {step.status.replace(/_/g, " ")}
                          </span>
                          <span className="ml-1.5 text-slate-400">
                            {new Date(step.changedAt).toLocaleDateString()}
                          </span>
                          {step.note && (
                            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-300">
                              {step.note}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-4 flex flex-wrap justify-end gap-2">
                  {["applied", "under_review"].includes(app.status) && (
                    <button
                      type="button"
                      disabled={withdrawingId === app._id}
                      onClick={() => handleWithdraw(app._id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50 dark:border-rose-900 dark:text-rose-400 dark:hover:bg-rose-950/40"
                    >
                      <FiTrash2 className="h-3.5 w-3.5" />
                      {withdrawingId === app._id ? "Withdrawing..." : "Withdraw"}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      downloadProtectedFile(
                        `/applications/${app._id}/resume`,
                        app.resumeSnapshot?.originalName || "resume.pdf"
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <FiDownload className="h-3.5 w-3.5" />
                    Download Submitted Resume
                  </button>
                </div>
              </div>
            ))}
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
