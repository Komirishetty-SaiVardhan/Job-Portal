import { Link } from "react-router-dom";
import { FiBriefcase } from "react-icons/fi";

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:px-6 lg:px-8 dark:text-slate-400">
        <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200">
          <FiBriefcase className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <span>TalentBridge Job Portal</span>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <Link to="/jobs" className="hover:text-indigo-600 dark:hover:text-indigo-400">
            Browse Jobs
          </Link>
          <Link to="/signup" className="hover:text-indigo-600 dark:hover:text-indigo-400">
            For Recruiters
          </Link>
          <Link to="/login" className="hover:text-indigo-600 dark:hover:text-indigo-400">
            Sign In
          </Link>
        </div>

        <p className="text-xs">© {new Date().getFullYear()} TalentBridge. Powered by Internal & Adzuna Jobs.</p>
      </div>
    </footer>
  );
}
