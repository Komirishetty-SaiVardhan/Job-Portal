import { FiMapPin, FiSearch } from "react-icons/fi";

export default function SearchBar({
  keyword,
  location,
  onKeywordChange,
  onLocationChange,
  onSubmit,
  placeholder = "Job title, skill, or company...",
}) {
  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit?.();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-1 items-center gap-2.5 px-3 py-2">
        <FiSearch className="h-5 w-5 shrink-0 text-slate-400" />
        <input
          type="text"
          value={keyword}
          onChange={(e) => onKeywordChange(e.target.value)}
          placeholder={placeholder}
          aria-label="Search jobs by keyword"
          className="w-full bg-transparent text-sm text-slate-900 placeholder-slate-400 focus:outline-none dark:text-slate-100"
        />
      </div>

      <div className="hidden h-7 w-px bg-slate-200 sm:block dark:bg-slate-800" />

      <div className="flex flex-1 items-center gap-2.5 border-t border-slate-100 px-3 py-2 sm:border-t-0 dark:border-slate-800">
        <FiMapPin className="h-5 w-5 shrink-0 text-slate-400" />
        <input
          type="text"
          value={location}
          onChange={(e) => onLocationChange(e.target.value)}
          placeholder="City, state, or remote"
          aria-label="Filter jobs by location"
          className="w-full bg-transparent text-sm text-slate-900 placeholder-slate-400 focus:outline-none dark:text-slate-100"
        />
      </div>

      <button
        type="submit"
        className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
      >
        Search Jobs
      </button>
    </form>
  );
}
