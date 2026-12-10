import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  FiArrowLeft,
  FiBriefcase,
  FiCheckCircle,
  FiGlobe,
  FiMapPin,
  FiUsers,
} from "react-icons/fi";
import api, { getErrorMessage } from "../services/api";
import JobCard from "../components/JobCard";
import {
  CompanyLogo,
  EmptyState,
  ErrorState,
  LoadingSpinner,
  Pagination,
} from "../components/UIStates";

export default function CompanyDetails() {
  const { id } = useParams();
  const [company, setCompany] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const retry = () => {
    setLoading(true);
    setError("");
    setReloadKey((k) => k + 1);
  };

  useEffect(() => {
    let cancelled = false;
    api
      .get(`/companies/${id}`, { params: { page, limit: 8 } })
      .then((res) => {
        if (!cancelled) {
          setCompany(res.data.company);
          setJobs(res.data.jobs || []);
          setPagination(res.data.pagination || { page: 1, totalPages: 1, total: 0 });
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(getErrorMessage(err, "Unable to load company profile."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, page, reloadKey]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <LoadingSpinner label="Loading company profile..." />
      </div>
    );
  }

  if (error || !company) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <ErrorState
          title="Company unavailable"
          message={error || "Company not found."}
          onRetry={retry}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/jobs"
        className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
      >
        <FiArrowLeft className="h-4 w-4" />
        Back to Jobs
      </Link>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <CompanyLogo name={company.name} logoUrl={company.logoUrl} size="lg" />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                  {company.name}
                </h1>
                {company.verified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    <FiCheckCircle className="h-3.5 w-3.5" />
                    Verified
                  </span>
                )}
              </div>

              <div className="mt-2 flex flex-wrap gap-3 text-xs font-medium text-slate-600 dark:text-slate-300">
                {company.industry && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
                    <FiBriefcase className="h-3.5 w-3.5 text-slate-400" />
                    {company.industry}
                  </span>
                )}
                {company.location && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
                    <FiMapPin className="h-3.5 w-3.5 text-slate-400" />
                    {company.location}
                  </span>
                )}
                {company.size && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
                    <FiUsers className="h-3.5 w-3.5 text-slate-400" />
                    {company.size} employees
                  </span>
                )}
                {company.website && (
                  <a
                    href={company.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700 hover:underline dark:bg-indigo-950/60 dark:text-indigo-300"
                  >
                    <FiGlobe className="h-3.5 w-3.5" />
                    Website
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>

        {company.description && (
          <p className="mt-5 border-t border-slate-100 pt-5 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
            {company.description}
          </p>
        )}
      </section>

      <section className="mt-8">
        <h2 className="mb-4 text-xl font-bold text-slate-900 dark:text-white">
          Open Positions ({pagination.total})
        </h2>

        {jobs.length === 0 ? (
          <EmptyState
            title="No active job postings"
            description="This company does not currently have open internal roles."
          />
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              {jobs.map((job) => (
                <JobCard key={job.id} job={job} />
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
      </section>
    </div>
  );
}
