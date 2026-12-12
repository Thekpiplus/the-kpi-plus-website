import { DEFAULT_RULE } from "@/lib/partners/rules";
import { ensureCmsSchema } from "@/lib/cms/ensure";
import { ensureAdsOpsSchema } from "@/lib/ads-ops/ensure";
import { ensureMetaOpsSchema } from "@/lib/meta-ops/ensure";
import { ensureSeoOpsSchema } from "@/lib/seo-ops/ensure";
import { ensureHotelAiOpsSchema } from "@/lib/hotel-ai-ops/ensure";
import { ensureTrainingOpsSchema } from "@/lib/training-ops/ensure";
import { ensureHotelMarketingOpsSchema } from "@/lib/hotel-marketing-ops/ensure";
import { ensureSolutionsOpsSchema } from "@/lib/solutions-ops/ensure";
import { ensureB2bOpsSchema } from "@/lib/b2b-ops/ensure";
import { ensureReservationOpsSchema } from "@/lib/reservations-ops/ensure";
import { refreshCmsFiles } from "@/lib/cms/queries";
import { ensureLeadArchiveColumn } from "./archive";
import { STAGES } from "./constants";
import { prisma } from "./db";
import { ensurePendingCrmSchema } from "./ensure-pending-schema";
import { hashSecret, verifySecret } from "./security";

const ADMIN_EMAIL = "isara@thekpiplus.com";
const ADMIN_USERNAME = "isara";
const ADMIN_PASSWORD = "4202";

export async function ensureUsernameColumn() {
  // username is part of the Prisma schema; keep this as a no-op for older DBs.
}

/** Add User.avatarUrl on older MySQL DBs that have not run the avatar migration yet. */
export async function ensureAvatarColumn() {
  try {
    await prisma().$executeRawUnsafe(
      "ALTER TABLE `User` ADD COLUMN `avatarUrl` VARCHAR(500) NOT NULL DEFAULT ''",
    );
  } catch {
    // Column already exists.
  }
}

let seedJob: Promise<void> | null = null;

export async function ensureCrmSeed() {
  if (!seedJob) {
    seedJob = seedCrmOnce().catch((error) => {
      seedJob = null;
      throw error;
    });
  }
  await seedJob;
}

async function seedCrmOnce() {
  const db = prisma();
  await ensurePendingCrmSchema().catch(() => undefined);
  // Local .env points at Hostinger MySQL — legacy ALTER/ensure* sweeps + refreshCmsFiles
  // stall every cold start over the network. Migrations already own schema; opt in with
  // KPI_ENSURE_SCHEMA=1 when you intentionally need the old repair path.
  const runSchemaSweep = process.env.KPI_ENSURE_SCHEMA === "1";
  if (runSchemaSweep) {
    await ensureUsernameColumn().catch(() => undefined);
    await ensureAvatarColumn().catch(() => undefined);
  }
  const count = await db.stage.count();
  if (count === 0) {
    await db.stage.createMany({ data: STAGES.map((stage) => ({ ...stage })) });
  }
  const partnerDb = db as unknown as {
    commissionRule?: { count: () => Promise<number>; create: (args: { data: object }) => Promise<unknown> };
  };
  if (typeof partnerDb.commissionRule?.count === "function") {
    try {
      const rules = await partnerDb.commissionRule.count();
      if (rules === 0) {
        await partnerDb.commissionRule.create({
          data: { version: DEFAULT_RULE.version, payload: JSON.stringify(DEFAULT_RULE), active: true },
        });
      }
    } catch {
      // Partner tables are added in a later migration.
    }
  }
  await ensureAdminUser();
  if (process.env.NODE_ENV !== "production") {
    await ensureDemoLeads();
  }
  if (runSchemaSweep) {
    await ensureLeadArchiveColumn().catch(() => undefined);
    await ensureCmsSchema().catch(() => undefined);
    await ensureReservationOpsSchema().catch(() => undefined);
    await ensureB2bOpsSchema().catch(() => undefined);
    await ensureAdsOpsSchema().catch(() => undefined);
    await ensureMetaOpsSchema().catch(() => undefined);
    await ensureSeoOpsSchema().catch(() => undefined);
    await ensureHotelAiOpsSchema().catch(() => undefined);
    await ensureTrainingOpsSchema().catch(() => undefined);
    await ensureHotelMarketingOpsSchema().catch(() => undefined);
    await ensureSolutionsOpsSchema().catch(() => undefined);
    await refreshCmsFiles().catch(() => undefined);
  }
}

