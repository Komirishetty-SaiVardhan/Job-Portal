import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FiAlertTriangle, FiFilter, FiSliders, FiX } from "react-icons/fi";
import api, { getErrorMessage } from "../services/api";
import { useAuth } from "../context/useAuth";
import SearchBar from "../components/SearchBar";
import JobCard from "../components/JobCard";
import ReportModal from "../components/ReportModal";
import {
  EmptyState,
  ErrorState,
  JobCardSkeleton,
  Pagination,
} from "../components/UIStates";

function FilterControls({
  workMode,
  employmentType,
  experienceLevel,
  salaryMin,
  onWorkModeChange,
  onEmploymentTypeChange,
  onExperienceLevelChange,
  onSalaryMinChange,
  onClear,
}) {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
          <FiSliders className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          Filters
        </h2>
        <button
          type="button"
          onClick={onClear}
          className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
        >
          Reset all
        </button>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
          Work Mode
        </label>
        <select
          value={workMode}
          onChange={(e) => onWorkModeChange(e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="">All Work Modes</option>
          <option value="remote">Remote</option>
          <option value="hybrid">Hybrid</option>
          <option value="onsite">On-site</option>
        </select>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
          Employment Type
        </label>
        <select
          value={employmentType}
          onChange={(e) => onEmploymentTypeChange(e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="">All Types</option>
          <option value="full-time">Full-time</option>
          <option value="part-time">Part-time</option>
          <option value="contract">Contract</option>
          <option value="internship">Internship</option>
        </select>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
          Experience Level
        </label>
        <select
          value={experienceLevel}
          onChange={(e) => onExperienceLevelChange(e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="">All Levels</option>
          <option value="entry">Entry / Junior</option>
          <option value="mid">Mid-level</option>
          <option value="senior">Senior</option>
          <option value="lead">Lead / Principal</option>
        </select>
      </div>

      <div>
        <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
          Minimum Annual Salary (INR)
        </label>
        <input
          type="number"
          min="0"
          step="50000"
          placeholder="e.g. 500000"
          value={salaryMin}
          onChange={(e) => onSalaryMinChange(e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
        />
      </div>
    </div>
  );
}

export default function Jobs() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [keyword, setKeyword] = useState(searchParams.get("q") || "");
  const [location, setLocation] = useState(searchParams.get("location") || "");
  const [salaryMin, setSalaryMin] = useState(searchParams.get("salaryMin") || "");

  const [appliedKeyword, setAppliedKeyword] = useState(searchParams.get("q") || "");
  const [appliedLocation, setAppliedLocation] = useState(
    searchParams.get("location") || ""
  );
  const [appliedSalaryMin, setAppliedSalaryMin] = useState(
    searchParams.get("salaryMin") || ""
  );

  const [source, setSource] = useState(searchParams.get("source") || "all");
  const [workMode, setWorkMode] = useState(searchParams.get("workMode") || "");
  const [employmentType, setEmploymentType] = useState(
    searchParams.get("employmentType") || ""
  );
  const [experienceLevel, setExperienceLevel] = useState(
    searchParams.get("experienceLevel") || ""
  );
  const [page, setPage] = useState(Number(searchParams.get("page")) || 1);

  const [jobs, setJobs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [meta, setMeta] = useState({ internalCount: 0, externalCount: 0, warning: null });
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingId, setSavingId] = useState(null);
  const [reportJob, setReportJob] = useState(null);
  const [toast, setToast] = useState("");
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const fetchJobs = () => {
    setLoading(true);
    setError("");
    setReloadKey((k) => k + 1);
  };

  // Debounce text inputs so typing doesn't burst-call Adzuna on every keystroke
  useEffect(() => {
    if (
      keyword === appliedKeyword &&
      location === appliedLocation &&
      salaryMin === appliedSalaryMin
    ) {
      return;
    }

    const timer = setTimeout(() => {
      setLoading(true);
      setAppliedKeyword(keyword);
      setAppliedLocation(location);
      setAppliedSalaryMin(salaryMin);
      setPage(1);
    }, 550);

    return () => clearTimeout(timer);
  }, [keyword, location, salaryMin, appliedKeyword, appliedLocation, appliedSalaryMin]);

  useEffect(() => {
    let cancelled = false;
    const params = {
      source,
      page,
      limit: 10,
    };
    if (appliedKeyword.trim()) params.q = appliedKeyword.trim();
    if (appliedLocation.trim()) params.location = appliedLocation.trim();
    if (workMode) params.workMode = workMode;
    if (employmentType) params.employmentType = employmentType;
    if (experienceLevel) params.experienceLevel = experienceLevel;
    if (appliedSalaryMin) params.salaryMin = appliedSalaryMin;

    api
      .get("/jobs", { params })
      .then((res) => {
        if (!cancelled) {
          setJobs(res.data.jobs || []);
          setPagination(res.data.pagination || { page: 1, totalPages: 1, total: 0 });
          setMeta(res.data.meta || { internalCount: 0, externalCount: 0, warning: null });
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, "Failed to fetch job listings."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    source,
    page,
    appliedKeyword,
    appliedLocation,
    workMode,
    employmentType,
    experienceLevel,
    appliedSalaryMin,
    reloadKey,
  ]);

  const syncUrlParams = (overrides = {}) => {
    const next = {
      q: keyword,
      location,
      source,
      workMode,
      employmentType,
      experienceLevel,
      salaryMin,
      page: 1,
      ...overrides,
    };
    const params = new URLSearchParams();
    Object.entries(next).forEach(([k, v]) => {
      if (v && !(k === "source" && v === "all") && !(k === "page" && Number(v) === 1)) {
        params.set(k, String(v));
      }
    });
    setSearchParams(params);
  };

  const handleSearchSubmit = () => {
    setLoading(true);
    setError("");
    setAppliedKeyword(keyword);
    setAppliedLocation(location);
    setAppliedSalaryMin(salaryMin);
    setPage(1);
    setReloadKey((k) => k + 1);
    syncUrlParams({ page: 1 });
  };

  const handleClearFilters = () => {
    setLoading(true);
    setError("");
    setKeyword("");
    setLocation("");
    setSalaryMin("");
    setAppliedKeyword("");
    setAppliedLocation("");
    setAppliedSalaryMin("");
    setSource("all");
    setWorkMode("");
    setEmploymentType("");
    setExperienceLevel("");
    setPage(1);
    setReloadKey((k) => k + 1);
    setSearchParams(new URLSearchParams());
  };

  const handleToggleSave = async (job) => {
    if (!user) {
      navigate("/login");
      return;
    }

    setSavingId(job.id);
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
      setJobs((prev) =>
        prev.map((item) =>
          item.id === job.id ? { ...item, isSaved: res.data.saved } : item
        )
      );
      setToast(res.data.message);
      setTimeout(() => setToast(""), 2500);
    } catch (err) {
      setToast(getErrorMessage(err, "Unable to update bookmark"));
      setTimeout(() => setToast(""), 3000);
    } finally {
      setSavingId(null);
    }
  };

  const filterProps = {
    workMode,
    employmentType,
    experienceLevel,
    salaryMin,
    onWorkModeChange: (val) => {
      setLoading(true);
      setWorkMode(val);
      setPage(1);
      setReloadKey((k) => k + 1);
      syncUrlParams({ workMode: val, page: 1 });
    },
    onEmploymentTypeChange: (val) => {
      setLoading(true);
      setEmploymentType(val);
      setPage(1);
      setReloadKey((k) => k + 1);
      syncUrlParams({ employmentType: val, page: 1 });
    },
    onExperienceLevelChange: (val) => {
      setLoading(true);
      setExperienceLevel(val);
      setPage(1);
      setReloadKey((k) => k + 1);
      syncUrlParams({ experienceLevel: val, page: 1 });
    },
    onSalaryMinChange: (val) => {
      setSalaryMin(val);
    },
    onClear: handleClearFilters,
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header & Search */}
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">
          Explore Opportunities
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Browse verified internal direct-apply roles and live external Adzuna listings.
        </p>

        <div className="mt-5">
          <SearchBar
            keyword={keyword}
            location={location}
            onKeywordChange={setKeyword}
            onLocationChange={setLocation}
            onSubmit={handleSearchSubmit}
          />
        </div>
      </div>

      {/* Source Tabs + Mobile Filter Button */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: "all", label: `All Jobs (${(meta.internalCount + meta.externalCount).toLocaleString()})` },
            { id: "internal", label: `Internal · Direct Apply (${meta.internalCount})` },
            { id: "external", label: `External · Adzuna (${meta.externalCount.toLocaleString()})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setLoading(true);
                setSource(tab.id);
                setPage(1);
                setReloadKey((k) => k + 1);
                syncUrlParams({ source: tab.id, page: 1 });
              }}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                source === tab.id
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setMobileFiltersOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 lg:hidden dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <FiFilter className="h-4 w-4" />
          Filters
        </button>
      </div>

      {toast && (
        <div className="mb-4 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-medium text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200">
          {toast}
        </div>
      )}

      {meta.warning && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
          <FiAlertTriangle className="h-4 w-4 shrink-0" />
          <span>{meta.warning}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-4">
        {/* Desktop Filters */}
        <aside className="hidden h-fit rounded-2xl border border-slate-200 bg-white p-5 lg:block dark:border-slate-800 dark:bg-slate-900">
          <FilterControls {...filterProps} />
        </aside>

        {/* Mobile Filters Drawer */}
        {mobileFiltersOpen && (
          <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 lg:hidden">
            <div className="h-full w-80 max-w-full overflow-y-auto bg-white p-6 dark:bg-slate-900">
              <div className="mb-4 flex items-center justify-between">
                <span className="font-bold">Filter Jobs</span>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <FiX className="h-5 w-5" />
                </button>
              </div>
              <FilterControls {...filterProps} />
            </div>
          </div>
        )}

        {/* Job Results */}
        <div className="lg:col-span-3">
          {loading ? (
            <div className="grid gap-4">
              {Array.from({ length: 5 }).map((_, idx) => (
                <JobCardSkeleton key={idx} />
              ))}
            </div>
          ) : error ? (
            <ErrorState message={error} onRetry={fetchJobs} />
          ) : jobs.length === 0 ? (
            <EmptyState
              title="No matching jobs found"
              description="Try broadening your search terms, changing location, or resetting filters."
              action={
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white"
                >
                  Clear All Filters
                </button>
              }
            />
          ) : (
            <>
              <div className="grid gap-4">
                {jobs.map((job) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    savingId={savingId}
                    onToggleSave={handleToggleSave}
                    onReport={user ? (j) => setReportJob(j) : undefined}
                  />
                ))}
              </div>

              <Pagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                total={pagination.total}
                onPageChange={(nextPage) => {
                  setPage(nextPage);
                  syncUrlParams({ page: nextPage });
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              />
            </>
          )}
        </div>
      </div>

      <ReportModal
        job={reportJob}
        onClose={() => setReportJob(null)}
        onSubmitted={() => {
          setToast("Report submitted. Thank you for helping keep the platform safe.");
          setTimeout(() => setToast(""), 3500);
        }}
      />
    </div>
  );
}
