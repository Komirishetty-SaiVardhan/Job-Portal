import { useState } from "react";
import {
  FiCheck,
  FiDownload,
  FiFileText,
  FiLock,
  FiPlus,
  FiTrash2,
  FiUploadCloud,
  FiX,
} from "react-icons/fi";
import api, { downloadProtectedFile, getErrorMessage } from "../services/api";
import { useAuth } from "../context/useAuth";
import { LoadingSpinner, StatusBadge } from "../components/UIStates";

export default function Profile() {
  const { user, setUser, loading } = useAuth();

  if (loading || !user) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <LoadingSpinner label="Loading profile..." />
      </div>
    );
  }

  return <ProfileContent key={user.id} user={user} setUser={setUser} />;
}

function ProfileContent({ user, setUser }) {
  const [name, setName] = useState(user.name || "");
  const [headline, setHeadline] = useState(user.headline || "");
  const [location, setLocation] = useState(user.location || "");
  const [phone, setPhone] = useState(user.phone || "");
  const [experienceYears, setExperienceYears] = useState(user.experienceYears ?? 0);
  const [bio, setBio] = useState(user.bio || "");
  const [skills, setSkills] = useState(user.skills || []);
  const [skillInput, setSkillInput] = useState("");

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState("");
  const [profileError, setProfileError] = useState("");

  const [uploadingResume, setUploadingResume] = useState(false);
  const [resumeMsg, setResumeMsg] = useState("");
  const [resumeError, setResumeError] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [changingPass, setChangingPass] = useState(false);
  const [passMsg, setPassMsg] = useState("");
  const [passError, setPassError] = useState("");

  const addSkill = () => {
    const clean = skillInput.trim();
    if (!clean) return;
    if (!skills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSkills((prev) => [...prev, clean]);
    }
    setSkillInput("");
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg("");
    setProfileError("");
    try {
      const res = await api.put("/profile", {
        name,
        headline,
        location,
        phone,
        experienceYears: Number(experienceYears) || 0,
        bio,
        skills,
      });
      setUser(res.data.user);
      setProfileMsg("Profile updated successfully.");
    } catch (err) {
      setProfileError(getErrorMessage(err, "Failed to update profile."));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleResumeUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setResumeMsg("");
    setResumeError("");

    const lower = file.name.toLowerCase();
    if (!lower.endsWith(".pdf") && !lower.endsWith(".docx")) {
      setResumeError("Only PDF and DOCX files are allowed.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setResumeError("Maximum resume file size is 5 MB.");
      return;
    }

    const formData = new FormData();
    formData.append("resume", file);

    setUploadingResume(true);
    try {
      const res = await api.post("/profile/resume", formData);
      setUser(res.data.user);
      setResumeMsg("Resume uploaded successfully.");
    } catch (err) {
      setResumeError(getErrorMessage(err, "Resume upload failed."));
    } finally {
      setUploadingResume(false);
      e.target.value = "";
    }
  };

  const handleDownloadResume = async () => {
    try {
      await downloadProtectedFile(
        "/profile/resume",
        user.resume?.originalName || "resume.pdf"
      );
    } catch (err) {
      setResumeError(getErrorMessage(err, "Could not download resume."));
    }
  };

  const handleDeleteResume = async () => {
    setResumeError("");
    setResumeMsg("");
    try {
      const res = await api.delete("/profile/resume");
      setUser(res.data.user);
      setResumeMsg("Resume removed.");
    } catch (err) {
      setResumeError(getErrorMessage(err, "Failed to remove resume."));
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPassMsg("");
    setPassError("");
    if (newPassword.length < 8) {
      setPassError("New password must be at least 8 characters.");
      return;
    }
    setChangingPass(true);
    try {
      const res = await api.put("/auth/password", {
        currentPassword,
        newPassword,
      });
      if (res.data.token) {
        localStorage.setItem("token", res.data.token);
      }
      setCurrentPassword("");
      setNewPassword("");
      setPassMsg("Password updated successfully.");
    } catch (err) {
      setPassError(getErrorMessage(err, "Unable to change password."));
    } finally {
      setChangingPass(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white">
            Profile &amp; Settings
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage your personal details, resume, and account security.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <StatusBadge status={user.role} />
          {user.role === "recruiter" && (
            <StatusBadge status={user.verificationStatus} />
          )}
        </div>
      </div>

      {/* Personal Info */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          Personal Information
        </h2>

        {profileMsg && (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
            <FiCheck className="h-4 w-4" />
            {profileMsg}
          </div>
        )}
        {profileError && (
          <div className="mt-3 rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
            {profileError}
          </div>
        )}

        <form onSubmit={handleSaveProfile} className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Full Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Professional Headline
            </label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="e.g. Full-Stack MERN Developer"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Location
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. Bengaluru, India"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Phone
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Experience (Years)
            </label>
            <input
              type="number"
              min="0"
              max="60"
              value={experienceYears}
              onChange={(e) => setExperienceYears(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Bio / Summary
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell recruiters about your experience and career goals..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          {user.role === "jobseeker" && (
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Skills
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addSkill();
                    }
                  }}
                  placeholder="Add a skill (e.g. React, Node.js, MongoDB)"
                  className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <button
                  type="button"
                  onClick={addSkill}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  <FiPlus className="h-4 w-4" />
                  Add
                </button>
              </div>
              {skills.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {skills.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                    >
                      {skill}
                      <button
                        type="button"
                        onClick={() =>
                          setSkills((prev) => prev.filter((s) => s !== skill))
                        }
                        aria-label={`Remove ${skill}`}
                      >
                        <FiX className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="sm:col-span-2 flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {savingProfile ? "Saving..." : "Save Profile"}
            </button>
          </div>
        </form>
      </section>

      {/* Resume Management (Job Seeker) */}
      {user.role === "jobseeker" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Resume (Protected Storage)
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Accepted formats: PDF or DOCX up to 5 MB. Files are validated and stored securely outside public access.
          </p>

          {resumeMsg && (
            <div className="mt-3 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
              {resumeMsg}
            </div>
          )}
          {resumeError && (
            <div className="mt-3 rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
              {resumeError}
            </div>
          )}

          <div className="mt-4 flex flex-col justify-between gap-4 rounded-xl border border-dashed border-slate-300 p-4 sm:flex-row sm:items-center dark:border-slate-700">
            {user.resume ? (
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                  <FiFileText className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {user.resume.originalName}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {(user.resume.size / 1024).toFixed(1)} KB
                  </p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No resume uploaded yet.
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {user.resume && (
                <>
                  <button
                    type="button"
                    onClick={handleDownloadResume}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <FiDownload className="h-4 w-4" />
                    Download
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteResume}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  >
                    <FiTrash2 className="h-4 w-4" />
                    Delete
                  </button>
                </>
              )}

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700">
                <FiUploadCloud className="h-4 w-4" />
                {uploadingResume
                  ? "Uploading..."
                  : user.resume
                  ? "Replace Resume"
                  : "Upload Resume"}
                <input
                  type="file"
                  accept=".pdf,.docx"
                  disabled={uploadingResume}
                  onChange={handleResumeUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </section>
      )}

      {/* Password Security */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <FiLock className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Change Password
          </h2>
        </div>

        {passMsg && (
          <div className="mt-3 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
            {passMsg}
          </div>
        )}
        {passError && (
          <div className="mt-3 rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
            {passError}
          </div>
        )}

        <form onSubmit={handlePasswordChange} className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              New Password (min. 8 characters)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={changingPass}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {changingPass ? "Updating..." : "Update Password"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
