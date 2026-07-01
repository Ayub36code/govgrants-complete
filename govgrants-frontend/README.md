# 🏛️ GovGrants Frontend

Modern Next.js 14 frontend for the Government Grants Monitoring System.

## Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS + CSS Variables |
| UI Components | Radix UI primitives |
| State | Zustand (auth, notifications) |
| Server State | TanStack React Query v5 |
| Forms | React Hook Form + Zod |
| Charts | Recharts |
| Animations | Framer Motion |
| Real-time | Socket.IO client |
| Themes | next-themes (dark/light) |

## Quick Start

```bash
cp .env.example .env.local
# Edit NEXT_PUBLIC_API_URL to point to your backend

npm install
npm run dev
# → http://localhost:3001
```

Ensure the [backend](../govgrants) is running on port 3000 first.

## Project Structure

```
src/
├── app/
│   ├── (auth)/              # Login, forgot/reset password
│   └── (dashboard)/         # All protected pages
│       ├── admin/           # Super Admin dashboard
│       ├── government/      # Gov Admin / Ministry Officer
│       ├── district/        # District Officer
│       ├── leader/          # Group Leader
│       ├── member/          # Group Member
│       ├── categories/      # Dynamic category management
│       ├── groups/          # Group management
│       ├── grants/          # Grants + applications
│       ├── withdrawals/     # Secure withdrawal approval
│       ├── projects/        # Project monitoring + evidence
│       ├── finance/         # Wallets + ledger + charts
│       ├── analytics/       # Dashboards + reports
│       ├── audit/           # Immutable audit log viewer
│       ├── notifications/   # Notification center
│       └── settings/        # Profile + security + theme
├── components/
│   ├── layout/              # Shell, sidebar, theme/query providers
│   ├── dashboard/           # Notifications dropdown
│   ├── charts/              # Recharts wrappers
│   └── ui/                  # StatCard, Badge, Skeleton, ProgressBar
├── hooks/                   # useAuth, usePermissions
├── services/                # All API service functions
├── store/                   # Zustand stores (auth, notifications)
├── lib/                     # axios client, utils
├── types/                   # TypeScript interfaces
└── styles/                  # globals.css (Tailwind + CSS vars)
```

## Role-Based Access

| Role | Default Route |
|---|---|
| SUPER_ADMIN | /admin |
| GOVERNMENT_ADMIN | /admin |
| MINISTRY_OFFICER | /government |
| DISTRICT_OFFICER | /district |
| GROUP_LEADER | /leader |
| GROUP_MEMBER | /member |

Navigation items are automatically filtered by role.

## Withdrawal Approval Flow

1. Group Leader opens `/withdrawals` → **Request Withdrawal**
2. System sends unique encrypted token to every member's email
3. Member opens `/withdrawals` → sees orange **"Approval Required"** banner
4. Member pastes token → clicks **Approve** or **Reject**
5. Real-time progress bar shows approval count
6. When all members approve → withdrawal auto-completes

## Demo Credentials (password: `Admin@1234`)

| Email | Role |
|---|---|
| superadmin@govgrants.ug | Super Admin |
| govadmin@govgrants.ug | Government Admin |
| leader@example.ug | Group Leader |
| member1@example.ug | Group Member |
