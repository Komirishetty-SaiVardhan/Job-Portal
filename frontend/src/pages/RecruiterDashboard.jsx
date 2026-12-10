import { useEffect, useState } from "react";
import {
  FiAlertTriangle,
  FiBarChart2,
  FiBriefcase,
  FiCheckCircle,
  FiDownload,
  FiEdit2,
  FiPlus,
  FiTrash2,
  FiUploadCloud,
  FiUsers,
} from "react-icons/fi";
import api, { downloadProtectedFile, getErrorMessage } from "../services/api";
import { useAuth } from "../context/useAuth";
import {
  CompanyLogo,
  EmptyState,
  ErrorState,
  LoadingSpinner,
  Pagination,
  StatusBadge,
} from "../components/UIStates";

const INITIAL_JOB_FORM = {
  title: "",
  location: "",
  workMode: "onsite",
  employmentType: "full-time",
  experienceLevel: "mid",
  experienceMin: 1,
  experienceMax: 4,
  salaryMin: "",
  salaryMax: "",
  currency: "INR",
  skillsText: "",
  requirementsText: "",
  description: "",
};

export default function RecruiterDashboard() {
  const { user } = useAuth();
  const [tab, setTab] = useState("overview");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Analytics
  const [analytics, setAnalytics] = useState(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(true);

  // Company
  const [company, setCompany] = useState({
    name: "",
    website: "",
    industry: "",
    size: "",
    location: "",
    description: "",
    logoUrl: "",
  });
  const [savingCompany, setSavingCompany] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  // Jobs
  const [jobs, setJobs] = useState([]);
  const [jobsPage, setJobsPage] = useState(1);
  const [jobsPagination, setJobsPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [editingJobId, setEditingJobId] = useState(null);
  const [jobForm, setJobForm] = useState(INITIAL_JOB_FORM);
  const [savingJob, setSavingJob] = useState(false);

  // Applicants
  const [selectedJob, setSelectedJob] = useState(null);
  const [applicants, setApplicants] = useState([]);
  const [applicantsPage, setApplicantsPage] = useState(1);
  const [applicantsPagination, setApplicantsPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [applicantStatusFilter, setApplicantStatusFilter] = useState("");
  const [loadingApplicants, setLoadingApplicants] = useState(false);

  const isVerified = user?.verificationStatus === "approved" || user?.role === "admin";

  const flash = (msg) => {
    setMessage(msg);
    setTimeout(() => setMessage(""), 3500);
  };

  const [analyticsKey, setAnalyticsKey] = useState(0);
  const [jobsKey, setJobsKey] = useState(0);
  const [applicantsKey, setApplicantsKey] = useState(0);

  const fetchAnalyticsAndCompany = () => {
    setLoadingAnalytics(true);
    setAnalyticsKey((k) => k + 1);
  };

  const fetchJobs = () => {
    setLoadingJobs(true);
    setJobsKey((k) => k + 1);
  };

  const fetchApplicants = () => {
    setLoadingApplicants(true);
    setApplicantsKey((k) => k + 1);
  };

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.get("/recruiter/analytics"), api.get("/recruiter/company")])
      .then(([anRes, compRes]) => {
        if (!cancelled) {
          setAnalytics(anRes.data);
          if (compRes.data.company) setCompany(compRes.data.company);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Failed to load recruiter workspace."));
      })
      .finally(() => {
        if (!cancelled) setLoadingAnalytics(false);
      });
    return () => {
      cancelled = true;
    };
  }, [analyticsKey]);

  useEffect(() => {
    let cancelled = false;
    api
      .get("/recruiter/jobs", { params: { page: jobsPage, limit: 8 } })
      .then((res) => {
        if (!cancelled) {
          setJobs(res.data.jobs || []);
          setJobsPagination(res.data.pagination || { page: 1, totalPages: 1, total: 0 });
        }
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Unable to load your job postings."));
      })
      .finally(() => {
        if (!cancelled) setLoadingJobs(false);
      });
    return () => {
      cancelled = true;
    };
  }, [jobsPage, jobsKey]);

  useEffect(() => {
    if (tab !== "applicants" || !selectedJob?.id) return;
    let cancelled = false;
    api
      .get(`/recruiter/jobs/${selectedJob.id}/applicants`, {
        params: {
          page: applicantsPage,
          limit: 8,
          ...(applicantStatusFilter ? { status: applicantStatusFilter } : {}),
        },
      })
      .then((res) => {
        if (!cancelled) {
          setApplicants(res.data.applicants || []);
          setApplicantsPagination(
            res.data.pagination || { page: 1, totalPages: 1, total: 0 }
          );
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, "Failed to load applicants."));
      })
      .finally(() => {
        if (!cancelled) setLoadingApplicants(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, selectedJob, applicantsPage, applicantStatusFilter, applicantsKey]);

  const handleSaveCompany = async (e) => {
    e.preventDefault();
    setSavingCompany(true);
    setError("");
    try {
      const res = await api.put("/recruiter/company", {
        name: company.name,
        website: company.website,
        industry: company.industry,
        size: company.size,
        location: company.location,
        description: company.description,
      });
      setCompany(res.data.company);
      flash("Company profile saved.");
    } catch (err) {
      setError(getErrorMessage(err, "Failed to update company profile."));
    } finally {
      setSavingCompany(false);
    }
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError("Logo image must be 2 MB or less.");
      return;
    }
    const formData = new FormData();
    formData.append("logo", file);
    setUploadingLogo(true);
    setError("");
    try {
      const res = await api.post("/recruiter/company/logo", formData);
      setCompany(res.data.company);
      flash("Company logo updated.");
    } catch (err) {
      setError(getErrorMessage(err, "Failed to upload logo."));
    } finally {
      setUploadingLogo(false);
      e.target.value = "";
    }
  };

  const handleJobSubmit = async (e) => {
    e.preventDefault();
    setSavingJob(true);
    setError("");
    try {
      const payload = {
        title: jobForm.title.trim(),
        location: jobForm.location.trim(),
        workMode: jobForm.workMode,
        employmentType: jobForm.employmentType,
        experienceLevel: jobForm.experienceLevel,
        experienceMin: Number(jobForm.experienceMin) || 0,
        experienceMax: Number(jobForm.experienceMax) || 0,
        salaryMin: jobForm.salaryMin ? Number(jobForm.salaryMin) : null,
        salaryMax: jobForm.salaryMax ? Number(jobForm.salaryMax) : null,
        currency: jobForm.currency || "INR",
        skillsRequired: jobForm.skillsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        requirements: jobForm.requirementsText
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        description: jobForm.description.trim(),
      };

      if (editingJobId) {
        await api.put(`/recruiter/jobs/${editingJobId}`, payload);
        flash("Job posting updated.");
      } else {
        await api.post("/recruiter/jobs", payload);
        flash("Job posted successfully.");
      }
      setEditingJobId(null);
      setJobForm(INITIAL_JOB_FORM);
      setTab("jobs");
      fetchJobs();
      fetchAnalyticsAndCompany();
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save job posting."));
    } finally {
      setSavingJob(false);
    }
  };

  const handleEditJob = (job) => {
    setEditingJobId(job.id);
    setJobForm({
      title: job.title,
      location: job.location,
      workMode: job.workMode,
      employmentType: job.employmentType,
      experienceLevel: job.experienceLevel,
      experienceMin: job.experienceMin ?? 0,
      experienceMax: job.experienceMax ?? 5,
      salaryMin: job.salaryMin ?? "",
      salaryMax: job.salaryMax ?? "",
      currency: job.currency || "INR",
      skillsText: (job.skillsRequired || []).join(", "),
      requirementsText: (job.requirements || []).join("\n"),
      description: job.description,
    });
    setTab("post-job");
  };

  const handleToggleJobStatus = async (job) => {
    const nextStatus = job.status === "active" ? "closed" : "active";
    try {
      await api.put(`/recruiter/jobs/${job.id}`, { status: nextStatus });
      fetchJobs();
      flash(`Job marked as ${nextStatus}.`);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to update job status."));
    }
  };

  const handleDeleteJob = async (jobId) => {
    if (!window.confirm("Delete this job posting? Existing applications remain archived.")) {
      return;
    }
    try {
      await api.delete(`/recruiter/jobs/${jobId}`);
      fetchJobs();
      fetchAnalyticsAndCompany();
      flash("Job deleted.");
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete job."));
    }
  };

  const handleUpdateApplicantStatus = async (applicationId, status) => {
    try {
      await api.patch(`/recruiter/applications/${applicationId}/status`, {
        status,
      });
      fetchApplicants(selectedJob.id);
      fetchAnalyticsAndCompany();
      flash(`Candidate updated to ${status.replace(/_/g, " ")}.`);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to update candidate status."));
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">
            Recruiter Hub
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage your company profile, publish jobs, and review candidates.
          </p>
        </div>

        <StatusBadge status={user?.verificationStatus || "pending"} />
      </div>

      {!isVerified && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <FiAlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-bold">
              Recruiter Verification: {user?.verificationStatus === "rejected" ? "Rejected" : "Pending Admin Approval"}
            </p>
            <p className="mt-0.5 text-xs">
              Complete your Company Profile below. Once an Admin approves your account, you can publish live job postings.
              {user?.verificationNote ? ` Note: ${user.verificationNote}` : ""}
            </p>
          </div>
        </div>
      )}

      {message && (
        <div className="mb-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
          <FiCheckCircle className="h-4 w-4" />
          {message}
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-xl bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { id: "overview", label: "Overview & Analytics", icon: FiBarChart2 },
          { id: "company", label: "Company Profile", icon: FiBriefcase },
          { id: "jobs", label: "My Job Postings", icon: FiBriefcase },
          { id: "post-job", label: editingJobId ? "Edit Job" : "Post New Job", icon: FiPlus },
          ...(selectedJob
            ? [{ id: "applicants", label: `Applicants (${selectedJob.title})`, icon: FiUsers }]
            : []),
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

      {/* Overview Tab */}
      {tab === "overview" && (
        loadingAnalytics ? (
          <LoadingSpinner label="Loading analytics..." />
        ) : !analytics ? (
          <ErrorState message="Could not load analytics." onRetry={fetchAnalyticsAndCompany} />
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
              {[
                { label: "Total Jobs", value: analytics.summary.totalJobs },
                { label: "Active Jobs", value: analytics.summary.activeJobs },
                { label: "Total Views", value: analytics.summary.totalViews },
                { label: "Applications", value: analytics.summary.totalApplications },
                { label: "Shortlisted", value: analytics.summary.shortlistedCount },
                { label: "Hired", value: analytics.summary.hiredCount },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {stat.label}
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-slate-900 dark:text-white">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="text-base font-bold">Application Pipeline</h2>
                <div className="mt-4 space-y-3">
                  {Object.entries(analytics.statusBreakdown || {}).map(([key, count]) => {
                    const total = Math.max(1, analytics.summary.totalApplications);
                    const pct = Math.round((count / total) * 100);
                    return (
                      <div key={key}>
                        <div className="mb-1 flex justify-between text-xs font-medium capitalize">
                          <span>{key.replace(/_/g, " ")}</span>
                          <span>{count}</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-indigo-600"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <h2 className="text-base font-bold">Top Performing Postings</h2>
                {analytics.topJobs?.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-500">No job postings yet.</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {analytics.topJobs.map((j) => (
                      <div
                        key={j._id}
                        className="flex items-center justify-between rounded-xl border border-slate-100 p-3 dark:border-slate-800"
                      >
                        <div>
                          <p className="text-sm font-semibold">{j.title}</p>
                          <p className="text-xs text-slate-500">
                            {j.viewsCount} views · {j.applicantsCount} applicants
                          </p>
                        </div>
                        <StatusBadge status={j.status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      )}

      {/* Company Profile Tab */}
      {tab === "company" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5 dark:border-slate-800">
            <div className="flex items-center gap-4">
              <CompanyLogo name={company.name || "Company"} logoUrl={company.logoUrl} size="lg" />
              <div>
                <h2 className="text-lg font-bold">{company.name || "Company Profile"}</h2>
                <p className="text-xs text-slate-500">Upload a PNG, JPG, or WEBP logo (max 2 MB)</p>
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
              <FiUploadCloud className="h-4 w-4" />
              {uploadingLogo ? "Uploading..." : "Upload Logo"}
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.webp"
                onChange={handleLogoUpload}
                className="hidden"
              />
            </label>
          </div>

          <form onSubmit={handleSaveCompany} className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Company Name</label>
              <input
                type="text"
                required
                value={company.name || ""}
                onChange={(e) => setCompany({ ...company, name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Website</label>
              <input
                type="url"
                placeholder="https://company.com"
                value={company.website || ""}
                onChange={(e) => setCompany({ ...company, website: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Industry</label>
              <input
                type="text"
                placeholder="Software, FinTech, Healthcare..."
                value={company.industry || ""}
                onChange={(e) => setCompany({ ...company, industry: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">Company Size</label>
              <select
                value={company.size || ""}
                onChange={(e) => setCompany({ ...company, size: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="">Select size</option>
                <option value="1-10">1-10</option>
                <option value="11-50">11-50</option>
                <option value="51-200">51-200</option>
                <option value="201-500">201-500</option>
                <option value="501-1000">501-1000</option>
                <option value="1000+">1000+</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">Headquarters / Location</label>
              <input
                type="text"
                value={company.location || ""}
                onChange={(e) => setCompany({ ...company, location: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">Company Description</label>
              <textarea
                rows={4}
                value={company.description || ""}
                onChange={(e) => setCompany({ ...company, description: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={savingCompany}
                className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {savingCompany ? "Saving..." : "Save Company Profile"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Jobs List Tab */}
      {tab === "jobs" && (
        loadingJobs ? (
          <LoadingSpinner label="Loading your job postings..." />
        ) : jobs.length === 0 ? (
          <EmptyState
            title="No job postings yet"
            description="Create your first job posting to start receiving applications."
            action={
              isVerified && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingJobId(null);
                    setJobForm(INITIAL_JOB_FORM);
                    setTab("post-job");
                  }}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
                >
                  Post a Job
                </button>
              )
            }
          />
        ) : (
          <div className="space-y-4">
            {jobs.map((job) => (
              <div
                key={job.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <h3 className="text-lg font-bold">{job.title}</h3>
                    <StatusBadge status={job.status} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {job.location} · {job.employmentType} · {job.workMode} · {job.salaryLabel}
                  </p>
                  <p className="mt-1 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                    {job.applicantsCount} applicants · {job.viewsCount} views
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedJob(job);
                      setApplicantsPage(1);
                      setTab("applicants");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <FiUsers className="h-3.5 w-3.5" />
                    Applicants ({job.applicantsCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEditJob(job)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    <FiEdit2 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleJobStatus(job)}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    {job.status === "active" ? "Close" : "Reopen"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteJob(job.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400"
                  >
                    <FiTrash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}

            <Pagination
              page={jobsPagination.page}
              totalPages={jobsPagination.totalPages}
              total={jobsPagination.total}
              onPageChange={setJobsPage}
            />
          </div>
        )
      )}

      {/* Create / Edit Job Tab */}
      {tab === "post-job" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold">
            {editingJobId ? "Edit Job Posting" : "Publish a New Job"}
          </h2>

          {!isVerified && !editingJobId ? (
            <p className="mt-3 text-sm text-amber-700 dark:text-amber-300">
              Your account must be approved by an Admin before you can publish new jobs.
            </p>
          ) : (
            <form onSubmit={handleJobSubmit} className="mt-5 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold">Job Title</label>
                <input
                  type="text"
                  required
                  value={jobForm.title}
                  onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
                  placeholder="Senior MERN Stack Developer"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">Location</label>
                <input
                  type="text"
                  required
                  value={jobForm.location}
                  onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })}
                  placeholder="Bengaluru, India"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">Work Mode</label>
                <select
                  value={jobForm.workMode}
                  onChange={(e) => setJobForm({ ...jobForm, workMode: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="onsite">On-site</option>
                  <option value="remote">Remote</option>
                  <option value="hybrid">Hybrid</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">Employment Type</label>
                <select
                  value={jobForm.employmentType}
                  onChange={(e) => setJobForm({ ...jobForm, employmentType: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="full-time">Full-time</option>
                  <option value="part-time">Part-time</option>
                  <option value="contract">Contract</option>
                  <option value="internship">Internship</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">Experience Level</label>
                <select
                  value={jobForm.experienceLevel}
                  onChange={(e) => setJobForm({ ...jobForm, experienceLevel: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="entry">Entry</option>
                  <option value="mid">Mid-level</option>
                  <option value="senior">Senior</option>
                  <option value="lead">Lead</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Min Exp (yrs)</label>
                  <input
                    type="number"
                    min="0"
                    value={jobForm.experienceMin}
                    onChange={(e) => setJobForm({ ...jobForm, experienceMin: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Max Exp (yrs)</label>
                  <input
                    type="number"
                    min="0"
                    value={jobForm.experienceMax}
                    onChange={(e) => setJobForm({ ...jobForm, experienceMax: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">Minimum Annual Salary</label>
                <input
                  type="number"
                  min="0"
                  placeholder="600000"
                  value={jobForm.salaryMin}
                  onChange={(e) => setJobForm({ ...jobForm, salaryMin: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">Maximum Annual Salary</label>
                <input
                  type="number"
                  min="0"
                  placeholder="1200000"
                  value={jobForm.salaryMax}
                  onChange={(e) => setJobForm({ ...jobForm, salaryMax: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">
                  Required Skills (comma-separated)
                </label>
                <input
                  type="text"
                  value={jobForm.skillsText}
                  onChange={(e) => setJobForm({ ...jobForm, skillsText: e.target.value })}
                  placeholder="React, Node.js, MongoDB, TypeScript"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">
                  Requirements (one per line)
                </label>
                <textarea
                  rows={3}
                  value={jobForm.requirementsText}
                  onChange={(e) => setJobForm({ ...jobForm, requirementsText: e.target.value })}
                  placeholder="3+ years building React applications&#10;Experience with REST APIs and MongoDB"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold">Job Description</label>
                <textarea
                  rows={5}
                  required
                  minLength={20}
                  value={jobForm.description}
                  onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })}
                  placeholder="Describe the role, responsibilities, and team..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <div className="sm:col-span-2 flex justify-end gap-2">
                {editingJobId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingJobId(null);
                      setJobForm(INITIAL_JOB_FORM);
                      setTab("jobs");
                    }}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold dark:border-slate-700"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={savingJob}
                  className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {savingJob ? "Saving..." : editingJobId ? "Update Job" : "Publish Job"}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Applicants Tab */}
      {tab === "applicants" && selectedJob && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">Applicants for {selectedJob.title}</h2>
              <p className="text-xs text-slate-500">
                Sorted by newest applications. Download resumes securely or update candidate statuses.
              </p>
            </div>

            <select
              value={applicantStatusFilter}
              onChange={(e) => {
                setApplicantStatusFilter(e.target.value);
                setApplicantsPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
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

          {loadingApplicants ? (
            <LoadingSpinner label="Loading applicants..." />
          ) : applicants.length === 0 ? (
            <EmptyState
              icon={FiUsers}
              title="No applicants found"
              description="Candidates who apply to this role will appear here."
            />
          ) : (
            <>
              <div className="space-y-4">
                {applicants.map((app) => (
                  <div
                    key={app._id}
                    className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <h3 className="text-base font-bold">{app.applicant?.name}</h3>
                          <StatusBadge status={app.status} />
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {app.applicant?.email}
                          {app.applicant?.headline ? ` · ${app.applicant.headline}` : ""}
                          {app.applicant?.location ? ` · ${app.applicant.location}` : ""}
                        </p>
                        {app.coverNote && (
                          <p className="mt-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
                            {app.coverNote}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            downloadProtectedFile(
                              `/applications/${app._id}/resume`,
                              app.resumeSnapshot?.originalName || "candidate-resume.pdf"
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                        >
                          <FiDownload className="h-3.5 w-3.5" />
                          Resume
                        </button>

                        <select
                          value={app.status}
                          onChange={(e) =>
                            handleUpdateApplicantStatus(app._id, e.target.value)
                          }
                          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-950"
                        >
                          <option value="applied">Applied</option>
                          <option value="under_review">Under Review</option>
                          <option value="shortlisted">Shortlist</option>
                          <option value="interview">Interview</option>
                          <option value="hired">Hire</option>
                          <option value="rejected">Reject</option>
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <Pagination
                page={applicantsPagination.page}
                totalPages={applicantsPagination.totalPages}
                total={applicantsPagination.total}
                onPageChange={setApplicantsPage}
              />
            </>
          )}
        </section>
      )}
    </div>
  );
}
