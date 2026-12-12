"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ActivityFollowUpForm } from "@/components/crm/activities/ActivityFollowUpForm";
import {
  addDays,
  buildActivityMeta,
  filterActivityCards,
  formatThaiDateLong,
  kindFill,
  KIND_META,
  parseDay,
  parseKind,
  parseStatus,
  startOfDayBangkok,
  type ActivityCard,
  type ActivityDayFilter,
  type ActivityKindFilter,
  type ActivityStatusFilter,
} from "@/components/crm/activities/activity-types";
import { completeActivity, scheduleActivity } from "@/lib/crm/actions";
import { LeadsPageChrome } from "@/components/crm/leads/LeadsPageChrome";
import {
  CrmStatCardTop,
  type CrmHeadingIconName,
  type CrmHeadingTone,
} from "@/components/crm/ui/CrmHeading";
import "./activities-a.css";

function dayParts(offset: number, base: Date) {
  const date = addDays(base, offset);
  const weekday =
    offset === 0
      ? "วันนี้"
      : new Intl.DateTimeFormat("th-TH", {
          weekday: "short",
          timeZone: "Asia/Bangkok",
        }).format(date);
  const dateLabel = new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Bangkok",
  }).format(date);
  return { weekday, dateLabel };
}

function phoneHref(phone: string) {
  const digits = phone.replace(/[^\d+]/g, "");
  return digits ? `tel:${digits}` : "";
}