async function ensureDemoLeads() {
  const db = prisma();
  if ((await db.lead.count()) > 0) return;
  const stages = await db.stage.findMany({ orderBy: { sortOrder: "asc" } });
  const owner = await db.user.findFirst({ where: { role: { notIn: ["partner", "partners"] } } });
  const stage = (order: number) => stages.find((item) => item.sortOrder === order) ?? stages[0];
  if (!stage(1)) return;

  const samples = [
    {
      contactName: "กมลวรรณ ศรีสุข",
      businessName: "Baan Test Resort",
      location: "กะทู้ ภูเก็ต",
      phone: "0760001001",
      email: "gm@baantest.example",
      source: "website_form",
      formName: "hotel_performance_audit",
      services: '["Revenue Management"]',
      message: "Occupancy ช่วงโลว์ซีซั่นต่ำกว่าเป้า อยากให้ช่วยดูราคาและช่องทาง",
      stageOrder: 1,
    },
    {
      contactName: "สมชาย วัฒนา",
      businessName: "Northern Hill Hotel",
      location: "เมือง เชียงใหม่",
      phone: "0530002002",
      email: "owner@northernhill.example",
      source: "phone",
      formName: "manual",
      services: '["OTA / Distribution"]',
      message: "โทรเข้ามาเอง ต้องการให้ช่วยดูแล Booking.com และ Agoda",
      stageOrder: 3,
    },
    {
      contactName: "อริยา พงศ์เพ็ชร",
      businessName: "Coral Bay Villa",
      location: "เกาะสมุย",
      phone: "0770003003",
      email: "stay@coralbay.example",
      source: "line",
      formName: "manual",
      services: '["Marketing","Revenue Management"]',
      message: "ทัก LINE มาจากงานสมาคมโรงแรม อยากเพิ่มการจองตรง",
      stageOrder: 4,
    },
    {
      contactName: "James Carter",
      businessName: "Harbor View Inn",
      location: "เมือง กระบี่",
      phone: "0750004004",
      email: "james@harborview.example",
      source: "website_form",
      formName: "contact_enquiry",
      services: '["Hotel systems"]',
      message: "ต้องการทบทวน Channel Manager และเว็บจองตรง",
      stageOrder: 5,
    },
    {
      contactName: "นภา ตั้งตรง",
      businessName: "Lotus Garden Hostel",
      location: "ธนบุรี กรุงเทพฯ",
      phone: "020005005",
      email: "hello@lotusgarden.example",
      source: "event",
      formName: "manual",
      services: '["Training"]',
      message: "เจอกันที่งานอบรม อยากให้ทีมขายเข้าใจเรื่องราคา",
      stageOrder: 2,
    },
  ];

  for (const item of samples) {
    const chosen = stage(item.stageOrder);
    if (!chosen) continue;
    const due = new Date();
    due.setDate(due.getDate() + item.stageOrder);
    const lead = await db.lead.create({
      data: {
        stageId: chosen.id,
        ownerId: owner?.id,
        contactName: item.contactName,
        businessName: item.businessName,
        location: item.location,
        phone: item.phone,
        phoneNormalized: item.phone,
        email: item.email,
        services: item.services,
        source: item.source,
        formName: item.formName,
        message: item.message,
        nextActivityAt: due,
        estimatedValue: 45000 + item.stageOrder * 8000,
      },
    });
    await db.activity.create({
      data: {
        leadId: lead.id,
        ownerId: owner?.id,
        type: item.source === "website_form" ? "task" : "call",
        title: item.source === "website_form" ? "ตอบลีดจากเว็บ" : "ติดตามต่อ",
        dueAt: due,
        firstResponse: item.stageOrder === 1,
      },
    });
    await db.leadEvent.create({
      data: { leadId: lead.id, userId: owner?.id, type: "created", detail: "ตัวอย่างลีดสำหรับทดลอง CRM" },
    });
  }
}

export async function ensureAdminUser() {
  const db = prisma();
  await ensureUsernameColumn().catch(() => undefined);
  const hashed = hashSecret(ADMIN_PASSWORD);
  const existing = await db.user.findUnique({ where: { email: ADMIN_EMAIL } });
  if (existing) {
    const passwordOk = verifySecret(ADMIN_PASSWORD, existing.pinSalt, existing.pinHash);
    const nextRole =
      existing.role === "partner" || existing.role === "partners"
        ? "superadmin"
        : existing.role === "owner"
          ? "superadmin"
          : existing.role || "superadmin";
    const nextUsername = existing.username || ADMIN_USERNAME;
    const nextName = existing.name || "Isara";
    const alreadyReady =
      passwordOk &&
      existing.username === nextUsername &&
      existing.role === nextRole &&
      existing.name === nextName &&
      existing.failedAttempts === 0 &&
      !existing.lockedUntil;
    if (alreadyReady) return;
    await db.user.update({
      where: { id: existing.id },
      data: {
        name: nextName,
        username: nextUsername,
        role: nextRole,
        ...(passwordOk ? {} : { pinHash: hashed.hash, pinSalt: hashed.salt }),
        failedAttempts: 0,
        lockedUntil: null,
      },
    });
    return;
  }
  try {
    await db.user.create({
      data: {
        name: "Isara",
        email: ADMIN_EMAIL,
        username: ADMIN_USERNAME,
        phone: "66000000001",
        role: "superadmin",
        pinHash: hashed.hash,
        pinSalt: hashed.salt,
      },
    });
  } catch {
    const fallback = await db.user.findFirst({ where: { role: { notIn: ["partner", "partners"] } } });
    if (!fallback) throw new Error("admin_seed_failed");
    await db.user.update({
      where: { id: fallback.id },
      data: {
        email: ADMIN_EMAIL,
        username: ADMIN_USERNAME,
        name: fallback.name || "Isara",
        role: "superadmin",
        pinHash: hashed.hash,
        pinSalt: hashed.salt,
        failedAttempts: 0,
        lockedUntil: null,
      },
    });
  }
}
