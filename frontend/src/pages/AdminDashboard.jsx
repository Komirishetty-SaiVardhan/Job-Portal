import { useEffect, useState } from "react";
import {
  FiBarChart2,
  FiBriefcase,
  FiCheck,
  FiFlag,
  FiShield,
  FiUsers,
  FiX,
} from "react-icons/fi";
import api, { getErrorMessage } from "../services/api";
import {
  EmptyState,
  ErrorState,
  LoadingSpinner,
  Pagination,
  StatusBadge,
} from "../components/UIStates";

export default function AdminDashboard() {
  const [tab, setTab] = useState("analytics");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Analytics
  const [analytics, setAnalytics] = useState(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(true);

  // Users
  const [users, setUsers] = useState([]);
  const [usersPage, setUsersPage] = useState(1);
  const [usersPagination, setUsersPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [roleFilter, setRoleFilter] = useState("");
  const [verificationFilter, setVerificationFilter] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [loadingUsers, setLoadingUsers] = useState(true);

  // Jobs
  const [jobs, setJobs] = useState([]);
  const [jobsPage, setJobsPage] = useState(1);
  const [jobsPagination, setJobsPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [jobStatusFilter, setJobStatusFilter] = useState("");
  const [loadingJobs, setLoadingJobs] = useState(true);

  // Reports
  const [reports, setReports] = useState([]);
  const [reportsPage, setReportsPage] = useState(1);
  const [reportsPagination, setReportsPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [reportStatusFilter, setReportStatusFilter] = useState("");
  const [loadingReports, setLoadingReports] = useState(true);

  const flash = (msg) => {
    setMessage(msg);
    setTimeout(() => setMessage(""), 3500);
  };

  const [analyticsKey, setAnalyticsKey] = useState(0);
  const [usersKey, setUsersKey] = useState(0);
  const [jobsKey, setJobsKey] = useState(0);
  const [reportsKey, setReportsKey] = useState(0);

  const fetchAnalytics = () => {
    setLoadingAnalytics(true);
    setAnalyticsKey((k) => k + 1);
  };

  const fetchUsers = () => {
    setLoadingUsers(true);
    setUsersKey((k) => k + 1);
  };

  const fetchJobs = () => {
    setLoadingJobs(true);
    setJobsKey((k) => k + 1);
  };

  const fetchReports = () => {
    setLoadingReports(true);
    setReportsKey((k) => k + 1);
  };

  useEffect(() => {
    let cancelled = false;
    api
      .get("/admin/analytics")
      .then((res) => {
        if (!cancelled) setAnalytics(res.data);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Failed to load admin analytics."));
      })
      .finally(() => {
        if (!cancelled) setLoadingAnalytics(false);
      });
    return () => {
      cancelled = true;
    };
  }, [analyticsKey]);

  useEffect(() => {
    if (tab !== "users") return;
    let cancelled = false;
    api
      .get("/admin/users", {
        params: {
          page: usersPage,
          limit: 10,
          ...(roleFilter ? { role: roleFilter } : {}),
          ...(verificationFilter ? { verificationStatus: verificationFilter } : {}),
          ...(userSearch.trim() ? { q: userSearch.trim() } : {}),
        },
      })
      .then((res) => {
        if (!cancelled) {
          setUsers(res.data.users || []);
          setUsersPagination(res.data.pagination || { page: 1, totalPages: 1, total: 0 });
        }
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Failed to load users."));
      })
      .finally(() => {
        if (!cancelled) setLoadingUsers(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, usersPage, roleFilter, verificationFilter, userSearch, usersKey]);

  useEffect(() => {
    if (tab !== "jobs") return;
    let cancelled = false;
    api
      .get("/admin/jobs", {
        params: {
          page: jobsPage,
          limit: 10,
          ...(jobStatusFilter ? { status: jobStatusFilter } : {}),
        },
      })
      .then((res) => {
        if (!cancelled) {
          setJobs(res.data.jobs || []);
          setJobsPagination(res.data.pagination || { page: 1, totalPages: 1, total: 0 });
        }
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Failed to load jobs."));
      })
      .finally(() => {
        if (!cancelled) setLoadingJobs(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, jobsPage, jobStatusFilter, jobsKey]);

  useEffect(() => {
    if (tab !== "reports") return;
    let cancelled = false;
    api
      .get("/admin/reports", {
        params: {
          page: reportsPage,
          limit: 10,
          ...(reportStatusFilter ? { status: reportStatusFilter } : {}),
        },
      })
      .then((res) => {
        if (!cancelled) {
          setReports(res.data.reports || []);
          setReportsPagination(res.data.pagination || { page: 1, totalPages: 1, total: 0 });
        }
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Failed to load job reports."));
      })
      .finally(() => {
        if (!cancelled) setLoadingReports(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, reportsPage, reportStatusFilter, reportsKey]);

  const handleToggleActive = async (userItem) => {
    try {
      await api.patch(`/admin/users/${userItem.id}/status`, {
        isActive: !userItem.isActive,
      });
      fetchUsers();
      fetchAnalytics();
      flash(`User ${!userItem.isActive ? "activated" : "deactivated"}.`);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to update user status."));
    }
  };

  const handleVerifyRecruiter = async (recruiterId, status) => {
    try {
      await api.patch(`/admin/recruiters/${recruiterId}/verification`, {
        status,
      });
      fetchUsers();
      fetchAnalytics();
      flash(`Recruiter verification set to ${status}.`);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to update verification."));
    }
  };

  const handleJobModeration = async (jobId, status) => {
    try {
      await api.patch(`/admin/jobs/${jobId}/status`, { status });
      fetchJobs();
      fetchAnalytics();
      flash(`Job marked as ${status}.`);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to update job status."));
    }
  };

  const handleReportResolution = async (reportId, status, jobAction = "none") => {
    try {
      await api.patch(`/admin/reports/${reportId}`, {
        status,
        jobAction,
      });
      fetchReports();
      fetchAnalytics();
      flash(`Report updated to ${status.replace(/_/g, " ")}.`);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to update report."));
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600 text-white">
          <FiShield className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">
            Admin Console
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Platform analytics, recruiter verification, user governance, and job moderation.
          </p>
        </div>
      </div>

      {message && (
        <div className="mb-4 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
          {message}
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { id: "analytics", label: "Dashboard Analytics", icon: FiBarChart2 },
          { id: "users", label: "Users & Recruiter Verification", icon: FiUsers },
          { id: "jobs", label: "Job Listings", icon: FiBriefcase },
          { id: "reports", label: "Suspicious Reports", icon: FiFlag },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              tab === id
                ? "bg-indigo-600 text-white"
                : "bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Analytics Tab */}
      {tab === "analytics" && (
        loadingAnalytics ? (
          <LoadingSpinner label="Loading platform analytics..." />
        ) : !analytics ? (
          <ErrorState message="Could not load analytics." onRetry={fetchAnalytics} />
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
              {[
                { label: "Total Users", value: analytics.summary.totalUsers },
                { label: "Pending Recruiters", value: analytics.summary.pendingRecruiters },
                { label: "Active Jobs", value: analytics.summary.activeJobs },
                { label: "Flagged Jobs", value: analytics.summary.flaggedJobs },
                { label: "Applications", value: analytics.summary.totalApplications },
                { label: "Open Reports", value: analytics.summary.openReports },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {stat.label}
                  </p>
                  <p className="mt-1 text-2xl font-extrabold">{stat.value}</p>
                </div>
              ))}
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="text-base font-bold">Users by Role</h2>
                <div className="mt-4 space-y-3">
                  {Object.entries(analytics.usersByRole || {}).map(([role, count]) => (
                    <div key={role} className="flex items-center justify-between text-sm">
                      <span className="capitalize text-slate-600 dark:text-slate-300">{role}</span>
                      <span className="font-bold">{count}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="text-base font-bold">Application Status Breakdown</h2>
                <div className="mt-4 space-y-2.5">
                  {Object.entries(analytics.appsByStatus || {}).map(([status, count]) => (
                    <div key={status} className="flex items-center justify-between text-sm">
                      <span className="capitalize text-slate-600 dark:text-slate-300">
                        {status.replace(/_/g, " ")}
                      </span>
                      <span className="font-bold">{count}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )
      )}

      {/* Users & Verification Tab */}
      {tab === "users" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <input
              type="text"
              placeholder="Search name or email..."
              value={userSearch}
              onChange={(e) => {
                setUserSearch(e.target.value);
                setUsersPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm sm:w-64 dark:border-slate-700 dark:bg-slate-900"
            />
            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setUsersPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="">All Roles</option>
              <option value="jobseeker">Job Seekers</option>
              <option value="recruiter">Recruiters</option>
              <option value="admin">Admins</option>
            </select>
            <select
              value={verificationFilter}
              onChange={(e) => {
                setVerificationFilter(e.target.value);
                setUsersPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="">All Verification States</option>
              <option value="pending">Pending Verification</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          {loadingUsers ? (
            <LoadingSpinner label="Loading users..." />
          ) : users.length === 0 ? (
            <EmptyState title="No users matched your filters" />
          ) : (
            <>
              <div className="space-y-3">
                {users.map((u) => (
                  <div
                    key={u.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold">{u.name}</span>
                        <StatusBadge status={u.role} />
                        {u.role === "recruiter" && (
                          <StatusBadge status={u.verificationStatus} />
                        )}
                        {!u.isActive && <StatusBadge status="removed" />}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {u.email}
                        {u.company?.name ? ` · Company: ${u.company.name}` : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {u.role === "recruiter" && u.verificationStatus !== "approved" && (
                        <button
                          type="button"
                          onClick={() => handleVerifyRecruiter(u.id, "approved")}
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <FiCheck className="h-3.5 w-3.5" />
                          Approve Recruiter
                        </button>
                      )}
                      {u.role === "recruiter" && u.verificationStatus === "pending" && (
                        <button
                          type="button"
                          onClick={() => handleVerifyRecruiter(u.id, "rejected")}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400"
                        >
                          <FiX className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      )}
                      {u.role !== "admin" && (
                        <button
                          type="button"
                          onClick={() => handleToggleActive(u)}
                          className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                        >
                          {u.isActive ? "Deactivate" : "Activate"}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <Pagination
                page={usersPagination.page}
                totalPages={usersPagination.totalPages}
                total={usersPagination.total}
                onPageChange={setUsersPage}
              />
            </>
          )}
        </div>
      )}

      {/* Jobs Moderation Tab */}
      {tab === "jobs" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <select
              value={jobStatusFilter}
              onChange={(e) => {
                setJobStatusFilter(e.target.value);
                setJobsPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="">All Job Statuses</option>
              <option value="active">Active</option>
              <option value="closed">Closed</option>
              <option value="flagged">Flagged</option>
              <option value="removed">Removed</option>
            </select>
          </div>

          {loadingJobs ? (
            <LoadingSpinner label="Loading job listings..." />
          ) : jobs.length === 0 ? (
            <EmptyState title="No internal jobs found" />
          ) : (
            <>
              <div className="space-y-3">
                {jobs.map((job) => (
                  <div
                    key={job.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold">{job.title}</span>
                        <StatusBadge status={job.status} />
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {job.company?.name} · {job.location} · Recruiter: {job.recruiter?.email}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {job.status !== "active" && (
                        <button
                          type="button"
                          onClick={() => handleJobModeration(job.id, "active")}
                          className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Restore Active
                        </button>
                      )}
                      {job.status !== "flagged" && (
                        <button
                          type="button"
                          onClick={() => handleJobModeration(job.id, "flagged")}
                          className="rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Flag
                        </button>
                      )}
                      {job.status !== "removed" && (
                        <button
                          type="button"
                          onClick={() => handleJobModeration(job.id, "removed")}
                          className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <Pagination
                page={jobsPagination.page}
                totalPages={jobsPagination.totalPages}
                total={jobsPagination.total}
                onPageChange={setJobsPage}
              />
            </>
          )}
        </div>
      )}

      {/* Reports Tab */}
      {tab === "reports" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <select
              value={reportStatusFilter}
              onChange={(e) => {
                setReportStatusFilter(e.target.value);
                setReportsPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="">All Reports</option>
              <option value="open">Open</option>
              <option value="reviewed">Reviewed</option>
              <option value="action_taken">Action Taken</option>
              <option value="dismissed">Dismissed</option>
            </select>
          </div>

          {loadingReports ? (
            <LoadingSpinner label="Loading reports..." />
          ) : reports.length === 0 ? (
            <EmptyState icon={FiFlag} title="No suspicious job reports" />
          ) : (
            <>
              <div className="space-y-3">
                {reports.map((rep) => (
                  <div
                    key={rep._id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold">{rep.jobSnapshot?.title}</span>
                          <StatusBadge status={rep.status} />
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase dark:bg-slate-800">
                            {rep.reason}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          Source: {rep.source} · Reported by {rep.reporter?.email}
                        </p>
                        {rep.details && (
                          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                            {rep.details}
                          </p>
                        )}
                      </div>

                      {rep.status === "open" && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleReportResolution(rep._id, "dismissed")}
                            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700"
                          >
                            Dismiss
                          </button>
                          {rep.source === "internal" && (
                            <button
                              type="button"
                              onClick={() =>
                                handleReportResolution(rep._id, "action_taken", "flagged")
                              }
                              className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              Flag Job &amp; Resolve
                            </button>
                          )}
                          {rep.source === "external" && (
                            <button
                              type="button"
                              onClick={() => handleReportResolution(rep._id, "reviewed")}
                              className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              Mark Reviewed
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <Pagination
                page={reportsPagination.page}
                totalPages={reportsPagination.totalPages}
                total={reportsPagination.total}
                onPageChange={setReportsPage}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}
