# TalentBridge · Full-Stack Job Portal

A production-ready **MERN Stack** Job Portal featuring role-based workspaces (**Job Seeker**, **Recruiter**, **Admin**), internal job postings & application tracking, protected resume uploads, light/dark mode, and preserved live **Adzuna API** integration.

---

## Technology Stack

- **Frontend:** React 19, React Router v7, Tailwind CSS v4, Vite 8, Axios, React Icons
- **Backend:** Node.js (ESM), Express 5, Mongoose 8, Zod, Multer, Bcrypt, JSON Web Tokens (`jsonwebtoken`), Helmet, Express Rate Limit, Nodemailer
- **Database & Storage:** MongoDB Atlas (Mongoose) + Private Disk or AWS S3 / Cloudflare R2 (`@aws-sdk/client-s3`)
- **External API:** Adzuna India Jobs API
- **Testing & CI:** Vitest, Supertest, MongoDB Memory Server, React Testing Library, ESLint, GitHub Actions

---

## Key Features

### Job Seekers
- Registration, login, password change, and tokenized forgot/reset password flow
- Profile management & skills tagging
- Protected PDF/DOCX resume upload (extension, MIME, magic-byte, and 5 MB size validation)
- Unified job search & filtering (keyword, location, work mode, employment type, experience level, salary, internal vs external source) with debounced search and pagination
- Save/bookmark both internal and external Adzuna jobs
- Direct apply with duplicate application prevention (`409 Conflict` + unique DB index), application withdrawal (`applied` / `under_review`), and status history timeline
- Public company profile pages (`/companies/:id`)

### Recruiters
- Recruiter onboarding with Company Profile & validated logo upload (PNG/JPG/WEBP up to 2 MB)
- Create, edit, close/reopen, and delete internal job postings (requires Admin approval)
- Paginated applicant management, secure authorized resume downloads, and candidate status updates (`shortlisted`, `interview`, `hired`, `rejected`)
- Recruiter analytics summary & per-job view/applicant metrics

### Admins
- Platform analytics dashboard
- Paginated user directory & activate/deactivate controls
- Recruiter verification queue (`approved` / `rejected`)
- Job moderation & suspicious job report resolution

### External Jobs (Adzuna)
- Preserved live **Adzuna India API** integration with query forwarding, in-flight deduplication, caching, HTML sanitization, external application links, and explicit `Internal · Direct Apply` vs `External · Adzuna` badges.

---

## Project Structure

```text
Job-Portal UI/
├── .github/workflows/ci.yml
├── backend/
│   ├── config/db.js
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── scripts/seedAdmin.js
│   ├── services/
│   ├── tests/api.test.js
│   ├── utils/fileStorage.js
│   ├── app.js
│   └── server.js
└── frontend/
    ├── src/
    │   ├── components/
    │   ├── context/
    │   ├── pages/
    │   ├── services/api.js
    │   └── tests/app.test.jsx
    └── vercel.json
```

---

## Environment Variables

Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`. Never commit `.env` files.

### Backend (`backend/.env`)

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | Express port (defaults to `5000`) |
| `MONGO_URI` | Yes | MongoDB connection string |
| `JWT_SECRET` | Yes | Long random secret used to sign JWT tokens |
| `CORS_ORIGIN` | Yes | Comma-separated allowed frontend origin(s) |
| `FRONTEND_URL` | Yes | Frontend base URL used in password reset links |
| `ADZUNA_APP_ID` | Yes | Adzuna API application ID |
| `ADZUNA_APP_KEY` | Yes | Adzuna API application key |
| `STORAGE_DRIVER` | No | `local` (default) or `s3` |
| `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | When `STORAGE_DRIVER=s3` | S3 / Cloudflare R2 credentials for persistent uploads |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional | SMTP settings for transactional notifications and password resets |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | For seeding | Used only by `node scripts/seedAdmin.js` |

### Frontend (`frontend/.env`)

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_URL` | No | Backend base URL (defaults to `http://localhost:5000`) |

---

## Local Setup

### 1. Install Dependencies
```bash
cd backend && npm install
cd ../frontend && npm install
```

### 2. Seed an Admin Account
Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env`, then run:
```bash
cd backend
node scripts/seedAdmin.js
```

### 3. Run Development Servers
```bash
# Terminal 1 (Backend on :5000)
cd backend && npm run dev

# Terminal 2 (Frontend on :5173)
cd frontend && npm run dev
```

---

## Automated Testing & Quality Checks

```bash
# Backend API & security tests (Vitest + Supertest + MongoDB Memory Server)
cd backend && npm test

# Frontend lint, component tests, and production build
cd frontend && npm run lint && npm test && npm run build
```

---

## Screenshots

Run the application locally (`http://localhost:5173/`) and add captures under `docs/screenshots/` for:
- **Home & Job Discovery** (Light & Dark modes, Internal vs External Adzuna cards)
- **Job Seeker Workspace** (Profile, Protected Resume Upload, Application Timeline)
- **Recruiter Hub** (Company Profile, Job CRUD, Paginated Applicants)
- **Admin Console** (Analytics, Recruiter Verification, Job Moderation)

---

## Deployment Notes

- **Backend (Render / Railway / Fly.io):** Set `STORAGE_DRIVER=s3` with S3/R2 credentials so uploaded resumes and logos persist across deployments, and set `CORS_ORIGIN` and `FRONTEND_URL` to your deployed frontend URL.
- **Frontend (Vercel / Netlify):** Set `VITE_API_URL` to your deployed backend URL. `frontend/vercel.json` is configured for React Router SPA rewrites.

---

## Author

**Komirishetty Sai Vardhan**

GitHub: https://github.com/Komirishetty-SaiVardhan
