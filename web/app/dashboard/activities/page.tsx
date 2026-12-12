import { Suspense } from "react";
import { ActivitiesWorkspace } from "@/components/crm/activities/ActivitiesWorkspace";
import {
  classifyDue,
  formatBaht,
  formatDueLabel,
  mapActivityKind,
  shortCode,
  thaiActivityDetail,
  thaiActivityTitle,
  type ActivityCard,
} from "@/components/crm/activities/activity-types";
import { KIND_META } from "@/components/crm/activities/activity-types";
import { requireUser } from "@/lib/crm/auth";
import { openActivities, recentCompletedActivities, staffDirectory } from "@/lib/crm/queries";

function toCard(
  item: Awaited<ReturnType<typeof openActivities>>[number],
  ownerName: Map<string, string>,
  now: Date,
  opts?: { completed?: boolean },
): ActivityCard {
  const due = opts?.completed
    ? { bucket: "anytime" as const, dayOffset: null as number | null }
    : classifyDue(item.dueAt, now);
  const kind = mapActivityKind(item.type, item.title);
  const ownerId = item.ownerId || item.lead.ownerId || "";
  const weekMs = 7 * 24 * 60 * 60 * 1000;
  return {
    id: item.id,
    leadId: item.lead.id,
    code: shortCode(item.id),
    kind,
    kindLabel: KIND_META[kind].label,
    title: thaiActivityTitle(item.type, item.title, item.lead.contactName),
    detail: thaiActivityDetail(item.notes, item.lead.stage?.nameTh || ""),
    contactName: item.lead.contactName,
    businessName: item.lead.businessName || item.lead.formName || "ไม่มีชื่อกิจการ",
    phone: item.lead.phone || "",
    ownerName: ownerName.get(ownerId) || "ยังไม่มอบหมาย",
    valueLabel: formatBaht(item.lead.estimatedValue),
    dueAt: item.dueAt ? item.dueAt.toISOString() : null,
    dueLabel: opts?.completed
      ? item.completedAt
        ? `เสร็จ ${formatDueLabel(item.completedAt, "anytime", now)}`
        : "เสร็จแล้ว"
      : formatDueLabel(item.dueAt, due.bucket, now),
    dueBucket: due.bucket,
    dayOffset: due.dayOffset,
    isOld:
      !opts?.completed &&
      due.bucket === "overdue" &&
      Boolean(item.dueAt) &&
      now.getTime() - item.dueAt.getTime() > weekMs,
    typeRaw: item.type,
    completed: Boolean(opts?.completed),
  };
}

export default async function ActivitiesPage() {
  await requireUser();
  const [rows, completedRows, staff] = await Promise.all([
    openActivities(),
    recentCompletedActivities(40),
    staffDirectory(),
  ]);
  const ownerName = new Map(staff.map((user) => [user.id, user.name || "ยังไม่มอบหมาย"]));
  const now = new Date();

  const items = rows.map((item) => toCard(item, ownerName, now));
  const completedItems = completedRows.map((item) => toCard(item, ownerName, now, { completed: true }));

  return (
    <Suspense fallback={<div className="kpi-act-a">กำลังโหลดกิจกรรม…</div>}>
      <ActivitiesWorkspace
        items={items}
        completedItems={completedItems}
        staff={staff.map((user) => ({ id: user.id, name: user.name }))}
      />
    </Suspense>
  );
}
