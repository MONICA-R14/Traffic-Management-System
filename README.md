# 🚦 TrafficOS — Integrated Traffic Management System

![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?style=flat&logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?style=flat&logo=react&logoColor=black)
![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1?style=flat&logo=mysql&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-blue?style=flat)
![Status](https://img.shields.io/badge/Status-Active-brightgreen?style=flat)

A full-stack traffic enforcement management system with role-based access for **Administrators**, **Traffic Officers**, and **Citizens**. Built with Node.js, Express, MySQL, React, and Vite.

---

## Table of Contents

1. [Features Overview](#features-overview)
2. [Tech Stack](#tech-stack)
3. [System Architecture](#system-architecture)
4. [Database Schema](#database-schema)
5. [Key Business Rules](#key-business-rules)
6. [API Endpoints](#api-endpoints)
7. [Getting Started](#getting-started)
8. [Demo Credentials](#demo-credentials)
9. [Project Structure](#project-structure)
10. [Security](#security)
11. [Scope Limitations](#scope-limitations)
12. [Future Enhancements](#future-enhancements)
13. [Author](#author)

---

## Features Overview

### 🔴 Admin

| Feature | Description |
|---|---|
| Dashboard | Live stats (challans, revenue, officers), charts, officer carousel |
| Challan Management | View all challans, filter by status/jurisdiction, mark paid, export |
| Vehicle Registry | Full vehicle list, stolen flag toggle, ownership claims review queue |
| Officer Management | Add officers, activate/deactivate, assign jurisdictions |
| Dispute Resolution | Approve or reject disputes with admin remark, auto-notifies user |
| Smart Analytics — Risk Scoring | Weighted 0–100 fraud risk score per officer (anomalies, idle shifts, off-zone challans) |
| Smart Analytics — Habitual Offenders | Top 50 repeat-offender vehicles ranked by offense count |
| Smart Analytics — Violation Patterns | Detects 3+ same-violation type in 30 days per vehicle |
| Jurisdiction Management | Create zones, set per-zone fine overrides per violation type |
| Officer Activity Monitor | Shift history with anomaly feed (TIME\_ANOMALY, LOCATION\_ANOMALY) |
| Court Referral Tracking | Lists all critical-severity challans flagged for court |
| Global Search | Search challans, vehicles, officers, users across all tables |

### 🔵 Officer

| Feature | Description |
|---|---|
| 3-Step Challan Wizard | Vehicle lookup → GPS location + map → Evidence upload + review |
| Vehicle Autocomplete | Live search with stolen/insurance status alerts |
| GPS Location Picker | Leaflet.js map with current position capture |
| Evidence Upload | Drag-and-drop photo evidence (Multer, stored server-side) |
| Repeat Offender Multiplier | Auto-calculated fine preview (×1.00 / ×1.25 / ×1.50) |
| Jurisdiction Fine Override | Challan uses zone-specific fine if configured |
| Challan Cancellation | Same-day cancellation within 24-hour window, reason required |
| Shift Management | Start/end shifts with beat area, live duration counter |
| Vehicle Lookup | Full challan history + ownership status per plate |
| Anomaly Detection | Flags TIME\_ANOMALY and LOCATION\_ANOMALY at issuance time |

### 🟢 Citizen

| Feature | Description |
|---|---|
| Self-Registration | Register with driving license number — no admin required |
| Vehicle Linking | Watch-list up to 2 vehicles by plate number |
| Claim — Path A | Instant ownership via chassis last-4 digit match |
| Claim — Path B | RC document upload + Tesseract.js OCR auto-approval; falls back to admin review if OCR confidence is low |
| Challan History | Full breakdown: base fine → multiplier → late fee → total |
| Pay Fines | Mock multi-challan payment with Luhn card number validation |
| PDF Receipt | Downloadable payment receipt (PDFKit, emailed automatically) |
| Dispute Raising | Raise dispute on any unpaid challan with written reason |
| Notifications | In-app notification bell for challan, payment, and dispute events |
| Email Alerts | Auto-email on challan issued, payment confirmed, dispute resolved |

### 🌐 Public (No Login Required)

| Feature | Description |
|---|---|
| Vehicle Fine Lookup | Enter any plate number → see pending count + total due |
| Privacy-Safe | No PII exposed, no violation details, no owner name |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite 5, React Router v6 |
| Styling | Custom CSS (dark glassmorphism design system), Inter font |
| Charts | Recharts |
| Maps | Leaflet.js + OpenStreetMap (no API key required) |
| Backend | Node.js 18+, Express.js |
| Database | MySQL 8 (mysql2/promise connection pool) |
| Authentication | JWT (jsonwebtoken), bcryptjs (10 rounds) |
| Email | Nodemailer (Gmail SMTP with App Password) |
| PDF Generation | PDFKit |
| OCR | Tesseract.js (auto-downloads `eng.traineddata` on first use) |
| Task Scheduling | node-cron (due-date reminders at 8 AM daily) |
| File Upload | Multer (disk storage, RC documents + evidence photos) |
| Canvas | node-canvas (test RC document generation) |

---

## System Architecture

```
┌─────────────────────────────────────────────┐
│           React + Vite Frontend              │
│  (Admin / Officer / Citizen Dashboards)      │
└──────────────────┬──────────────────────────┘
                   │ HTTP + JWT Bearer Token
┌──────────────────▼──────────────────────────┐
│         Express.js REST API                  │
│  ┌─────────┐ ┌──────────┐ ┌──────────────┐  │
│  │  Auth   │ │  Routes  │ │  Middleware  │  │
│  │  (JWT)  │ │ (RBAC)   │ │(audit/upload)│  │
│  └─────────┘ └──────────┘ └──────────────┘  │
│  ┌─────────┐ ┌──────────┐ ┌──────────────┐  │
│  │Nodemailer│ │Tesseract │ │  node-cron  │  │
│  │ (Gmail) │ │  (OCR)   │ │ (reminders) │  │
│  └─────────┘ └──────────┘ └──────────────┘  │
└──────────────────┬──────────────────────────┘
                   │ mysql2/promise pool
┌──────────────────▼──────────────────────────┐
│              MySQL 8 Database                │
│  12 tables: users, vehicles, challans,       │
│  payments, disputes, officer_shifts,         │
│  violations, jurisdictions, audit_logs,      │
│  notifications, vehicle_claims,              │
│  jurisdiction_violation_fines                │
└─────────────────────────────────────────────┘
```

**Request flow:**
1. React sends `Authorization: Bearer <JWT>` on every API call
2. `verifyToken` middleware decodes and attaches `req.user`
3. `requireRole('admin'|'officer'|'user')` enforces access
4. Controller calls model → parameterized MySQL query
5. `logAudit()` fires-and-forgets after every state change
6. Email sent asynchronously (never blocks the main response)

---

## Database Schema

| Table | Description |
|---|---|
| `users` | All roles (admin/officer/user). Bcrypt passwords, badge/license numbers, jurisdiction FK |
| `vehicles` | Created automatically on first challan issuance. Tracks status: `unregistered → pending_claim → claimed → stolen` |
| `challans` | Core table. Links vehicle + officer + violation + shift. Stores anomaly flags, multiplier, court referral flag |
| `payments` | Mock payment records. Stores transaction ref, payment mode, PDF receipt path |
| `disputes` | One per challan (UNIQUE constraint). Tracks reason, admin remark, resolution timestamp |
| `officer_shifts` | Shift start/end times, beat area. Source for anomaly detection and risk scoring |
| `violations` | Violation catalog: code, name, severity (minor/major/critical), base fine |
| `jurisdictions` | Geographic zones with city/state. Each officer belongs to one jurisdiction |
| `jurisdiction_violation_fines` | Many-to-many fine overrides per zone per violation type |
| `audit_logs` | Every user action logged: user\_id, action string, table name, record ID, timestamp |
| `notifications` | Per-user notifications with `is_read` flag, type (challan/payment/dispute/system) |
| `vehicle_claims` | Ownership claim requests. Stores OCR result, confidence score, chassis match status, auto\_approved flag |
| `user_vehicles` | Junction table linking users to their claimed vehicles (source of truth for My Vehicles) |

---

## Key Business Rules

### Late Fee Calculation
Calculated on-the-fly at query time — never stored in the database.

| Days Overdue | Penalty |
|---|---|
| Not overdue | +0% |
| 1–7 days | +10% |
| 8–14 days | +20% |
| 15+ days | +30% |

### Repeat Offender Fine Multiplier
Previous challans with status `cancelled` are excluded from the count.

| Offense Count | Multiplier |
|---|---|
| First offense | ×1.00 |
| 2nd–3rd offense | ×1.25 |
| 4th+ offense | ×1.50 |

### Challan Status Transitions

```
unpaid ──── payment ────────────► paid
unpaid ──── dispute raised ─────► disputed
disputed ── dispute accepted ───► cancelled
disputed ── dispute rejected ───► unpaid
unpaid ──── officer cancels ────► cancelled  (24hr window only)
```

### Severity → Due Date + Court Referral

| Severity | Due Date | Court Referred |
|---|---|---|
| minor | +7 days | No |
| major | +14 days | No |
| critical | +3 days | Yes (auto-flagged) |

### OCR Vehicle Claim (Path B)
1. User uploads RC document image (JPG/PNG)
2. Tesseract.js extracts text, regex searches for chassis number
3. If extracted chassis matches DB (exact or last-8-char partial) → **auto-approved instantly**
4. If OCR fails or chassis doesn't match → **falls back to admin review queue**

### Anomaly Detection
Flagged at challan creation time, stored in `challans.anomaly_flags`:
- `TIME_ANOMALY` — challan created before shift start time
- `LOCATION_ANOMALY` — location text doesn't contain officer's beat area

---

## API Endpoints

### Auth (Public)
| Method | Path | Description |
|---|---|---|
| POST | `/auth/register` | Citizen self-registration |
| POST | `/auth/login` | Login (all roles), returns JWT |

### Admin (`/api/admin/` — requires `role: admin`)
| Method | Path | Description |
|---|---|---|
| GET | `/api/admin/dashboard` | Stats: challan counts, revenue, officer summary |
| GET | `/api/admin/challans` | All challans with filters (status, jurisdiction) |
| PUT | `/api/admin/challans/:id/paid` | Mark challan paid manually |
| GET | `/api/admin/vehicles` | Full vehicle registry with filters |
| PUT | `/api/admin/vehicles/:id/status` | Update vehicle status (claimed/stolen/unregistered) |
| GET | `/api/admin/officers` | List all officers with filters |
| POST | `/api/admin/officers` | Create new officer account |
| PUT | `/api/admin/officers/:id/status` | Activate or deactivate officer |
| PUT | `/api/admin/officers/:id/jurisdiction` | Assign officer to jurisdiction |
| GET | `/api/admin/disputes` | Pending disputes queue |
| PUT | `/api/admin/disputes/:id` | Resolve dispute (accept/reject) |
| GET | `/api/admin/disputes/resolved` | Resolved disputes history |
| GET | `/api/admin/vehicle-claims` | Pending ownership claims with OCR data |
| PUT | `/api/admin/vehicle-claims/:id` | Approve or reject claim |
| GET | `/api/admin/vehicle-claims/resolved` | Resolved claims history |
| GET | `/api/admin/anomalies` | All challans with anomaly flags |
| GET | `/api/admin/court-referrals` | Critical-severity challans |
| GET | `/api/admin/jurisdictions` | All jurisdictions |
| POST | `/api/admin/jurisdictions` | Create jurisdiction |
| PUT | `/api/admin/jurisdictions/:id/fines` | Set per-zone fine for a violation |
| GET | `/api/admin/violations` | Violation catalog |
| POST | `/api/admin/violations` | Add new violation |
| PUT | `/api/admin/violations/:id` | Update violation |
| GET | `/api/admin/analytics/officers` | Officer risk scores |
| GET | `/api/admin/analytics/habitual-offenders` | Top 50 repeat-offender vehicles |
| GET | `/api/admin/analytics/patterns` | Violation pattern detection |
| GET | `/api/admin/analytics/summary` | Revenue + fine analytics |
| GET | `/api/admin/shifts` | All shifts (filter by officer) |
| GET | `/api/admin/shifts/:id/challans` | Challans issued in a specific shift |
| POST | `/api/admin/reminders/run-now` | Manually trigger due-date reminder job |

### Officer (`/api/officer/` — requires `role: officer`)
| Method | Path | Description |
|---|---|---|
| POST | `/api/officer/challans` | Issue challan (auto-creates shift if none active) |
| GET | `/api/officer/challans` | Officer's own challan history |
| PUT | `/api/officer/challans/:id/cancel` | Cancel challan (within 24hr window) |
| GET | `/api/officer/violations` | Available violation list |
| GET | `/api/officer/vehicle/:number` | Vehicle detail + challan history |
| GET | `/api/officer/shift/current` | Current active shift status |
| POST | `/api/officer/shifts/start` | Start a new shift |
| PUT | `/api/officer/shifts/end` | End active shift |
| GET | `/api/officer/shifts` | Own shift history |
| GET | `/api/officer/profile` | Officer profile (badge, jurisdiction) |
| GET | `/api/officer/anomalies` | Own anomaly log |

### User (`/api/user/` — requires `role: user`)
| Method | Path | Description |
|---|---|---|
| GET | `/api/user/challans` | Own challan list with late fee calculation |
| GET | `/api/user/vehicles` | Vehicles linked to account |
| POST | `/api/user/vehicles` | Link a vehicle by plate number (watch-list) |
| DELETE | `/api/user/vehicles/:id` | Unlink a vehicle |
| POST | `/api/user/vehicle-claims/match` | Claim ownership via chassis last-4 |
| POST | `/api/user/vehicle-claims/new` | Claim new vehicle with RC document upload |
| POST | `/api/user/challans/:id/pay` | Pay a challan |
| GET | `/api/user/payments` | Payment history |
| GET | `/api/user/payments/:id/receipt` | Download PDF receipt |
| POST | `/api/user/disputes` | Raise a dispute on unpaid challan |
| GET | `/api/user/disputes` | Own disputes with status |
| GET | `/api/user/notifications` | In-app notifications |
| PUT | `/api/user/notifications/read` | Mark all notifications read |

### Public (No Auth)
| Method | Path | Description |
|---|---|---|
| GET | `/api/public/search?plate=XX00XX0000` | Vehicle fine lookup (count + total only) |

### Search
| Method | Path | Description |
|---|---|---|
| GET | `/api/search?q=term` | Global search across challans, vehicles, officers, users |

---

## Getting Started

### Prerequisites
- Node.js v18+
- MySQL 8
- Git

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/MONICA-R14/Traffic-Management-System.git
cd Traffic-Management-System

# 2. Backend setup
cd backend
npm install
cp .env.example .env
# Edit .env — fill in DB credentials and SMTP App Password
```

Edit `backend/.env`:
```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=traffic_management
JWT_SECRET=any_long_random_string
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_16_char_app_password   # myaccount.google.com/apppasswords
SMTP_FROM=your_email@gmail.com
```

```bash
# 3. Database setup
mysql -u root -p -e "CREATE DATABASE traffic_management;"
mysql -u root -p traffic_management < database/schema.sql
mysql -u root -p traffic_management < database/seed.sql

# 4. Start backend (runs on http://localhost:5000)
npm run dev

# 5. Frontend setup (new terminal)
cd ../frontend
npm install
cp .env.example .env
# .env already has VITE_API_URL=http://localhost:5000

# 6. Start frontend (runs on http://localhost:3000)
npm run dev
```

Open **http://localhost:3000** — use the quick-login buttons on the login page.

---

## Demo Credentials

Use the quick-login buttons on the login page, or enter manually:

| Role | Login Identifier | Password |
|---|---|---|
| Admin | `ADMIN-001` | `admin123` |
| Officer | `TNP-5753` | `officer123` |
| Citizen | `testuser@gmail.com` | `test123` |

> Login accepts **email, name, badge number, or license number** — any unique identifier works.

---

## Project Structure

```
Traffic-Management-System/
├── backend/
│   ├── config/
│   │   └── db.js                   # MySQL pool (mysql2/promise)
│   ├── controllers/
│   │   ├── adminController.js      # Admin CRUD, jurisdiction, reminders
│   │   ├── analyticsController.js  # Risk scores, habitual offenders, patterns
│   │   ├── authController.js       # Login, register, JWT signing
│   │   ├── disputeController.js    # Raise, resolve, list disputes
│   │   ├── officerController.js    # Issue challan, shifts, anomaly detection
│   │   ├── publicController.js     # Public vehicle lookup (no auth)
│   │   ├── searchController.js     # Global search
│   │   ├── userController.js       # Pay challan, PDF receipt, notifications
│   │   └── vehicleClaimController.js # OCR claim processing
│   ├── jobs/
│   │   └── reminderJob.js          # node-cron: due-date email reminders
│   ├── middleware/
│   │   ├── audit.js                # logAudit() — fire-and-forget audit trail
│   │   ├── auth.js                 # verifyToken + requireRole
│   │   └── upload.js               # Multer config (RC docs + evidence)
│   ├── models/                     # All SQL queries (parameterized)
│   │   ├── adminModel.js
│   │   ├── analyticsModel.js
│   │   ├── disputeModel.js
│   │   ├── notificationModel.js
│   │   ├── officerModel.js
│   │   ├── publicModel.js
│   │   ├── searchModel.js
│   │   ├── userModel.js
│   │   ├── userVehicleModel.js
│   │   └── vehicleClaimModel.js
│   ├── routes/                     # Express routers (one per role)
│   │   ├── adminRoutes.js
│   │   ├── authRoutes.js
│   │   ├── disputeRoutes.js
│   │   ├── officerRoutes.js
│   │   ├── publicRoutes.js
│   │   ├── searchRoutes.js
│   │   └── userRoutes.js
│   ├── utils/
│   │   ├── emailService.js         # Nodemailer + baseEmail() template
│   │   ├── fineCalculator.js       # Late fee calculation logic
│   │   ├── ocrService.js           # Tesseract.js chassis extraction
│   │   └── receiptGenerator.js     # PDFKit receipt builder
│   ├── .env.example
│   ├── index.js                    # Express app entry point
│   └── seed.js                     # Database seeding script
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── NotificationBell.jsx
│   │   │   ├── OfficerCarousel.jsx
│   │   │   ├── PrivateRoute.jsx
│   │   │   ├── Sidebar.jsx
│   │   │   ├── Topbar.jsx
│   │   │   └── ui/                 # Reusable: Modal, Toast, Badge,
│   │   │       └── ...             #   StatCard, Autocomplete, etc.
│   │   ├── context/
│   │   │   └── AuthContext.jsx     # JWT storage, login/logout
│   │   ├── pages/
│   │   │   ├── Login.jsx
│   │   │   ├── Register.jsx
│   │   │   ├── PublicLookup.jsx    # /lookup — no auth required
│   │   │   ├── admin/
│   │   │   │   ├── AdminDashboard.jsx
│   │   │   │   ├── AdminAnalytics.jsx
│   │   │   │   ├── AdminChallans.jsx
│   │   │   │   ├── AdminDisputes.jsx
│   │   │   │   ├── AdminOfficers.jsx
│   │   │   │   ├── AdminVehicles.jsx
│   │   │   │   ├── AdminSettings.jsx
│   │   │   │   └── OfficerActivity.jsx
│   │   │   ├── officer/
│   │   │   │   ├── OfficerDashboard.jsx
│   │   │   │   ├── IssueChallan.jsx  # 3-step wizard
│   │   │   │   ├── MyChallans.jsx
│   │   │   │   ├── OfficerShifts.jsx
│   │   │   │   └── VehicleLookup.jsx
│   │   │   └── user/
│   │   │       ├── UserDashboard.jsx
│   │   │       ├── MyChallans.jsx
│   │   │       ├── MyVehicles.jsx    # OCR claim + Path A/B
│   │   │       ├── PayFines.jsx
│   │   │       ├── PaymentHistory.jsx
│   │   │       └── DisputeChallan.jsx
│   │   ├── services/
│   │   │   └── api.js              # Axios instance + JWT interceptor
│   │   ├── styles/
│   │   │   ├── theme.css           # CSS variables, glass components
│   │   │   └── carousel.css
│   │   └── App.jsx                 # React Router v6 route definitions
│   ├── .env.example
│   └── index.html
│
├── .gitignore
└── README.md
```

---

## Security

| Measure | Implementation |
|---|---|
| Authentication | JWT tokens, 24-hour expiry, signed with `JWT_SECRET` |
| Password Storage | bcryptjs with 10 salt rounds |
| Authorization | `requireRole()` middleware on every protected route |
| SQL Injection | All queries use parameterized statements (`pool.execute(sql, [params])`) |
| Secrets Management | `.env` is git-ignored; `.env.example` provided with placeholder values |
| Audit Trail | Every state-changing action logged to `audit_logs` with user ID and timestamp |
| Data Integrity | Challans are never deleted — status transitions only |
| File Uploads | Multer restricts file types; files stored outside web root |

---

## Scope Limitations

These are intentional design decisions for an academic project, not oversights:

| Limitation | Reason |
|---|---|
| Mock payment only (no real gateway) | Real payment processing requires PCI-DSS compliance and a merchant account |
| GPS location is officer-reported text | Verified GPS requires a mobile app with device location API |
| OCR accuracy ~85–93% on clear images | Degrades on photographed or skewed documents; production would use server-side OCR with pre-processing |
| No SMS notifications | Requires a telecom provider account (Twilio/AWS SNS) |
| No RTO/VAHAN database integration | Government API access requires official approval |
| No real vehicle ownership verification | Same as above — requires VAHAN database |
| Single-server deployment | No load balancing, clustering, or Redis session store |

---

## Future Enhancements

- **Real Payment Gateway** — Razorpay or Stripe integration with webhook callbacks
- **SMS Notifications** — Twilio integration for challan and reminder SMS
- **Mobile App** — React Native app for citizens and officers with real GPS
- **RTO/VAHAN Integration** — Official government API for vehicle and ownership data
- **ML Risk Scoring** — Trained model replacing the weighted formula for officer fraud detection
- **Real-time Updates** — WebSocket or SSE for live challan and notification push
- **Camera Integration** — ANPR (Automatic Number Plate Recognition) from traffic cameras
- **Court Case Management** — Track hearing dates and outcomes for court-referred challans

---

## Author

**Monica R**  
B.E. Computer Science Engineering  
Madras Institute of Technology, Anna University  
GitHub: [@MONICA-R14](https://github.com/MONICA-R14)  
Email: moni142006@gmail.com

---

*TrafficOS — Built as a final-year academic project demonstrating full-stack web development, role-based access control, real-time data processing, and automated notification systems.*
