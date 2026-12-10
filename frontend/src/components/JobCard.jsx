import { Link } from "react-router-dom";
import {
  FiBookmark,
  FiBriefcase,
  FiCheckCircle,
  FiClock,
  FiDollarSign,
  FiExternalLink,
  FiFlag,
  FiMapPin,
} from "react-icons/fi";
import { CompanyLogo, StatusBadge } from "./UIStates";

export default function JobCard({
  job,
  onToggleSave,
  onReport,
  savingId,
}) {
  const isInternal = job.source === "internal";
  const companyName = job.company?.name || "Employer";

  const detailState = { job };
  const detailPath = isInternal
    ? `/jobs/${job.id}`
    : `/jobs/external/${job.externalId || job.id}`;

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700">
      <div>
        {/* Top Row: Logo + Title + Source Badge */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3.5">
            <CompanyLogo name={companyName} logoUrl={job.company?.logoUrl} />
            <div className="min-w-0">
              <Link
                to={detailPath}
                state={detailState}
                className="line-clamp-1 text-lg font-bold text-slate-900 transition group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400"
              >
                {job.title}
              </Link>
              <div className="mt-0.5 flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400">
                {isInternal && job.company?.id ? (
                  <Link
                    to={`/companies/${job.company.id}`}
                    className="truncate font-medium hover:text-indigo-600 hover:underline dark:hover:text-indigo-400"
                  >
                    {companyName}
                  </Link>
                ) : (
                  <span className="truncate font-medium">{companyName}</span>
                )}
                {job.company?.verified && (
                  <FiCheckCircle
                    title="Verified Company"
                    className="h-3.5 w-3.5 shrink-0 text-emerald-500"
                  />
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${
                isInternal
                  ? "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800"
                  : "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800"
              }`}
            >
              {isInternal ? "Internal · Direct Apply" : "External · Adzuna"}
            </span>
          </div>
        </div>

        {/* Metadata Chips */}
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 dark:bg-slate-800">
            <FiMapPin className="h-3.5 w-3.5 text-slate-400" />
            {job.location || "India"}
          </span>

          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 capitalize dark:bg-slate-800">
            <FiBriefcase className="h-3.5 w-3.5 text-slate-400" />
            {job.employmentType || "full-time"}
            {job.workMode ? ` · ${job.workMode}` : ""}
          </span>

          {(job.experienceLabel || job.experienceLevel) && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 capitalize dark:bg-slate-800">
              <FiClock className="h-3.5 w-3.5 text-slate-400" />
              {job.experienceLabel || `${job.experienceLevel} level`}
            </span>
          )}

          <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
            <FiDollarSign className="h-3.5 w-3.5" />
            {job.salaryLabel || "Salary not disclosed"}
          </span>
        </div>

        {/* Description Snippet */}
        {job.description && (
          <p className="mt-3.5 line-clamp-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {job.description}
          </p>
        )}

        {/* Skills */}
        {job.skillsRequired?.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {job.skillsRequired.slice(0, 4).map((skill) => (
              <span
                key={skill}
                className="rounded-md border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                {skill}
              </span>
            ))}
            {job.skillsRequired.length > 4 && (
              <span className="text-[11px] font-medium text-slate-400">
                +{job.skillsRequired.length - 4} more
              </span>
            )}
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
        <div className="flex items-center gap-2">
          {job.applicationStatus && <StatusBadge status={job.applicationStatus} />}
          {onToggleSave && (
            <button
              type="button"
              disabled={savingId === job.id}
              onClick={() => onToggleSave(job)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                job.isSaved
                  ? "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              <FiBookmark className="h-3.5 w-3.5" />
              {job.isSaved ? "Saved" : "Save"}
            </button>
          )}
          {onReport && (
            <button
              type="button"
              onClick={() => onReport(job)}
              title="Report suspicious listing"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-500 transition hover:border-rose-200 hover:text-rose-600 dark:border-slate-700 dark:text-slate-400 dark:hover:border-rose-900 dark:hover:text-rose-400"
            >
              <FiFlag className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Link
            to={detailPath}
            state={detailState}
            className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            View Details
          </Link>

          {!isInternal && job.applyUrl ? (
            <a
              href={job.applyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-amber-700"
            >
              Apply on Adzuna
              <FiExternalLink className="h-3.5 w-3.5" />
            </a>
          ) : (
            <Link
              to={detailPath}
              state={detailState}
              className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
            >
              {job.applicationStatus ? "Applied" : "Apply Now"}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
