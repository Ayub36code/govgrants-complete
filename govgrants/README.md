# 🏛️ Government Grants Monitoring, Transparency & Community Development System

A production-ready NestJS backend for managing government grants, community groups, financial accountability, and fraud detection.

---

## 📋 Table of Contents

- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Modules](#modules)
- [Quick Start](#quick-start)
- [Docker Setup](#docker-setup)
- [Database](#database)
- [API Reference](#api-reference)
- [Roles & Permissions](#roles--permissions)
- [Secure Withdrawal Flow](#secure-withdrawal-flow)
- [Environment Variables](#environment-variables)
- [Deployment](#deployment)

---

## 🛠 Tech Stack

| Layer        | Technology                          |
|-------------|--------------------------------------|
| Framework    | NestJS 10 (TypeScript)              |
| Database     | PostgreSQL 15                       |
| ORM          | Prisma 5                            |
| Auth         | JWT + Refresh Tokens (Passport.js)  |
| Real-time    | Socket.IO (WebSocket Gateway)       |
| Events       | NestJS EventEmitter2                |
| Scheduling   | NestJS Schedule (cron)              |
| Email        | Nodemailer                          |
| Security     | Helmet, Throttler, CORS, bcrypt     |
| Docs         | Swagger/OpenAPI                     |
| Logging      | Winston                             |
| Container    | Docker + Docker Compose             |
| CI/CD        | GitHub Actions                      |

---

## 🏗 Architecture

```
src/
├── auth/               # JWT auth, refresh tokens, login history
├── users/              # User management, roles, blacklisting
├── categories/         # Dynamic group category system
├── groups/             # Group lifecycle, members, scoring
├── grants/             # Grant program management
├── applications/       # Grant application lifecycle
├── projects/           # Project monitoring, milestones, evidence
├── withdrawals/        # Secure multi-member approval withdrawals
├── finance/            # Wallets, ledger, PRN, disbursements
├── notifications/      # Email, SMS, in-app, WebSocket
├── analytics/          # Dashboards, rankings, reports
├── audit/              # Immutable audit trail
├── fraud/              # Fraud detection, scoring, blacklists
├── health/             # Health check endpoints
└── common/             # Guards, decorators, interceptors, filters
```

---

## 📦 Modules

| Module         | Description |
|---------------|-------------|
| **Auth**        | JWT login, refresh tokens, registration, logout |
| **Users**       | CRUD, role assignment, suspend/blacklist |
| **Categories**  | Dynamic group categories (add/edit/disable anytime) |
| **Groups**      | Create, verify, members, scoring, blacklist |
| **Grants**      | Grant programs with budgets, dates, eligibility |
| **Applications**| Submit, review, approve/reject, auto-create project |
| **Projects**    | Milestones, evidence uploads, GPS, completion tracking |
| **Withdrawals** | Encrypted token per member, all-must-approve, auto-finalize |
| **Finance**     | Wallet balance, ledger, PRN, disbursements |
| **Notifications**| Email + SMS + in-app + WebSocket push |
| **Analytics**   | System dashboard, district, rankings, fraud, economic impact |
| **Audit**       | Immutable log of every action |
| **Fraud**       | Duplicate detection, risk scoring, hourly scans, blacklists |

---

## 🚀 Quick Start

### Prerequisites
- Node.js 20+
- PostgreSQL 15+
- npm 9+

### 1. Clone & Install
```bash
git clone <your-repo>
cd govgrants
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env
# Edit .env with your database URL and secrets
```

### 3. Database Setup
```bash
# Generate Prisma client
npm run prisma:generate

# Run migrations
npm run prisma:migrate

# Seed initial data (roles, districts, categories, sample users)
npm run seed
```

### 4. Start Development Server
```bash
npm run start:dev
```

### 5. Open API Documentation
```
http://localhost:3000/api/docs
```

---

## 🐳 Docker Setup

### Development (with pgAdmin)
```bash
# Start everything including pgAdmin at http://localhost:5050
docker compose --profile dev up -d

# Run migrations inside the container
docker compose exec api npx prisma migrate deploy
docker compose exec api npm run seed
```

### Production
```bash
docker compose up -d
```

---

## 🗄 Database

### Schema Overview

**Core Tables:**
- `users` — All system users with fraud scoring
- `roles` / `user_roles` — RBAC role assignments
- `regions` / `districts` — Geographic hierarchy
- `categories` — Dynamic group categories (fully runtime-configurable)
- `groups` / `group_members` / `group_member_history`
- `grants` / `grant_categories`
- `applications` / `application_approval_history`
- `projects` / `milestones` / `evidence`
- `wallets` / `transactions` / `prn_records`
- `withdrawal_requests` / `approvals` (encrypted tokens)
- `notifications` / `audit_logs`
- `fraud_flags` / `blacklist` / `device_fingerprints`
- `login_history` / `refresh_tokens`

### ERD
Run `npx prisma studio` for an interactive database browser.

---

## 🔐 Roles & Permissions

| Role                | Key Capabilities |
|--------------------|-----------------|
| `SUPER_ADMIN`        | Full system access |
| `GOVERNMENT_ADMIN`   | Manage grants, users, view analytics |
| `MINISTRY_OFFICER`   | Create grants, approve applications |
| `DISTRICT_OFFICER`   | Monitor district groups and projects |
| `AUDITOR`            | Read-only access to everything |
| `FINANCIAL_OFFICER`  | Disburse funds, manage wallets |
| `GROUP_LEADER`       | Submit applications, initiate withdrawals |
| `GROUP_MEMBER`       | Approve withdrawals, upload evidence |

---

## 💸 Secure Withdrawal Flow

```
1. GROUP_LEADER initiates withdrawal request
       ↓
2. System checks:
   - Group is ACTIVE & verified
   - Sufficient wallet balance
   - No CRITICAL fraud risk
   - No missing reports
       ↓
3. System generates UNIQUE encrypted token for EACH member
       ↓
4. Each member receives token via EMAIL (single-use, time-limited)
       ↓
5. Member logs in → submits their unique token → APPROVED or REJECTED
       ↓
6. If ANY member REJECTS → withdrawal immediately BLOCKED, amount unfrozen
       ↓
7. If ALL members APPROVE → final checks run:
   - Group still not blacklisted
   - No new fraud flags
       ↓
8. COMPLETED → wallet debited, transaction recorded, PRN generated
       ↓
9. Immutable audit log entry created for every step
```

---

## 🌍 WebSocket Events

Connect to `/notifications` namespace with JWT token in handshake.

| Event                    | Direction    | Description |
|--------------------------|-------------|-------------|
| `withdrawal.pending`      | Server→Client | New withdrawal needs approval |
| `withdrawal.completed`    | Server→Client | Withdrawal finalized |
| `application.approved`    | Server→Client | Grant application approved |
| `milestone.updated`       | Broadcast    | Milestone progress changed |

---

## ⚙️ Environment Variables

See `.env.example` for all variables. Required:
- `DATABASE_URL` — PostgreSQL connection string
- `JWT_SECRET` — Min 32 chars
- `JWT_REFRESH_SECRET` — Min 32 chars
- `ENCRYPTION_KEY` — Min 32 chars (for approval tokens)

---

## 📊 Analytics Endpoints

| Endpoint | Description |
|---------|-------------|
| `GET /api/v1/analytics/dashboard` | System-wide overview |
| `GET /api/v1/analytics/district/:id` | District performance |
| `GET /api/v1/analytics/group-rankings` | Group leaderboard |
| `GET /api/v1/analytics/grant-utilization` | Budget vs spending |
| `GET /api/v1/analytics/fraud-report` | Active fraud flags & risks |
| `GET /api/v1/analytics/economic-impact` | Impact by category |

---

## 🚢 Deployment

### Production Checklist
- [ ] Set `NODE_ENV=production`
- [ ] Use strong random values for all secrets (≥32 chars)
- [ ] Configure SMTP for email notifications
- [ ] Configure SMS provider (Africa's Talking / Twilio)
- [ ] Set `ALLOWED_ORIGINS` to your frontend domain
- [ ] Enable PostgreSQL SSL (`?sslmode=require` in DATABASE_URL)
- [ ] Set up log rotation for `logs/` directory
- [ ] Configure reverse proxy (Nginx) with HTTPS/SSL
- [ ] Set up database backups
- [ ] Configure monitoring (Datadog, Sentry, etc.)

### Nginx Config Sample
```nginx
server {
    listen 443 ssl;
    server_name api.govgrants.ug;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_cache_bypass $http_upgrade;
    }
}
```

---

## 📝 Default Seed Credentials

| Email | Password | Role |
|-------|---------|------|
| superadmin@govgrants.ug | Admin@1234 | Super Admin |
| govadmin@govgrants.ug   | Admin@1234 | Government Admin |
| auditor@govgrants.ug    | Admin@1234 | Auditor |
| finance@govgrants.ug    | Admin@1234 | Financial Officer |
| leader@example.ug       | Admin@1234 | Group Leader |
| member1@example.ug      | Admin@1234 | Group Member |
| member2@example.ug      | Admin@1234 | Group Member |

> ⚠️ **Change all passwords immediately after first login in production.**

---

## 📄 License

MIT — Government Grants Monitoring System
