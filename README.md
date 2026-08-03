# RealEstate-OS

White-label, single-tenant multi-instance Autonomous Automation CRM for real estate businesses.
Customers interact exclusively through an AI-driven WhatsApp interface; business users (Admins, Agents)
manage everything through a secure PWA dashboard.

Full specifications live in [`/docs`](./docs).

## Repository Layout

```
realestate-OS/
├── docs/                    # PRD, TAD, SAD, FeSD, FTLD (ground truth)
├── provisioning/            # Instance manifest, env templates, Control Plane rules (Ticket 16)
├── instances/               # Rendered per-client env bundles (gitignored — never commit)
├── frontend/                # Next.js (App Router) PWA dashboard
├── backend/                 # Python FastAPI (AI orchestration, webhooks, provisioning)
├── firebase.json            # Firebase project config (Firestore rules/indexes, Auth, emulators)
├── firestore.rules          # Firestore Security Rules (tenant isolation, RBAC)
└── firestore.indexes.json   # Composite indexes (incl. lead phone-routing index)
```

## Prerequisites

- Node.js 20+ and npm
- Python 3.11+
- A dedicated Firebase project **per client instance** (Single-Tenant Multi-Instance model, TAD Section 2)
- Firebase CLI access: `npx -y firebase-tools@latest login`

## Setup (Per Instance)

Every operational value comes from environment configuration — nothing is hardcoded
(Zero-Hardcoding Mandate, TAD Section 5).

### 1. Firebase project

```bash
npx -y firebase-tools@latest login
npx -y firebase-tools@latest use <PROJECT_ID>
npx -y firebase-tools@latest deploy --only auth,firestore
```

This enables Email/Password sign-in and deploys the security rules + indexes.

### 2. Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate        # Windows (use source .venv/bin/activate on Unix)
pip install -r requirements.txt
copy .env.example .env         # then fill in real values
```

### 3. Provision the tenant and first Admin (invite-only — no public registration)

```bash
cd backend
python -m scripts.provision_tenant --company "Acme Realty" --timezone "America/Chicago" --currency USD
python -m scripts.create_user --tenant <TENANT_ID> --email admin@acme.com --role Admin
```

The script creates the Firebase Auth account, mints `tenant_id` + `role` custom claims,
and writes the `users` profile document. Passwords are set via the emailed reset link
or the `--password` flag for development.

### 4. Frontend

```bash
cd frontend
npm install
copy .env.local.example .env.local   # then fill in real values
npm run dev
```

Open http://localhost:3000 and sign in with the provisioned account.

## Security Model (Ticket 1)

- **Invite-only auth:** no sign-up UI or API; accounts exist only via the provisioning script.
- **Custom claims:** every ID token carries `tenant_id` and `role` (`Admin` | `Agent`), minted server-side.
- **Firestore Security Rules:** every read/write validates the caller's `tenant_id` claim against the
  document's `tenant_id`; role escalation from the client is impossible (users collection is server-write-only).
- **`audit_logs`:** write-once from the backend Admin SDK; no client write path.
- **Super Admin guard (Ticket 15):** Control Plane callers authenticate with
  `X-Control-Plane-Secret` and are blocked from tenant CRM routes (chat, listings,
  exports). Admins review the audit trail at `/dashboard/audit-logs`.
- **Default deny:** collections not yet shipped (leads, properties, meetings) are fully locked.

## Automated Follow-Ups (Ticket 9)

The backend exposes `POST /api/tasks/follow-ups`, which sweeps active leads and
sends AI follow-ups at 24h / 3d / 7d of inactivity (`FOLLOW_UP_INTERVALS_HOURS`).
Point an external scheduler at it on an hourly cadence, authenticated with the
instance's `CRON_SECRET`:

```bash
# Google Cloud Scheduler example (per instance)
gcloud scheduler jobs create http follow-up-sweep \
  --schedule="0 * * * *" \
  --uri="https://api.<client-domain>/api/tasks/follow-ups" \
  --http-method=POST \
  --headers="X-Cron-Secret=<CRON_SECRET value>"
