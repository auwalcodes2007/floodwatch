# FloodWatch — Requirements Document (MVP)

**Team Atmostech**

## 1. Overview

* **Problem.** Residents and commuters in flood-prone areas of Abuja do not know where to report floods and blocked drains, receive late or unreliable flood information, and get no feedback, so problems stay unresolved and daily movement is repeatedly disrupted.
* **Solution.** FloodWatch is a platform where anyone can report a flood with a live photo, GPS location, and description. Reports are grouped by LGA, shown on a live map, prioritized by the number of reports, and visible to everyone, including agencies.
* **Target areas.** Lugbe, Lokogoma, Trademore, Wuse, Garki, and Gwarinpa. Pilot target: 500–1,000 users in two districts.
* **Evidence behind the requirements.** Customer interviews and the resident survey (Week 3): about 96% had never reported a flood, about 23% did not know who to contact, about 62% wanted reporting and nearby high-risk areas, and about 62% worry about false reports[cite: 1, 2].

## 2. Actors

| Actor | Description |
| :--- | :--- |
| **Reporter** | Anyone who sees a flood, whether or not they live in the area. Reports a flood, views and filters the live map, and confirms reports. No account is needed. |
| **Admin** | The single system administrator, a member of the project team. Logs in, views the dashboard, removes false reports, and marks flooding as cleared. |[cite: 1, 2]

## 3. MVP Scope

The MVP (Sprint 1) is a web app only. Once it works, the same backend is connected to a mobile app in a later sprint. Each requirement in Section 4 shows the sprint in which it is built.

| Sprint | Planned Features |
| :--- | :--- |
| **Sprint 1 (MVP, web app)** | - Report without an account<br>- Live camera photo, GPS, and mandatory description<br>- Automatic grouping of reports by LGA<br>- Priority (Low / Medium / High) based on the number of reports<br>- Live map with LGA filter and hotspots<br>- Admin login, dashboard, and moderation |
| **Sprint 2** | - Responder login, roles, and permissions<br>- Status tracking<br>- Report history |
| **Sprint 3** | - Mobile app (React Native) using the same API<br>- Offline reporting and sync |
| **Sprint 4** | - Flood alerts (push / SMS / WhatsApp)<br>- Alternative routes<br>- Trend charts and analytics |[cite: 1, 2]

### Assumptions

* Priority is calculated only from the number of reports. No AI or machine learning is used.
* Reports are not sent to agencies automatically. Anyone, including agencies, can view them on the public map.
* There is one admin in the MVP, a member of the project team.
* In the MVP, reports are grouped by LGA (Area Council)[cite: 1, 2].

## 4. Functional Requirements

**Priority:** `Must` = the app does not work without it; `Should` = important, dropped first if time runs out.

| ID | Requirement | Priority | Sprint |
| :--- | :--- | :--- | :--- |
| **Accounts and access** | | | |
| **FR-01** | Reporters do not need an account. The admin logs in with email and password. Roles in the MVP: Reporter and Admin. | Must | 1 |
| **FR-02** | Admin screens and actions are restricted to the logged-in admin. | Must | 1 |
| **Reporting** | | | |
| **FR-03** | A reporter submits a report containing a photo and a description. Both are mandatory. | Must | 1 |
| **FR-04** | The photo must be taken directly with the device camera; uploading from the gallery is not allowed. The GPS location is captured automatically when the photo is taken and cannot be edited by the reporter. | Must | 1 |
| **FR-05** | The reporter can choose to hide their exact location from the public map (the approximate area is shown instead). The exact location is visible to the admin only. | Should | 1 |
| **FR-06** | Each submission is validated automatically: it is rejected if the photo was not taken live, if the location is unavailable, or if the location is outside the FCT. | Must | 1 |
| **Grouping and priority** | | | |
| **FR-07** | Each submission is grouped automatically by the LGA (Area Council) that contains its GPS location. A flood that covers more than one LGA appears in each LGA where it was reported, and this is stated clearly on the map and the dashboard. | Must | 1 |
| **FR-08** | Each LGA group shows its number of reports. Groups with the most reports are highlighted as hotspots. | Must | 1 |
| **FR-09** | The priority of an LGA group is based only on its number of reports and is shown to the admin as Low, Medium or High. | Must | 1 |
| **FR-10** | Other users can confirm an existing report ("I see this too"), once per device. A confirmation adds one to the group's count. | Should | 1 |
| **Map** | | | |
| **FR-11** | A live map shows all active reports, grouped by LGA with the number of reports in each group, without requiring login. | Must | 1 |
| **FR-12** | Users can filter the map by LGA. | Should | 1 |
| **Admin** | | | |
| **FR-13** | Admin dashboard showing the total number of reports and, for each LGA group, the number of reports and its priority level. | Should | 1 |
| **FR-14** | The admin can remove false or duplicate reports and can mark the flooding in an LGA as cleared, which removes its reports from the active map and resets its count. | Should | 1 |
| **Sprint 2** | | | |
| **FR-15** | Responder login, roles and permissions, including access to reports for agencies. | Should | 2 |
| **FR-16** | Status tracking: Reported → Verified → Assigned → Cleared → Resolved, with every change logged with time, user and note. | Should | 2 |
| **FR-17** | Report history. | Should | 2 |
| **Sprint 3** | | | |
| **FR-18** | Mobile app (React Native) connected to the same FastAPI backend as the web app. | Should | 3 |
| **FR-19** | Offline reporting: save the report on the device and send it when the connection returns. | Should | 3 |
| **Sprint 4** | | | |
| **FR-20** | Flood alerts to users near high-risk areas (push / SMS / WhatsApp). | Should | 4 |
| **FR-21** | Alternative route suggestions with map integration. | Should | 4 |
| **FR-22** | Trend charts and analytics on the dashboard. | Should | 4 |[cite: 1, 2]

