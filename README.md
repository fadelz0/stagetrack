# StageTrack

[![CI](https://github.com/fadelz0/stagetrack/actions/workflows/ci.yml/badge.svg)](https://github.com/fadelz0/stagetrack/actions/workflows/ci.yml)
[![Live demo](https://img.shields.io/badge/demo-GitHub%20Pages-4f46e5)](https://fadelz0.github.io/stagetrack/)
![.NET 8](https://img.shields.io/badge/.NET-8.0-512BD4)
![React](https://img.shields.io/badge/React-19-61DAFB)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791)

**A full-stack tracker for internship and job applications**: a kanban board you drag cards across, a timeline for every application, and a dashboard with response rate, interview rate and upcoming deadlines.

> 🇫🇷 *Application full-stack (ASP.NET Core 8, EF Core, PostgreSQL, React/TypeScript, Docker, CI GitHub Actions) pour suivre ses candidatures de stage : tableau kanban, historique des étapes et statistiques.*

**▶ Try it: [fadelz0.github.io/stagetrack](https://fadelz0.github.io/stagetrack/)** (the demo runs in your browser with sample data, no sign-up)

![Board](docs/board.png)

| Application details & timeline | Dark mode |
|---|---|
| ![Details](docs/details.png) | ![Dark mode](docs/board-dark.png) |

---

## Features

- **Kanban board**: Wishlist → Applied → Interview → Offer / Rejected, with drag and drop and keyboard access
- **Full history**: every status change is stored, so each application has a dated timeline
- **Dashboard**: applications sent, response rate, share that reached an interview, a per-stage funnel and deadlines in the next 14 days
- **Search** across company, role and city
- **Validation** on both sides: DataAnnotations on the API, returned as RFC 7807 problem details and shown under each form field
- **Two ways to run it**: full stack in Docker with PostgreSQL, or a zero-backend demo mode (browser storage) deployed to GitHub Pages
- **Personal data sync**: the hosted demo can load a JSON file from a private GitHub repository (read-only token kept in the browser)

### Use it for real: sync from a private repository

The hosted demo can also show **your own applications** without a backend. Keep an `applications.json` file in a **private** repository, click **Use my data**, and paste a fine-grained token limited to that repository (*Contents: read-only*). The board reloads from GitHub on every visit and with **⟳ Sync**. The token stays in your browser and is only sent to `api.github.com`.

The file is either a list of applications or `{ "applications": [...] }`, using the same shape as the API's `ApplicationResponse`.

## Tech stack

| Layer | Tech |
|---|---|
| API | ASP.NET Core 8 (controllers), Entity Framework Core 8, Npgsql, Swagger / OpenAPI, health checks |
| Database | PostgreSQL 16 (EF Core in-memory provider when no connection string is set) |
| Front end | React 19, TypeScript, Vite, plain CSS (light and dark themes) |
| Tests | xUnit (unit + integration with `WebApplicationFactory`), Vitest |
| DevOps | Docker multi-stage builds, Docker Compose, GitHub Actions (CI + Pages deploy) |

## Architecture

```mermaid
flowchart LR
    U[Browser<br/>React + TypeScript] -- "/api (JSON)" --> N[nginx]
    N --> A[ASP.NET Core 8 API<br/>Controllers → Service]
    A -- EF Core --> D[(PostgreSQL)]
    U -. demo mode .-> L[(localStorage)]
```

```
backend/
  StageTrack.Api/
    Controllers/   REST endpoints (thin: HTTP only)
    Services/      business rules (status changes, history, stats)
    Data/          EF Core DbContext + seed data
    Dtos/          request/response contracts with validation
    Models/        domain entities
  StageTrack.Tests/  xUnit unit + integration tests
frontend/
  src/api.ts       typed client: live API or in-browser demo
  src/stats.ts     dashboard maths (mirrors the API's StatsCalculator)
  src/components/  Board, StatsBar, DetailPanel, ApplicationForm
```

A few design choices:

- **Thin controllers, testable service.** All the rules live in `ApplicationService` and the pure `StatsCalculator`. The clock is injected through `TimeProvider`, so date logic is tested with a frozen time.
- **Status changes are their own endpoint** (`PATCH /status`). Each change writes a history row, and the applied date is set automatically when a card leaves the wishlist.
- **Enums are stored as strings** in PostgreSQL, which keeps the data readable and safe to reorder.

## Getting started

### Option 1: Docker (API + PostgreSQL + web)

```bash
docker compose up --build
```

- Web app: http://localhost:3000
- API + Swagger UI: http://localhost:5080/swagger

### Option 2: run locally

Requirements: .NET 8 SDK and Node 20 or later.

```bash
# API: uses an in-memory database by default, with sample data
cd backend/StageTrack.Api
dotnet run            # http://localhost:5080/swagger

# Front end, in a second terminal (proxies /api to :5080)
cd frontend
npm install
npm run dev           # http://localhost:5173
```

To use PostgreSQL locally, set `ConnectionStrings__Postgres`, for example
`Host=localhost;Database=stagetrack;Username=postgres;Password=postgres`.

## API

| Method | Route | Description |
|---|---|---|
| `GET` | `/api/applications?status=&q=` | List, filter by stage, search |
| `GET` | `/api/applications/{id}` | One application with its history |
| `POST` | `/api/applications` | Create (201 + `Location` header) |
| `PUT` | `/api/applications/{id}` | Update the editable fields |
| `PATCH` | `/api/applications/{id}/status` | Move to another stage and record it in the history |
| `DELETE` | `/api/applications/{id}` | Delete (204) |
| `GET` | `/api/stats?days=14` | Dashboard numbers |
| `GET` | `/health` | Health check |

## Tests

```bash
dotnet test           # xUnit: service rules, stats maths, HTTP integration tests
cd frontend && npm test   # Vitest: dashboard maths
```

CI runs on every push: build, tests, lint, and a Docker image build.

## Roadmap

- [ ] Authentication (ASP.NET Core Identity + JWT) so several users can each have their own board
- [ ] EF Core migrations instead of `EnsureCreated`
- [ ] Reminder e-mails before deadlines
- [ ] CSV export
- [ ] Deployment to Azure App Service + Azure Database for PostgreSQL

## Author

**Fadel Zahi**, computer science student at Université Laval (Québec).
[GitHub](https://github.com/fadelz0)

Licensed under the MIT License.
