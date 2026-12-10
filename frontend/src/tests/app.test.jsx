import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import JobCard from "../components/JobCard";
import Navbar from "../components/Navbar";
import Signup from "../pages/Signup";
import ForgotPassword from "../pages/ForgotPassword";
import { AuthContext } from "../context/useAuth";
import { ThemeProvider } from "../context/ThemeContext";
import api from "../services/api";

function renderWithProviders(ui, { authValue = null } = {}) {
  const defaultAuth = {
    user: null,
    setUser: vi.fn(),
    loading: false,
    isAuthenticated: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    ...authValue,
  };

  return render(
    <MemoryRouter>
      <ThemeProvider>
        <AuthContext.Provider value={defaultAuth}>{ui}</AuthContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe("Frontend Core UI & Role Flows", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("renders internal vs external job cards with clear source labels and company links", () => {
    const internalJob = {
      id: "job-1",
      source: "internal",
      title: "Backend Engineer",
      company: { id: "comp-1", name: "Acme Corp", verified: true, logoUrl: "" },
      location: "Bengaluru",
      workMode: "hybrid",
      employmentType: "full-time",
      experienceLabel: "2-5 yrs",
      salaryLabel: "₹12,00,000 - ₹18,00,000",
      description: "Build REST APIs with Node.js and MongoDB.",
      skillsRequired: ["Node.js", "MongoDB"],
    };

    const externalJob = {
      id: "adzuna_123",
      externalId: "123",
      source: "external",
      title: "Cloud Developer",
      company: { name: "CloudCo", verified: false, logoUrl: "" },
      location: "Pune",
      employmentType: "full-time",
      salaryLabel: "Salary not disclosed",
      applyUrl: "https://www.adzuna.in/details/123",
    };

    renderWithProviders(
      <>
        <JobCard job={internalJob} />
        <JobCard job={externalJob} />
      </>
    );

    expect(screen.getByText("Internal · Direct Apply")).toBeInTheDocument();
    expect(screen.getByText("External · Adzuna")).toBeInTheDocument();

    const companyLink = screen.getByRole("link", { name: "Acme Corp" });
    expect(companyLink).toHaveAttribute("href", "/companies/comp-1");
    expect(screen.getByRole("link", { name: /Apply on Adzuna/i })).toHaveAttribute(
      "href",
      "https://www.adzuna.in/details/123"
    );
  });

  it("shows only Job Seeker and Recruiter roles on Signup (never Admin)", () => {
    renderWithProviders(<Signup />);

    expect(screen.getByRole("button", { name: /^Job Seeker$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Recruiter$/i })).toBeInTheDocument();
    expect(screen.queryByText(/Admin/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Recruiter$/i }));
    expect(screen.getByPlaceholderText("Acme Technologies")).toBeInTheDocument();
  });

  it("renders role-specific navigation links in Navbar", () => {
    const { rerender } = render(
      <MemoryRouter>
        <ThemeProvider>
          <AuthContext.Provider
            value={{
              user: { id: "1", name: "Rachel", role: "recruiter" },
              logout: vi.fn(),
            }}
          >
            <Navbar />
          </AuthContext.Provider>
        </ThemeProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole("link", { name: "Recruiter Hub" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Admin Console" })).not.toBeInTheDocument();

    rerender(
      <MemoryRouter>
        <ThemeProvider>
          <AuthContext.Provider
            value={{
              user: { id: "2", name: "Admin", role: "admin" },
              logout: vi.fn(),
            }}
          >
            <Navbar />
          </AuthContext.Provider>
        </ThemeProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole("link", { name: "Admin Console" })).toBeInTheDocument();
  });

  it("submits forgot password request and displays confirmation message", async () => {
    const postSpy = vi.spyOn(api, "post").mockResolvedValueOnce({
      data: {
        message: "If an active account with that email exists, a password reset link has been sent.",
      },
    });

    renderWithProviders(<ForgotPassword />);

    fireEvent.change(screen.getByPlaceholderText("you@example.com"), {
      target: { value: "alice@test.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Send Reset Link/i }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith("/auth/forgot-password", {
        email: "alice@test.com",
      });
      expect(
        screen.getByText(/If an active account with that email exists/i)
      ).toBeInTheDocument();
    });
  });
});