```

A customer reply (or a manual agent message) resets the sequence automatically.

## Instance Provisioning (Ticket 16)

New client instances are stamped out from a manifest — no source code changes.

### 1. Copy and fill the manifest

```bash
copy provisioning\instance.manifest.example.json instances\my-client\manifest.json
# Edit manifest.json with Firebase project, domains, Meta/WhatsApp, branding, secrets
```

### 2. Run the bootstrap pipeline

```bash
cd backend
python -m scripts.provision_instance --manifest ..\instances\my-client\manifest.json --dry-run
python -m scripts.provision_instance --manifest ..\instances\my-client\manifest.json
```

This renders `instances/<id>/backend.env` and `frontend.env.local`, provisions the
tenant document, creates the first Admin, and registers metadata in the **Control
Plane** Firebase project (when `CONTROL_PLANE_FIREBASE_*` is configured on the
platform owner's machine).

### 3. Deploy per the printed checklist

Firebase deploy, copy env files, configure Meta webhook, deploy backend + frontend.

### Zero-hardcoding verification

```bash
cd backend
python -m scripts.scan_zero_hardcoding --strict
```

### Control Plane operations (platform owner only)

```bash
python -m scripts.list_control_plane_instances
python -m scripts.update_control_plane_instance --instance acme-realty --state live
```

Control Plane Firestore rules live in `provisioning/control-plane.firestore.rules`.
That project stores billing/provisioning metadata only — no tenant credentials.

## Audit Logging & Control Plane (Ticket 15)

Privileged actions (login, property create/delete/status change, lead export,
tenant suspension) append structured entries to `audit_logs`. Admins filter the
trail in the PWA at **Audit** (`/dashboard/audit-logs`).

The platform owner (Control Plane) authenticates with the instance's
`CONTROL_PLANE_API_SECRET` via the `X-Control-Plane-Secret` header. Requests
to tenant CRM routes are rejected with **403** and logged as `BLOCKED`:

```bash
# Suspend a tenant (billing enforcement)
curl -X POST "https://api.<client-domain>/api/control-plane/tenants/<TENANT_ID>/suspend" \
  -H "X-Control-Plane-Secret=<CONTROL_PLANE_API_SECRET>"
```

## System Health Dashboard (Ticket 13)

The platform owner monitors Meta Graph API, LLM, and Firestore status at
**`/control-plane/system-health`**. Authenticate with the instance's
`CONTROL_PLANE_API_SECRET` (stored in the browser session for that tab only).
Status indicators refresh automatically every 30 seconds without a page reload.

Configure `LATENCY_THRESHOLD_MS` in the backend `.env` to control when Firestore
read/write latency shows a warning.

## Export, Backup & Data Portability (Ticket 14)

Admins export Leads, Properties, and Deals from **Settings → Data Management**
as CSV (single file or ZIP) or PDF. Nested Firestore fields such as
`contact_info` are flattened into spreadsheet columns.

Schedule weekly snapshots with Cloud Scheduler hitting:

```bash
curl -X POST "https://api.<client-domain>/api/tasks/weekly-backup" \
  -H "X-Cron-Secret=<CRON_SECRET>"
```

Set `CLOUD_STORAGE_BUCKET_NAME` in the backend `.env`. Backups are stored under
`backups/<tenant_id>/<timestamp>.json.gz` so each tenant's data stays isolated.

In **development**, if GCS is unavailable (missing bucket, billing, or permissions),
backups automatically fall back to `BACKUP_LOCAL_PATH` (default `./.backups`).
Production requires a working GCS bucket and Storage IAM on the service account.

## Local Emulators (optional)

```bash
npx -y firebase-tools@latest emulators:start
```

Auth on :9099, Firestore on :8080, Emulator UI on :4000. Set
`NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true` in `frontend/.env.local` to connect the app.
