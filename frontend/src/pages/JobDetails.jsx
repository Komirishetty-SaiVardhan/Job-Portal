import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  FiArrowLeft,
  FiBookmark,
  FiBriefcase,
  FiCheckCircle,
  FiClock,
  FiDollarSign,
  FiExternalLink,
  FiFlag,
  FiMapPin,
} from "react-icons/fi";
import api, { getErrorMessage } from "../services/api";
import { useAuth } from "../context/useAuth";
import ReportModal from "../components/ReportModal";
import {
  CompanyLogo,
  ErrorState,
  LoadingSpinner,
  StatusBadge,
} from "../components/UIStates";

export default function JobDetails() {
  const { id, externalId } = useParams();
  const locationState = useLocation().state;
  const navigate = useNavigate();
  const { user } = useAuth();

  const isExternalRoute = Boolean(externalId);
  const [job, setJob] = useState(locationState?.job || null);
  const [loading, setLoading] = useState(!isExternalRoute);
  const [error, setError] = useState("");
  const [coverNote, setCoverNote] = useState("");
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState("");
  const [applySuccess, setApplySuccess] = useState("");
  const [saving, setSaving] = useState(false);
  const [showReport, setShowReport] = useState(false);

  useEffect(() => {
    if (isExternalRoute || !id) return;

    let cancelled = false;
    api
      .get(`/jobs/${id}`)
      .then((res) => {
        if (!cancelled) {
          setJob(res.data.job);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, "Unable to load job details."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, isExternalRoute]);

  const handleToggleSave = async () => {
    if (!user) {
      navigate("/login");
      return;
    }
    setSaving(true);
    try {
      const payload =
        job.source === "internal"
          ? { source: "internal", jobId: job.id }
          : {
              source: "external",
              externalJobId: job.externalId || job.id,
              snapshot: {
                title: job.title,
                companyName: job.company?.name || "External Employer",
                location: job.location,
                salaryLabel: job.salaryLabel,
                employmentType: job.employmentType,
                experienceLabel: job.experienceLabel,
                workMode: job.workMode,
                redirectUrl: job.applyUrl,
                descriptionSnippet: job.description?.slice(0, 220),
              },
            };
      const res = await api.post("/saved-jobs", payload);
      setJob((prev) => ({ ...prev, isSaved: res.data.saved }));
    } catch (err) {
      setApplyError(getErrorMessage(err, "Failed to update bookmark"));
    } finally {
      setSaving(false);
    }
  };

  const handleApply = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate("/login");
      return;
    }
    setApplying(true);
    setApplyError("");
    setApplySuccess("");
    try {
      await api.post("/applications", {
        jobId: job.id,
        coverNote,
      });
      setApplySuccess("Application submitted! You can track its status in My Applications.");
      setJob((prev) => ({
        ...prev,
        applicationStatus: "applied",
        applicantsCount: (prev.applicantsCount || 0) + 1,
      }));
      setCoverNote("");
    } catch (err) {
      setApplyError(getErrorMessage(err, "Could not submit application."));
    } finally {
      setApplying(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <LoadingSpinner label="Loading job details..." />
      </div>
    );
  }

  if (error || !job) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <ErrorState
          title="Job details unavailable"
          message={error || "This external listing preview expired. Please select a job from the Jobs page."}
        />
        <div className="mt-4">
          <Link to="/jobs" className="text-sm font-semibold text-indigo-600 hover:underline">
            ← Back to Jobs
          </Link>
        </div>
      </div>
    );
  }

  const isInternal = job.source === "internal";

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/jobs"
        className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
      >
        <FiArrowLeft className="h-4 w-4" />
        Back to Jobs
      </Link>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Job Details */}
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <CompanyLogo
                  name={job.company?.name || "Employer"}
                  logoUrl={job.company?.logoUrl}
                  size="lg"
                />
                <div>
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                      isInternal
                        ? "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800"
                        : "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800"
                    }`}
                  >
                    {isInternal ? "Internal · Direct Apply" : "External · Adzuna"}
                  </span>

                  <h1 className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
                    {job.title}
                  </h1>
                  <div className="mt-1 flex items-center gap-1.5 text-sm font-medium text-slate-600 dark:text-slate-300">
                    {isInternal && job.company?.id ? (
                      <Link
                        to={`/companies/${job.company.id}`}
                        className="hover:text-indigo-600 hover:underline dark:hover:text-indigo-400"
                      >
                        {job.company?.name || "Employer"}
                      </Link>
                    ) : (
                      <span>{job.company?.name || "Employer"}</span>
                    )}
                    {job.company?.verified && (
                      <FiCheckCircle className="h-4 w-4 text-emerald-500" />
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleToggleSave}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    job.isSaved
                      ? "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                      : "border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  }`}
                >
                  <FiBookmark className="h-4 w-4" />
                  {job.isSaved ? "Saved" : "Save"}
                </button>

                {user && (
                  <button
                    type="button"
                    onClick={() => setShowReport(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:border-rose-200 hover:text-rose-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    <FiFlag className="h-4 w-4" />
                    Report
                  </button>
                )}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 dark:bg-slate-800">
                <FiMapPin className="h-4 w-4 text-slate-400" />
                {job.location}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 capitalize dark:bg-slate-800">
                <FiBriefcase className="h-4 w-4 text-slate-400" />
                {job.employmentType} {job.workMode ? `· ${job.workMode}` : ""}
              </span>
              {(job.experienceLabel || job.experienceLevel) && (
                <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 capitalize dark:bg-slate-800">
                  <FiClock className="h-4 w-4 text-slate-400" />
                  {job.experienceLabel || `${job.experienceLevel} level`}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-1.5 font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                <FiDollarSign className="h-4 w-4" />
                {job.salaryLabel || "Salary not disclosed"}
              </span>
            </div>

            <div className="mt-6 border-t border-slate-100 pt-6 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Role Description
              </h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {job.description}
              </p>
            </div>

            {job.requirements?.length > 0 && (
              <div className="mt-6 border-t border-slate-100 pt-6 dark:border-slate-800">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Requirements
                </h2>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-slate-600 dark:text-slate-300">
                  {job.requirements.map((req, idx) => (
                    <li key={idx}>{req}</li>
                  ))}
                </ul>
              </div>
            )}

            {job.skillsRequired?.length > 0 && (
              <div className="mt-6 border-t border-slate-100 pt-6 dark:border-slate-800">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Required Skills
                </h2>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {job.skillsRequired.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Right Action Column */}
        <div className="space-y-6">
          {/* Apply Box */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            {!isInternal ? (
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Apply via Adzuna
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                  This listing is hosted externally by Adzuna. Clicking below opens the employer&apos;s application page in a new tab.
                </p>
                {job.applyUrl ? (
                  <a
                    href={job.applyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-700"
                  >
                    Continue to External Application
                    <FiExternalLink className="h-4 w-4" />
                  </a>
                ) : (
                  <p className="mt-3 text-xs text-rose-600">
                    External link unavailable for this listing.
                  </p>
                )}
              </div>
            ) : !user ? (
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Ready to Apply?
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                  Sign in as a Job Seeker to apply directly with your resume and track your status.
                </p>
                <Link
                  to="/login"
                  className="mt-4 block w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Sign In to Apply
                </Link>
              </div>
            ) : user.role !== "jobseeker" ? (
              <div className="text-sm text-slate-600 dark:text-slate-400">
                Only Job Seeker accounts can submit job applications.
              </div>
            ) : job.applicationStatus ? (
              <div className="space-y-3">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Application Submitted
                </h2>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-slate-600 dark:text-slate-300">Status:</span>
                  <StatusBadge status={job.applicationStatus} />
                </div>
                <Link
                  to="/applications"
                  className="block w-full rounded-xl border border-slate-200 px-4 py-2 text-center text-sm font-semibold text-indigo-600 hover:bg-slate-50 dark:border-slate-700 dark:text-indigo-400 dark:hover:bg-slate-800"
                >
                  Track in My Applications
                </Link>
              </div>
            ) : (
              <form onSubmit={handleApply} className="space-y-4">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Direct Apply
                </h2>

                {!user.resume ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
                    You need a resume on file before applying.{" "}
                    <Link to="/profile" className="font-bold underline">
                      Upload resume in Profile
                    </Link>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Applying with resume:{" "}
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {user.resume.originalName}
                    </span>
                  </p>
                )}

                {applyError && (
                  <div className="rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                    {applyError}
                  </div>
                )}

                {applySuccess && (
                  <div className="rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    {applySuccess}
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Cover Note (Optional)
                  </label>
                  <textarea
                    rows={4}
                    value={coverNote}
                    onChange={(e) => setCoverNote(e.target.value)}
                    placeholder="Briefly highlight why you are a great fit..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>

                <button
                  type="submit"
                  disabled={applying || !user.resume}
                  className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {applying ? "Submitting..." : "Submit Application"}
                </button>
              </form>
            )}
          </section>
        </div>
      </div>

      <ReportModal
        job={showReport ? job : null}
        onClose={() => setShowReport(false)}
      />
    </div>
  );
}
