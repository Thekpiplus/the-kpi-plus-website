# CRM operations notes

## Backups and recovery

- Production MySQL for thekpiplus.com is hosted on Hostinger. Use **hPanel → Databases / Backups** for snapshots and restores (API does not expose website DB backup jobs).
- After restore, redeploy or restart the Node app so Prisma reconnects cleanly.
- Local clone for development: `web/scripts/setup-local-db.mjs` (mysqldump-oriented). Do not point local `DATABASE_URL` at production unless `ALLOW_REMOTE_DB=1` is intentional.

## Schema on Hostinger

- `prisma migrate deploy` may fail in Hostinger builds (schema-engine EACCES). Additive CRM changes also run via `ensurePendingCrmSchema()` on dashboard load.

## Lead access (RBAC)

- Administrators (`admin` / `superadmin`): all leads.
- Managers (`staff` / `user` in a `CrmSalesTeam`): own + teammates + unassigned.
- Sales: own leads + unassigned.
- Other internal roles with the leads module: all (ops/support).
- Auth gate: dashboard routes require a signed-in user; module checks (`hasModule`) restrict CRM surfaces.

## Search, filters, saved views, exports

- Search matches contact, hotel/company (`businessName`), phone, email, location, services, tags, and key detail fields.
- Filters: date range, owner, source, stage, service, value, room keys, follow-up/stale status.
- Saved views: `CrmLeadFilterPreset` per user (Lead All → ตัวกรองเพิ่ม).
- Exports:
- Filtered leads: `GET /api/crm/leads/export` (`format=csv|excel|pdf`)
- Reports: `GET /api/crm/leads/reports-export` (`format=csv|excel|pdf`)
- CSV/Excel include filter summary, date range, lead count, and totals. PDF includes KPIs + main tables (print / Save as PDF).
- Report breakdown mode: `breakdown=pipeline` (default) vs `breakdown=new` for source/owner/service tables.
- Sales targets and teams are configured under Dashboard → Settings (`#sales-targets`).

## Team workflow

- Assign / reassign owner from Lead All or lead detail; new owner gets an in-app task and email when SMTP is configured.
- Note templates and stale-lead reminder rules live under Dashboard → Settings.
- `LeadEvent` records create/update/assign changes with the acting user.
