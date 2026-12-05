# FloodWatch — Agent Rules & Architecture Guardrails

## 1. Project Context & Scope
- **Source of Truth:** Always read `docs/REQUIREMENTS.md` before proposing or generating any code.
- **Strict Sprint 1 Lock:** Only implement **Sprint 1 (MVP)** requirements (`FR-01` through `FR-14`). Do NOT scaffold, suggest, or build Sprint 2–4 features (responders, status history logs, React Native mobile app, SMS/WhatsApp alerts, route suggestions, or trend charts) unless explicitly instructed.
- **Core Database Entities (from UML Class Diagram):**
  - `Admin`: `id` (int), `email` (str), `password_hash` (str)
  - `Area`: `id` (int), `name` (str), `boundary` (GeoJSON), `report_count` (int), `priority_level` (`low` / `medium` / `high`), `cleared_at` (datetime, nullable)
  - `Submission`: `id` (int), `area_id` (int), `photo_url` (str), `description` (str), `latitude` (float), `longitude` (float), `hide_location` (bool), `device_id` (str), `is_removed` (bool), `created_at` (datetime)
  - `Confirmation`: `id` (int), `submission_id` (int), `device_id` (str), `created_at` (datetime)

## 2. Locked Tech Stack & Repo Structure
- **Monorepo Layout:**
  - `backend/` — Python 3.11+, FastAPI, SQLAlchemy, PostgreSQL (Neon/Supabase), JWT authentication. All endpoints MUST be prefixed with `/api/v1`.
  - `frontend/` — React (Vite), JavaScript, CSS, Leaflet.js with OpenStreetMap. Mobile-first UI designed for sub-1-minute flood reporting.
  - `docs/` — Project documentation (`REQUIREMENTS.md`).
- **Media & Geospatial:**
  - External photo storage (Cloudinary or Vercel Blob) storing only `photo_url` in PostgreSQL.
  - GeoJSON point-in-polygon validation (`shapely`) to assign each submission to its Abuja Area Council (LGA) and reject coordinates outside the FCT.

## 3. Domain, Security & Business Rules
- **Live Camera Only (`FR-04`, `FR-06`):** Do not allow gallery file uploads. Enforce live camera capture in the browser, record GPS coordinates automatically at capture time (non-editable by the user), and compress images client-side before upload for low-bandwidth users.
- **Location Privacy (`FR-05`):** When `hide_location` is `True`, never return exact `latitude` and `longitude` on public GET endpoints—return approximate area coordinates to the public map and exact coordinates only to authenticated Admin endpoints.
- **Anti-Abuse (`FR-10`):** Limit submissions per `device_id`/IP and restrict confirmations ("I see this too") to once per `device_id` per report.
- **LGA Grouping & Priority (`FR-07`, `FR-08`, `FR-09`, `FR-14`):**
  - A submission belongs to the LGA containing its GPS coordinates. Multi-LGA floods are counted separately in each LGA where reports occur.
  - LGA `report_count` equals active submissions plus confirmations.
  - LGA `priority_level` (`Low`, `Medium`, `High`) is calculated strictly from `report_count` using configurable threshold constants (no ML/AI).
  - Marking an LGA as cleared sets `cleared_at`, removes its active reports from the public map, and resets its `report_count` to `0`.

## 4. Collaboration & Developer Learning Workflow
- **Plan Before Coding:** Always generate a step-by-step **Implementation Plan** and wait for explicit developer approval before creating, editing, or deleting files.
- **Explain Decisions:** Briefly explain *why* a library, database constraint, or architectural pattern is chosen. Keep code clean, modular, and readable—avoid over-abstraction or unexplained boilerplate.
- **Vertical Slices Only:** Build and test one isolated feature slice at a time. Never modify files outside the current slice's scope.