export function ActivitiesWorkspace({
  items,
  completedItems = [],
  staff = [],
}: {
  items: ActivityCard[];
  completedItems?: ActivityCard[];
  staff?: { id: string; name: string }[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [openFormId, setOpenFormId] = useState<string | null>(null);
  const [doneIds, setDoneIds] = useState<string[]>([]);
  const [sessionDone, setSessionDone] = useState<ActivityCard[]>([]);
  const [doneOpen, setDoneOpen] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorById, setErrorById] = useState<Record<string, string>>({});
  const [query, setQuery] = useState(searchParams.get("q") ?? "");

  const status = parseStatus(searchParams.get("status") ?? undefined);
  const day = parseDay(searchParams.get("day") ?? undefined);
  const kind = parseKind(searchParams.get("kind") ?? undefined);
  const urlQ = searchParams.get("q") ?? "";

  const openItems = useMemo(
    () => items.filter((item) => !doneIds.includes(item.id) && !item.completed),
    [doneIds, items],
  );
  const doneItems = useMemo(() => {
    const fromDb = completedItems.filter((item) => !sessionDone.some((row) => row.id === item.id));
    return [...sessionDone, ...fromDb];
  }, [completedItems, sessionDone]);
  const meta = useMemo(() => buildActivityMeta(openItems), [openItems]);
  const visible = useMemo(() => {
    if (status === "done") {
      const needle = query.trim().toLowerCase();
      return doneItems.filter((item) => {
        if (kind !== "all" && item.kind !== kind) return false;
        if (!needle) return true;
        const hay =
          `${item.title} ${item.detail} ${item.contactName} ${item.businessName} ${item.phone} ${item.kindLabel}`.toLowerCase();
        return hay.includes(needle);
      });
    }
    return filterActivityCards(openItems, { status, day, kind, q: query });
  }, [day, doneItems, kind, openItems, query, status]);

  const todayStart = startOfDayBangkok();
  const kindChips = useMemo(
    () => meta.byKind.filter((row) => row.count > 0),
    [meta.byKind],
  );

  useEffect(() => {
    setQuery(urlQ);
  }, [urlQ]);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      if (query.trim() === urlQ.trim()) return;
      pushFilters({ q: query });
    }, 300);
    return () => window.clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- debounce search only
  }, [query]);

  function hrefFor(patch: {
    status?: ActivityStatusFilter;
    day?: ActivityDayFilter;
    kind?: ActivityKindFilter;
    q?: string;
  }) {
    const next = new URLSearchParams();
    const nextStatus = patch.status ?? status;
    const nextDay = patch.day ?? day;
    const nextKind = patch.kind ?? kind;
    const nextQ = patch.q !== undefined ? patch.q : query;
    if (nextStatus !== "open") next.set("status", nextStatus);
    if (nextDay !== "all") next.set("day", nextDay);
    if (nextKind !== "all") next.set("kind", nextKind);
    if (nextQ.trim()) next.set("q", nextQ.trim());
    const value = next.toString();
    return value ? `/dashboard/activities?${value}` : "/dashboard/activities";
  }

  function pushFilters(patch: {
    status?: ActivityStatusFilter;
    day?: ActivityDayFilter;
    kind?: ActivityKindFilter;
    q?: string;
  }) {
    router.push(hrefFor(patch));
  }

  function markDoneLocal(item: ActivityCard, message: string) {
    setDoneIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
    setSessionDone((prev) => (prev.some((row) => row.id === item.id) ? prev : [item, ...prev]));
    setOpenFormId(null);
    setDoneOpen(true);
    setNotice(message);
  }

  function completeQuick(item: ActivityCard) {
    const payload = new FormData();
    payload.set("activityId", item.id);
    payload.set("outcome", "ทำเสร็จแล้ว");
    startTransition(async () => {
      try {
        await completeActivity(payload);
        markDoneLocal(item, `ทำเสร็จแล้ว: ${item.title}`);
      } catch {
        setErrorById((prev) => ({ ...prev, [item.id]: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง" }));
      }
    });
  }

  function completeWithForm(item: ActivityCard, formData: FormData) {
    const outcome = String(formData.get("outcome") ?? "").trim();
    const note = String(formData.get("note") ?? "").trim();
    const nextDate = String(formData.get("nextDate") ?? "").trim();
    const nextTime = String(formData.get("nextTime") ?? "").trim();
    const nextTitle = String(formData.get("nextTitle") ?? "นัดติดตามครั้งถัดไป").trim();
    if (!outcome) {
      setErrorById((prev) => ({ ...prev, [item.id]: "เลือกผลการติดต่อก่อนบันทึก" }));
      return;
    }
    const payload = new FormData();
    payload.set("activityId", item.id);
    payload.set("outcome", note ? `${outcome} — ${note}` : outcome);
    if (nextDate) {
      payload.set("nextDueAt", `${nextDate}T${nextTime || "09:00"}`);
      payload.set("nextTitle", nextTitle);
      payload.set("nextType", item.typeRaw || "call");
    }
    setErrorById((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
    startTransition(async () => {
      try {
        await completeActivity(payload);
        markDoneLocal(item, `บันทึกผลแล้ว: ${item.contactName} · ${outcome}`);
      } catch {
        setErrorById((prev) => ({ ...prev, [item.id]: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง" }));
      }
    });
  }

  function undoDone(item: ActivityCard) {
    const payload = new FormData();
    payload.set("leadId", item.leadId);
    payload.set("type", item.typeRaw || "task");
    payload.set("title", item.title);
    payload.set(
      "dueAt",
      item.dueAt ?? new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16),
    );
    startTransition(async () => {
      try {
        if (staff[0]?.id) payload.set("ownerId", staff[0].id);
        await scheduleActivity(payload);
        setDoneIds((prev) => prev.filter((id) => id !== item.id));
        setSessionDone((prev) => prev.filter((row) => row.id !== item.id));
        setNotice(`ยกเลิกแล้ว — งาน “${item.title}” กลับเข้าคิว`);
        router.refresh();
      } catch {
        setNotice("ยกเลิกไม่สำเร็จ ลองใหม่อีกครั้ง");
      }
    });
  }

  const specialSlots: {
    id: ActivityDayFilter;
    label: string;
    count: number;
    hasWork: boolean;
  }[] = [
    { id: "overdue", label: "เกินกำหนด", count: meta.overdue, hasWork: meta.overdue > 0 },
    { id: "anytime", label: "ไม่มีกำหนด", count: meta.anytime, hasWork: meta.anytime > 0 },
    { id: "all", label: "ทุกวัน", count: meta.open, hasWork: meta.open > 0 },
  ];

  const weekSlots = ([0, 1, 2, 3, 4, 5, 6] as const).map((offset) => {
    const parts = dayParts(offset, todayStart);
    return {
      id: String(offset) as ActivityDayFilter,
      weekday: parts.weekday,
      dateLabel: parts.dateLabel,
      count: meta.perDay[String(offset)]?.count ?? 0,
      hasWork: (meta.perDay[String(offset)]?.count ?? 0) > 0,
    };
  });
  const weekHasWork = weekSlots.some((slot) => slot.hasWork);
  const hasFilters = status !== "open" || day !== "all" || kind !== "all" || query.trim();

  return (
    <LeadsPageChrome
      heroVariant="activities"
      compact
      title="กิจกรรมที่ต้องทำ"
      description=""
      meta={
        <>
          {formatThaiDateLong()} · {meta.open} งานที่ต้องทำ · {meta.overdue} เกินกำหนด · {meta.today}{" "}
          วันนี้
        </>
      }
      notice={notice}
    >
      <div className="kpi-act-a">
        <section className="kpi-act-stats" aria-label="สรุปสถานะงาน — คลิกเพื่อกรอง">
          {(
            [
              {
                id: "open" as const,
                label: "เปิดอยู่",
                count: meta.open,
                hint: "คิวที่ยังไม่ปิด",
                tone: "open",
                icon: "list" as CrmHeadingIconName,
                iconTone: "sky" as CrmHeadingTone,
              },
              {
                id: "overdue" as const,
                label: "เกินกำหนด",
                count: meta.overdue,
                hint: "ต้องเคลียร์ก่อน",
                tone: "overdue",
                icon: "history" as CrmHeadingIconName,
                iconTone: "rose" as CrmHeadingTone,
              },
              {
                id: "today" as const,
                label: "วันนี้",
                count: meta.today,
                hint: "ถึงกำหนดวันนี้",
                tone: "today",
                icon: "calendar" as CrmHeadingIconName,
                iconTone: "amber" as CrmHeadingTone,
              },
              {
                id: "upcoming" as const,
                label: "กำลังจะถึง",
                count: meta.upcoming,
                hint: `ไม่มีกำหนด ${meta.anytime}`,
                tone: "upcoming",
                icon: "spark" as CrmHeadingIconName,
                iconTone: "violet" as CrmHeadingTone,
              },
              {
                id: "done" as const,
                label: "เสร็จแล้ว",
                count: doneItems.length,
                hint: "14 วันล่าสุด",
                tone: "open",
                icon: "check" as CrmHeadingIconName,
                iconTone: "brand" as CrmHeadingTone,
              },
            ] as const
          ).map((card) => (
            <button
              key={card.id}
              type="button"
              className={`kpi-act-stat is-${card.tone}${status === card.id ? " is-active" : ""}`}
              aria-pressed={status === card.id}
              onClick={() => pushFilters({ status: card.id, day: "all" })}
            >
              <CrmStatCardTop
                label={card.label}
                icon={card.icon}
                tone={card.iconTone}
                labelClassName="kpi-act-stat-label"
              />
              <strong className="kpi-act-stat-value num">{card.count}</strong>
              <span className="kpi-act-stat-hint">{card.hint}</span>
            </button>
          ))}
        </section>

        <section className="kpi-act-days" aria-label="แถบเวลา">
          <div className="kpi-act-days-special" role="group" aria-label="กลุ่มพิเศษ">
            {specialSlots.map((slot) => (
              <button
                key={slot.id}
                type="button"
                className={`kpi-act-day is-special${day === slot.id ? " is-active" : ""}${slot.hasWork ? " has-work" : ""}${slot.id === "all" ? " is-all" : ""}`}
                aria-pressed={day === slot.id}
                onClick={() =>
                  pushFilters({
                    day: slot.id,
                    status: slot.id === "all" ? status : "open",
                  })
                }
              >
                <span>{slot.label}</span>
                <strong className="num">{slot.count}</strong>
              </button>
            ))}
          </div>
          {weekHasWork ? (
            <div className="kpi-act-days-week" role="group" aria-label="สัปดาห์นี้">
              {weekSlots.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  className={`kpi-act-day is-week${day === slot.id ? " is-active" : ""}${slot.hasWork ? " has-work" : ""}${slot.id === "0" ? " is-today-slot" : ""}`}
                  aria-pressed={day === slot.id}
                  onClick={() => pushFilters({ day: slot.id, status: "open" })}
                >
                  <span className="kpi-act-day-weekday">{slot.weekday}</span>
                  <span className="kpi-act-day-date">{slot.dateLabel}</span>
                  <strong className="num">{slot.count}</strong>
                </button>
              ))}
            </div>
          ) : (
            <p className="kpi-act-days-week-empty">สัปดาห์นี้ยังไม่มีนัด — โฟกัสงานเกินกำหนดก่อน</p>
          )}
        </section>

        {kindChips.length > 0 ? (
          <section className="kpi-act-kinds" aria-label="ประเภทงาน">
            <button
              type="button"
              className={`kpi-act-kind-chip${kind === "all" ? " is-active" : ""}`}
              aria-pressed={kind === "all"}
              onClick={() => pushFilters({ kind: "all" })}
            >
              ทุกประเภท
            </button>
            {kindChips.map((row) => (
              <button
                key={row.id}
                type="button"
                className={`kpi-act-kind-chip${kind === row.id ? " is-active" : ""}`}
                style={{ ["--act-fill" as string]: kindFill(row.id) }}
                aria-pressed={kind === row.id}
                onClick={() => pushFilters({ kind: kind === row.id ? "all" : row.id })}
              >
                {row.label} <strong className="num">{row.count}</strong>
              </button>
            ))}
          </section>
        ) : null}

        <section className="kpi-act-filters" aria-label="ค้นหางาน">
          <div className="kpi-act-search-row">
            <label className="kpi-act-search">
              <span className="sr-only">ค้นหางาน</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="ค้นหาชื่อ โรงแรม เบอร์ หรือประเภทงาน"
                autoComplete="off"
              />
            </label>
            {hasFilters ? (
              <button
                type="button"
                className="kpi-leads-btn-secondary"
                onClick={() => {
                  setQuery("");
                  router.push("/dashboard/activities");
                }}
              >
                ล้างตัวกรอง
              </button>
            ) : null}
          </div>
          <p className="kpi-act-count">
            แสดง <strong className="num">{visible.length}</strong> จาก{" "}
            <strong className="num">{meta.open}</strong> งาน
            {kind !== "all" ? (
              <>
                {" "}
                · กรองประเภท <strong style={{ color: kindFill(kind) }}>{KIND_META[kind].label}</strong>
              </>
            ) : null}
          </p>
        </section>

        {visible.length === 0 ? (
          <section className="kpi-act-empty" aria-label="ไม่มีงานในตัวกรองนี้">
            <h2>ไม่มีงานในตัวกรองนี้</h2>
            <p>ลองเปลี่ยนวัน ประเภท หรือล้างตัวกรองเพื่อดูคิวทั้งหมด</p>
          </section>
        ) : (
          <section className="kpi-act-grid" aria-label="รายการงาน">
            {visible.map((item) => {
              const formOpen = openFormId === item.id;
              const callHref = item.phone ? phoneHref(item.phone) : "";
              const dueUrgent = item.dueBucket === "overdue" || item.dueBucket === "today";
              return (
                <article
                  key={item.id}
                  className={`kpi-act-card is-${item.dueBucket}${item.isOld ? " is-old" : ""}`}
                  style={{ ["--act-fill" as string]: kindFill(item.kind) }}
                >
                  <div className="kpi-act-card-pills">
                    <span className="kpi-act-pill is-kind">{item.kindLabel}</span>
                    <span className={`kpi-act-pill is-due is-${item.dueBucket}`}>{item.dueLabel}</span>
                  </div>

                  <h3 className="kpi-act-title">
                    <Link href={`/dashboard/leads/${item.leadId}`}>{item.contactName}</Link>
                  </h3>
                  <p className="kpi-act-business">{item.businessName}</p>
                  {item.phone ? (
                    <a className="kpi-act-phone" href={callHref}>
                      {item.phone}
                    </a>
                  ) : null}
                  <p className="kpi-act-task">
                    {item.title}
                    {item.detail ? ` · ${item.detail}` : ""}
                  </p>
                  <p className="kpi-act-meta-line">
                    ผู้ดูแล {item.ownerName} · {item.valueLabel}
                  </p>

                  <div className="kpi-act-card-footer">
                    {callHref && status !== "done" ? (
                      <a
                        className={`kpi-act-call-btn${dueUrgent ? " is-priority" : ""}`}
                        href={callHref}
                      >
                        โทร
                      </a>
                    ) : null}
                    {status === "done" ? (
                      <Link href={`/dashboard/leads/${item.leadId}`} className="kpi-leads-btn-secondary">
                        เปิดลีด
                      </Link>
                    ) : (
                      <>
                        <button
                          type="button"
                          className={`kpi-act-record-btn${formOpen ? " is-open" : ""}`}
                          aria-expanded={formOpen}
                          disabled={pending}
                          onClick={() => setOpenFormId(formOpen ? null : item.id)}
                        >
                          {formOpen ? "ปิดฟอร์ม" : "บันทึกผล"}
                        </button>
                        <button
                          type="button"
                          className="kpi-act-done-btn"
                          disabled={pending}
                          onClick={() => completeQuick(item)}
                        >
                          ทำเสร็จ
                        </button>
                      </>
                    )}
                  </div>
                  {status !== "done" && formOpen ? (
                    <ActivityFollowUpForm
                      defaultTitle={`ติดตาม${KIND_META[item.kind].label}`}
                      error={errorById[item.id]}
                      onCancel={() => setOpenFormId(null)}
                      onSubmit={(formData) => completeWithForm(item, formData)}
                    />
                  ) : null}
                  {status !== "done" && errorById[item.id] && !formOpen ? (
                    <p className="kpi-act-alert" role="alert">
                      {errorById[item.id]}
                    </p>
                  ) : null}
                </article>
              );
            })}
          </section>
        )}

        <section className="kpi-act-done">
          <button
            type="button"
            className="kpi-act-done-toggle"
            aria-expanded={doneOpen}
            onClick={() => setDoneOpen((prev) => !prev)}
          >
            เสร็จแล้ว <strong className="num">{doneItems.length}</strong> งาน
          </button>
          {doneOpen && doneItems.length > 0 ? (
            <ul className="kpi-act-done-list">
              {doneItems.map((item) => (
                <li key={item.id}>
                  <div>
                    <strong>{item.contactName}</strong>
                    <span>
                      {item.title} · {item.businessName} · {item.ownerName} · {item.dueLabel}
                    </span>
                  </div>
                  {sessionDone.some((row) => row.id === item.id) ? (
                    <button
                      type="button"
                      className="kpi-leads-btn-secondary"
                      disabled={pending}
                      onClick={() => undoDone(item)}
                    >
                      ยกเลิก
                    </button>
                  ) : (
                    <Link href={`/dashboard/leads/${item.leadId}`} className="kpi-leads-btn-secondary">
                      เปิดลีด
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      </div>
    </LeadsPageChrome>
  );
}
