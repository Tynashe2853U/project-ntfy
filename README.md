# Project NTFY

A real-time lead-capture and backoffice management system built for fast-response lending and loan-application teams.

## The Problem It Solves

Traditional lending websites rely on legacy PHP contact forms that send plain email notifications. In practice, that causes lost leads:
- Emails get delayed, buried in crowded inboxes, or caught in spam filters.
- Sales agents only notice inquiries hours later — after the applicant has already applied with a competitor.
- There is no central status tracker, audit trail, or one-tap way to call/WhatsApp a hot lead from a phone.

**Project NTFY** replaces email-only form notifications with an instant, reliable pipeline:
1. Visitors submit a loan inquiry on a clean, mobile-first public form (`/`) and immediately receive a **Reference ID**.
2. The lead is persisted immediately to **SQLite** (via EF Core, easily swappable to PostgreSQL).
3. In parallel, an independent background worker fires a high-priority **`ntfy` push alert** to agents' phones/desktops with one-tap **Open Lead**, **WhatsApp**, and **Call** action buttons.
4. A separate background worker appends the lead to a **Google Sheet** as a live backup/audit log — with graceful failure handling so an external Google API outage never delays form submission or push alerts.
5. Agents manage the pipeline in a JWT-protected **Backoffice Dashboard** (`/admin`) with live 30-second auto-refresh, status tracking (`New`, `Contacted`, `Pending Docs`, `Approved`, `Declined`), internal notes, manual integration retries, and CSV export.

## Architecture

```mermaid
flowchart LR
    Visitor["Public Visitor (/)"] -->|"POST /api/leads\n(Validated + Honeypot + Rate Limited)"| API["ASP.NET Core Web API"]
    API -->|"1. Save immediately\n(201 Created + Ref ID)"| DB[("SQLite / EF Core\n(Leads & AdminUsers)")]
    API -->|"2. Enqueue LeadId"| NtfyQ["Channel Queue:\nNtfyNotificationWorker"]
    API -->|"3. Enqueue LeadId"| SheetQ["Channel Queue:\nGoogleSheetsSyncWorker"]
    NtfyQ -->|"POST /{topic}\nPriority + Call/WhatsApp/Open buttons"| Ntfy["ntfy Server\n(ntfy.sh or self-hosted)"]
    SheetQ -->|"Async Append Row\n(Non-blocking + Retryable)"| Sheets["Google Sheets\nLive Audit Log"]
    Ntfy -->|"Instant Mobile/Desktop Push\nClick -> /admin/leads/{id}"| Agent["Lending Agent"]
    Agent -->|"JWT Auth (/admin)"| Backoffice["React + Tailwind Backoffice"]
    Backoffice -->|"Filter, Update, Resync, Export CSV"| API
```

## Tech Stack

- **Backend**: ASP.NET Core Web API (.NET 10), Entity Framework Core, SQLite, JWT Bearer Auth, Built-in Rate Limiting, `Google.Apis.Sheets.v4`
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router v7
- **Notifications**: `ntfy` (works with public `ntfy.sh` or self-hosted `binwiederhier/ntfy`)
- **Backup / Audit**: Google Sheets API v4 via Service Account

## Repository Structure

```text
.
├── backend/                     # ASP.NET Core Web API + EF Core + SQLite
│   ├── Configuration/           # Strongly typed options + .env loader
│   ├── Controllers/             # AuthController & LeadsController
│   ├── Data/                    # AppDbContext & DbInitializer (admin seeding)
│   ├── Dtos/                    # Validation & API contracts
│   ├── Entities/                # Lead, AdminUser, LeadStatus
│   ├── Services/                # INtfyService, IGoogleSheetsService, IAuthService, Channel workers
│   ├── Dockerfile
│   └── Program.cs
├── frontend/                    # React + Vite + Tailwind CSS SPA
│   ├── src/
│   │   ├── components/          # ProtectedRoute, SVG Icons
│   │   ├── context/             # AuthContext (JWT session management)
│   │   ├── lib/                 # API client & ZAR/date/WhatsApp formatters
│   │   ├── pages/               # PublicLoanFormPage, AdminLoginPage, AdminBackofficePage, LeadDetailPage
│   │   └── types/               # TypeScript API models
│   ├── Dockerfile
│   └── nginx.conf
├── docker-compose.yml           # Backend + Frontend + optional self-hosted ntfy
├── .env.example                 # Complete environment variable template
└── .gitignore
```

## Quick Start

### Option A: Local Development (Zero External Keys Required)

Both `ntfy` and Google Sheets **gracefully mock-log** to the console when credentials are not set, so you can test the entire application locally in minutes.

1. **Create your local `.env` file** from the template:
   ```bash
   cp .env.example .env
   ```
   Make sure `JWT_SECRET` is at least 32 characters and note `ADMIN_SEED_EMAIL` / `ADMIN_SEED_PASSWORD` (defaults: `admin@projectntfy.local` / `ChangeMe123!`).