## 5. Non-Functional Requirements

| Area | Requirement |
| :--- | :--- |
| **Usability** | A reporter can submit a report in under 1 minute with no training and no account. Simple, mobile-first screens. |
| **Authenticity** | Photos are captured live in the browser. The time and GPS location are recorded at capture and cannot be changed by the reporter. |
| **Low-bandwidth use** | Photos are compressed before upload, and pages stay light so they work on slow or costly data. |
| **Security** | The admin password is hashed, admin login uses tokens (JWT), all traffic uses HTTPS, and admin endpoints check the role on every request. |
| **Privacy and abuse prevention** | The exact location can be hidden from the public. Submissions are limited per device and IP, and one device counts only once per report, so that the count cannot be inflated. |
| **Location accuracy** | The LGA of a report is found by checking its GPS location against LGA boundary data. |
| **Compatibility** | Reporting needs a device with a camera and location services (smartphone) and the user's permission for both. Viewing the map works on phones and desktops, on current Chrome, Firefox and Safari. |
| **Reuse for mobile** | All features are exposed through a versioned REST API (`/api/v1`) so that the mobile app can reuse the same backend. |[cite: 1, 2]

## 6. Technology

| Layer | Choice |
| :--- | :--- |
| **Backend** | FastAPI (Python), REST API with automatic Swagger documentation at `/docs` |
| **Frontend** | React (JavaScript, HTML and CSS) |
| **Database (proposed)** | A hosted PostgreSQL database (for example Neon or Supabase), accessed from FastAPI through SQLAlchemy. FastAPI does not store data itself, and SQLite is not suitable on Vercel because its servers do not keep files between requests. |
| **Photo storage (proposed)** | External file storage (for example Vercel Blob or Cloudinary), with the photo URL saved in the database |
| **Map** | Leaflet.js with OpenStreetMap, or Google Maps (to be decided during development) |
| **LGA boundaries** | LGA boundary data (GeoJSON) used to find which LGA a GPS location falls in. Data source to be decided. |
| **Mobile (Sprint 3)** | React Native, using the same API |
| **Hosting** | Vercel (HTTPS is required, because browsers only allow camera and location access on secure pages) |[cite: 1, 2]

## 7. Grouping and Priority Rules

* **Grouping.** A submission belongs to the LGA that contains its GPS location. If a flood covers more than one LGA, it is counted separately in each LGA where reports were made, and this is stated clearly in the app. When the admin marks flooding in an LGA as cleared, its count restarts from zero.
* **Priority.** The priority of an LGA group depends only on its number of reports (submissions plus confirmations): Low, Medium or High. The limits between the levels are set by the team and can be changed. Priority is shown to the admin[cite: 1, 2].

## 8. Data Model & Use Case Reference

### Use Cases (Sprint 1)
* **Reporter:** Submit report (live photo, description; grouped by LGA), View live map, Filter map by LGA, Confirm report.
* **Admin:** Log in, View dashboard, Remove false report / mark flooding as cleared[cite: 1].

### Core Entities (Maps to FastAPI / SQLAlchemy Models)
* **Admin:** `id` (`int`), `email` (`str`), `password_hash` (`str`) — method: `login()`.
* **Area (LGA group):** `id` (`int`), `name` (`str`), `boundary` (`GeoJSON`), `report_count` (`int`), `priority_level` (`low` / `medium` / `high`), `cleared_at` (`datetime`, nullable) — method: `update_priority()`. Composition: `Area` groups `0..*` `Submission` records.
* **Submission:** `id` (`int`), `area_id` (`int`), `photo_url` (`str`), `description` (`str`), `latitude` (`float`), `longitude` (`float`), `hide_location` (`bool`), `device_id` (`str`), `is_removed` (`bool`), `created_at` (`datetime`) — methods: `submit()`, `find_area()`. Association: `1` `Admin` removes `0..*` `Submission` records.
* **Confirmation:** `id` (`int`), `submission_id` (`int`), `device_id` (`str`), `created_at` (`datetime`). Association: `1` `Submission` is confirmed by `0..*` `Confirmation` records[cite: 1].