2. **Start the ASP.NET Core Backend** (requires [.NET 10 SDK](https://dotnet.microsoft.com/)):
   ```bash
   cd backend
   dotnet restore
   dotnet run
   ```
   The API starts on `http://localhost:5000`, creates `ntfy_leads.db` automatically, and seeds the demo admin user.

3. **Start the React Frontend** (requires [Node.js 20+ LTS](https://nodejs.org/)):
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Open:
   - Public Loan Inquiry Form: `http://localhost:5173/`
   - Agent Backoffice Login: `http://localhost:5173/admin/login`

### Option B: Docker Compose (Backend + Frontend + Optional Self-Hosted ntfy)

Run the full stack in containers:
```bash
cp .env.example .env
docker compose up --build
```
- Frontend (Nginx + `/api` proxy): `http://localhost:5173`
- Backend API: `http://localhost:5000/api/health`

To also spin up a local **self-hosted `ntfy` server** on `http://localhost:8090`:
```bash
docker compose --profile ntfy up --build
```
Then set `NTFY_BASE_URL=http://ntfy:80` and `NTFY_TOPIC=project-ntfy-leads` in `.env` and subscribe to `project-ntfy-leads` in the `ntfy` web UI at `http://localhost:8090`.

## Wiring Up Real Integrations

### 1. Real `ntfy` Push Notifications

1. Install the **ntfy** app on iOS/Android (or open `https://ntfy.sh`).
2. Subscribe to a hard-to-guess topic name (e.g. `my-lending-leads-9f3a2c`).
3. Update `.env`:
   ```env
   NTFY_BASE_URL=https://ntfy.sh
   NTFY_TOPIC=my-lending-leads-9f3a2c
   NTFY_TOKEN=            # Optional: Bearer token (tk_...) for private/protected topics
   APP_BASE_URL=https://your-domain.com
   ```
4. Submit a test inquiry on `/`. Your phone will receive a high-priority notification with **Open Lead**, **WhatsApp**, and **Call** buttons.

### 2. Real Google Sheets Live Backup

1. In Google Cloud Console, create a project and enable the **Google Sheets API**.
2. Create a **Service Account**, generate a JSON key, and note the service account's email address (`...@...iam.gserviceaccount.com`).
3. Create a Google Sheet with a tab named `Leads` (or your custom `GOOGLE_SHEET_TAB_NAME`) and add header row:
   `Reference ID | Timestamp | Full Name | Phone | Email | Amount | Purpose | Status`
4. **Share** the Google Sheet with the service account email as **Editor**.
5. Set in `.env`:
   ```env
   GOOGLE_SHEET_ID=your-spreadsheet-id-from-url
   GOOGLE_SHEET_TAB_NAME=Leads
   GOOGLE_SHEETS_CREDENTIALS_JSON=/absolute/path/to/service-account.json
   ```
   *(You can provide either a local file path or the raw single-line JSON string for `GOOGLE_SHEETS_CREDENTIALS_JSON`.)*
6. If a sync ever fails due to a transient API hiccup, the lead is still saved and you can click **Retry Sheet Sync** on `/admin/leads/:id`.

## Environment Variable Reference

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `APP_BASE_URL` | Yes | `http://localhost:5173` | Public frontend URL used for CORS and `ntfy` click-to-open backoffice links. |
| `DATABASE_CONNECTION_STRING` | No | `Data Source=ntfy_leads.db` | EF Core SQLite connection string. |
| `NTFY_BASE_URL` | No* | `https://ntfy.sh` | Base URL of your ntfy server. Leave topic empty to mock-log locally. |
| `NTFY_TOPIC` | No* | *(empty)* | ntfy topic name for instant lead alerts. |
| `NTFY_TOKEN` | No | *(empty)* | Optional Bearer access token (`tk_...`) for authenticated ntfy topics. |
| `GOOGLE_SHEETS_CREDENTIALS_JSON` | No* | *(empty)* | Service Account JSON string or local file path. Leave empty to mock-log locally. |
| `GOOGLE_SHEET_ID` | No* | *(empty)* | Google Spreadsheet ID from its URL. |
| `GOOGLE_SHEET_TAB_NAME` | No | `Leads` | Target worksheet/tab name inside the spreadsheet. |
| `JWT_SECRET` | Yes | *(none)* | Secret signing key for backoffice JWTs (**minimum 32 characters**). |
| `JWT_ISSUER` | No | `ProjectNtfy` | JWT issuer claim. |
| `JWT_AUDIENCE` | No | `ProjectNtfy.Backoffice` | JWT audience claim. |
| `JWT_EXPIRY_MINUTES` | No | `480` | Access token lifetime in minutes. |
| `ADMIN_SEED_EMAIL` | No | *(empty)* | Email for the seeded initial admin account. |
| `ADMIN_SEED_PASSWORD` | No | *(empty)* | Password for the seeded initial admin account. |
| `ADMIN_SEED_NAME` | No | `Demo Admin` | Display name for the seeded initial admin account. |
| `VITE_API_BASE_URL` | No | `http://localhost:5000` | Backend API base URL used by Vite dev proxy / standalone frontend builds. |

*\*Optional in local development — services gracefully mock-log when unset.*

## API Overview

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check |
| `POST` | `/api/leads` | Public | Submit a loan inquiry (rate-limited + honeypot protected) |
| `POST` | `/api/auth/login` | Public | Sign in and obtain a backoffice JWT |
| `GET` | `/api/leads` | JWT | List leads (`status`, `search`, `fromDate`, `toDate`, `page`, `pageSize`) |
| `GET` | `/api/leads/stats` | JWT | KPI summary (`totalLeads`, `leadsToday`, `contactedToday`, `totalRequestedValue`, `countsByStatus`) |
| `GET` | `/api/leads/export` | JWT | Download filtered leads as CSV |
| `GET` | `/api/leads/{id}` | JWT | Fetch full lead details |
| `PATCH` | `/api/leads/{id}` | JWT | Update `status`, `assignedTo`, and `internalNotes` |
| `POST` | `/api/leads/{id}/resync` | JWT | Manually retry failed `ntfy` alert or Google Sheets sync |

## Swapping SQLite to PostgreSQL

`AppDbContext` uses standard EF Core Fluent API mappings without SQLite-specific types. To migrate to PostgreSQL, replace `Microsoft.EntityFrameworkCore.Sqlite` with `Npgsql.EntityFrameworkCore.PostgreSQL`, change `UseSqlite(...)` to `UseNpgsql(...)` in `backend/Program.cs`, and update `DATABASE_CONNECTION_STRING`.
