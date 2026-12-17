"use client";

import Link from "next/link";
import { Fragment, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  assignLeadOwner,
  changeLeadStage,
  scheduleActivity,
  setLeadArchiveQuiet,
  setLeadNextContact,
  updateLead,
  addNoteFromForm,
  deleteLeadFilterPreset,
  saveLeadFilterPreset,
} from "@/lib/crm/actions";
import {
  bangkokDueIso,
  formatLeadDay,
  formatLeadDueLabel,
  formatLeadValue,
  formatLeadWhen,
  leadDateInputValue,
  leadTimeInputValue,
  LEAD_PRIORITY_LABEL,
  leadPriorityLabel,
  stageToneClass,
  type LeadAllArchiveView,
  type LeadAllOwnerOption,
  type LeadAllPriorityFilter,
  type LeadAllRow,
  type LeadAllSort,
  type LeadAllStageOption,
  type LeadAllStatFilter,
} from "@/components/crm/leads/lead-all-types";
import {
  CrmSectionHeading,
  CrmStatCardTop,
  type CrmHeadingIconName,
  type CrmHeadingTone,
} from "@/components/crm/ui/CrmHeading";
import {
  IconExportCsv,
  IconExportExcel,
  IconExportPdf,
} from "@/components/crm/leads/LeadExportIcons";
import { LeadDueCalendar } from "@/components/crm/leads/LeadDueCalendar";
import "./lead-all-a.css";

function phoneHref(phone: string) {
  const digits = phone.replace(/[^\d+]/g, "");
  return digits ? `tel:${digits}` : "";
}

function leadSubMeta(lead: LeadAllRow, lockedSource: boolean) {
  const left = lockedSource
    ? lead.services.length
      ? lead.services.slice(0, 2).join(", ")
      : lead.businessType || "ยังไม่ระบุขอบเขต"
    : lead.sourceLabel;
  if (!lead.lastContactAt) return left;
  return `${left} · ${formatLeadWhen(lead.lastContactAt)}`;
}

const STAT_FILTER_LABEL: Record<Exclude<LeadAllStatFilter, "all">, string> = {
  overdue: "เกินกำหนด",
  dueToday: "ถึงกำหนดวันนี้",
  awaiting: "รอตอบกลับ",
  new: "ลีดใหม่",
};

function hrefLeads(next: {
  q?: string;
  origin?: string;
  stageId?: string;
  ownerId?: string;
  priority?: LeadAllPriorityFilter;
  tag?: string;
  archive?: LeadAllArchiveView;
  sort?: LeadAllSort;
  stat?: LeadAllStatFilter;
  view?: "channel" | "pending" | "";
  source?: string;
  scope?: string;
  reason?: string;
  service?: string;
  createdFrom?: string;
  createdTo?: string;
  minValue?: string;
  maxValue?: string;
  minKeys?: string;
  maxKeys?: string;
  followUp?: string;
}) {
  const params = new URLSearchParams();
  if (next.view === "channel") {
    params.set("view", "channel");
    if (next.source) params.set("source", next.source);
  } else if (next.view === "pending") {
    params.set("view", "pending");
    if (next.scope && next.scope !== "all") params.set("scope", next.scope);
    if (next.reason) params.set("reason", next.reason);
  } else if (next.origin) {
    params.set("origin", next.origin);
  }
  if (next.q?.trim()) params.set("q", next.q.trim());
  if (next.stageId) params.set("stageId", next.stageId);
  if (next.ownerId) params.set("ownerId", next.ownerId);
  if (next.priority && next.priority !== "all") params.set("priority", next.priority);
  if (next.tag?.trim()) params.set("tag", next.tag.trim());
  if (next.service?.trim()) params.set("service", next.service.trim());
  if (next.createdFrom?.trim()) params.set("createdFrom", next.createdFrom.trim());
  if (next.createdTo?.trim()) params.set("createdTo", next.createdTo.trim());
  if (next.minValue?.trim()) params.set("minValue", next.minValue.trim());
  if (next.maxValue?.trim()) params.set("maxValue", next.maxValue.trim());
  if (next.minKeys?.trim()) params.set("minKeys", next.minKeys.trim());
  if (next.maxKeys?.trim()) params.set("maxKeys", next.maxKeys.trim());
  if (next.followUp?.trim()) params.set("followUp", next.followUp.trim());
  if (next.view !== "pending" && next.archive && next.archive !== "active") {
    params.set("archive", next.archive);
  }
  if (next.sort && next.sort !== "urgent") params.set("sort", next.sort);
  if (next.view !== "pending" && next.stat && next.stat !== "all") params.set("stat", next.stat);
  const value = params.toString();
  return value ? `/dashboard/leads?${value}` : "/dashboard/leads";
}

function IconAlert() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 9v4m0 4h.01M10.3 4.3 2.6 18a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconChevron() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function LeadAllWorkspace({
  leads: initialLeads,
  stages,
  owners,
  counts,
  kpi,
  q: initialQ,
  origin: initialOrigin,
  stageId: initialStageId,
  ownerId: initialOwnerId,
  priority: initialPriority = "all",
  tag: initialTag = "",
  archive,
  sort: initialSort,
  stat: initialStat,
  roomSummary,
  lockedOrigin = false,
  channelView = false,
  lockedSource = "",
  lockedSourceLabel = "",
  leaveChannelHref = "/dashboard/leads?view=channel",
  listHeading = "รายชื่อลีด",
  hideKpi = false,
  pendingView = false,
  pendingScope = "all",
  pendingReason = "",
  pendingReasonLabel = "",
  pendingScopeLabel = "",
  clearReasonHref = "",
  service: initialService = "",
  createdFrom: initialCreatedFrom = "",
  createdTo: initialCreatedTo = "",
  minValue: initialMinValue = "",
  maxValue: initialMaxValue = "",
  minKeys: initialMinKeys = "",
  maxKeys: initialMaxKeys = "",
  followUp: initialFollowUp = "",
  presets = [],
}: {
  leads: LeadAllRow[];
  stages: LeadAllStageOption[];
  owners: LeadAllOwnerOption[];
  counts: { active: number; archived: number; all: number };
  kpi: { overdue: number; dueToday: number; awaiting: number; new: number };
  q: string;
  origin: "" | "web" | "manual";
  stageId: string;
  priority?: LeadAllPriorityFilter;
  tag?: string;
  roomSummary?: { sum: number; avg: number; counted: number };
  ownerId: string;
  archive: LeadAllArchiveView;
  sort: LeadAllSort;
  stat: LeadAllStatFilter;
  lockedOrigin?: boolean;
  /** Channel breakdown mode (`?view=channel`). */
  channelView?: boolean;
  /** Concrete CRM source key when a channel card is selected. */
  lockedSource?: string;
  lockedSourceLabel?: string;
  leaveChannelHref?: string;
  listHeading?: string;
  /** Hide system KPI cards (pending worklist uses reason cards instead). */
  hideKpi?: boolean;
  pendingView?: boolean;
  pendingScope?: string;
  pendingReason?: string;
  pendingReasonLabel?: string;
  pendingScopeLabel?: string;
  clearReasonHref?: string;
  service?: string;
  createdFrom?: string;
  createdTo?: string;
  minValue?: string;
  maxValue?: string;
  minKeys?: string;
  maxKeys?: string;
  followUp?: string;
  presets?: { id: string; name: string; query: string }[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQ);
  const [origin, setOrigin] = useState(initialOrigin);
  const [stageId, setStageId] = useState(initialStageId);
  const [ownerId, setOwnerId] = useState(initialOwnerId);
  const [priority, setPriority] = useState<LeadAllPriorityFilter>(initialPriority);
  const [tag, setTag] = useState(initialTag);
  const [sort, setSort] = useState(initialSort);
  const [stat, setStat] = useState(initialStat);
  const [service, setService] = useState(initialService);
  const [createdFrom, setCreatedFrom] = useState(initialCreatedFrom);
  const [createdTo, setCreatedTo] = useState(initialCreatedTo);
  const [minValue, setMinValue] = useState(initialMinValue);
  const [maxValue, setMaxValue] = useState(initialMaxValue);
  const [minKeys, setMinKeys] = useState(initialMinKeys);
  const [maxKeys, setMaxKeys] = useState(initialMaxKeys);
  const [followUp, setFollowUp] = useState(initialFollowUp);
  const [presetName, setPresetName] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(
    Boolean(
      initialService ||
        initialCreatedFrom ||
        initialCreatedTo ||
        initialMinValue ||
        initialMaxValue ||
        initialMinKeys ||
        initialMaxKeys ||
        initialFollowUp,
    ),
  );
  const [openId, setOpenId] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [bulkStageId, setBulkStageId] = useState("");
  const [bulkOwnerId, setBulkOwnerId] = useState("");

  useEffect(() => {
    setQuery(initialQ);
    setOrigin(initialOrigin);
    setStageId(initialStageId);
    setOwnerId(initialOwnerId);
    setPriority(initialPriority);
    setTag(initialTag);
    setSort(initialSort);
    setStat(initialStat);
    setSelected([]);
  }, [
    initialQ,
    initialOrigin,
    initialStageId,
    initialOwnerId,
    initialPriority,
    initialTag,
    initialSort,
    initialStat,
    archive,
    lockedSource,
  ]);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      if (query.trim() === initialQ.trim()) return;
      pushState({ q: query });
    }, 300);
    return () => window.clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- debounce search only
  }, [query]);

  const scopedLeads = useMemo(() => {
    if (lockedSource) return initialLeads.filter((lead) => lead.source === lockedSource);
    if (channelView) return initialLeads;
    return initialLeads;
  }, [channelView, initialLeads, lockedSource]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const tagNeedle = tag.trim().toLowerCase();
    let rows = scopedLeads.filter((lead) => {
      if (!channelView && !lockedSource) {
        if (origin === "web" && lead.origin !== "web") return false;
        if (origin === "manual" && lead.origin !== "manual") return false;
      }
      if (stageId && lead.stageId !== stageId) return false;
      if (ownerId && lead.ownerId !== ownerId) return false;
      if (priority !== "all" && (lead.priority || "normal") !== priority) return false;
      if (tagNeedle && !lead.tags.some((item) => item.toLowerCase().includes(tagNeedle))) return false;
      if (stat !== "all") {
        if (stat === "overdue" && lead.status !== "overdue") return false;
        if (stat === "dueToday" && lead.status !== "dueToday") return false;
        if (stat === "awaiting" && lead.status !== "awaiting") return false;
        if (stat === "new" && lead.status !== "new") return false;
      }
      if (!needle) return true;
      const hay =
        `${lead.contactName} ${lead.businessName} ${lead.phone} ${lead.email} ${lead.sourceLabel} ${lead.services.join(" ")} ${lead.tags.join(" ")} ${lead.decisionMaker} ${lead.needs} ${lead.priority} ${lead.id}`.toLowerCase();
      return hay.includes(needle);
    });

    rows = [...rows].sort((a, b) => {
      if (sort === "value") {
        return (b.estimatedValue ?? 0) - (a.estimatedValue ?? 0);
      }
      if (sort === "updated") {
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      }
      const rank = (lead: LeadAllRow) => {
        if (lead.status === "overdue") return 0;
        if (lead.status === "dueToday") return 1;
        if (lead.status === "awaiting") return 2;
        if (lead.status === "new") return 3;
        const due = lead.nextActivityAt ? new Date(lead.nextActivityAt).getTime() : Number.POSITIVE_INFINITY;
        return 10 + due / 1e13;
      };
      const diff = rank(a) - rank(b);
      if (diff !== 0) return diff;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
    return rows;
  }, [channelView, lockedSource, origin, ownerId, priority, query, scopedLeads, sort, stageId, stat, tag]);

  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const allVisibleSelected =
    filtered.length > 0 && filtered.every((lead) => selectedSet.has(lead.id));

  function pushState(patch: Partial<{
    q: string;
    origin: "" | "web" | "manual";
    stageId: string;
    ownerId: string;
    priority: LeadAllPriorityFilter;
    tag: string;
    archive: LeadAllArchiveView;
    sort: LeadAllSort;
    stat: LeadAllStatFilter;
    service: string;
    createdFrom: string;
    createdTo: string;
    minValue: string;
    maxValue: string;
    minKeys: string;
    maxKeys: string;
    followUp: string;
  }>) {
    const next = {
      q: patch.q ?? query,
      origin: lockedOrigin || channelView ? initialOrigin : (patch.origin ?? origin),
      stageId: patch.stageId ?? stageId,
      ownerId: patch.ownerId ?? ownerId,
      priority: patch.priority ?? priority,
      tag: patch.tag ?? tag,
      archive: patch.archive ?? archive,
      sort: patch.sort ?? sort,
      stat: patch.stat ?? stat,
      service: patch.service ?? service,
      createdFrom: patch.createdFrom ?? createdFrom,
      createdTo: patch.createdTo ?? createdTo,
      minValue: patch.minValue ?? minValue,
      maxValue: patch.maxValue ?? maxValue,
      minKeys: patch.minKeys ?? minKeys,
      maxKeys: patch.maxKeys ?? maxKeys,
      followUp: patch.followUp ?? followUp,
    };
    if (patch.origin !== undefined && !channelView && !lockedOrigin) setOrigin(next.origin);
    if (patch.stageId !== undefined) setStageId(next.stageId);
    if (patch.ownerId !== undefined) setOwnerId(next.ownerId);
    if (patch.priority !== undefined) setPriority(next.priority);
    if (patch.tag !== undefined) setTag(next.tag);
    if (patch.sort !== undefined) setSort(next.sort);
    if (patch.stat !== undefined) setStat(next.stat);
    if (patch.service !== undefined) setService(next.service);
    if (patch.createdFrom !== undefined) setCreatedFrom(next.createdFrom);
    if (patch.createdTo !== undefined) setCreatedTo(next.createdTo);
    if (patch.minValue !== undefined) setMinValue(next.minValue);
    if (patch.maxValue !== undefined) setMaxValue(next.maxValue);
    if (patch.minKeys !== undefined) setMinKeys(next.minKeys);
    if (patch.maxKeys !== undefined) setMaxKeys(next.maxKeys);
    if (patch.followUp !== undefined) setFollowUp(next.followUp);
    router.push(
      hrefLeads({
        q: next.q,
        origin: channelView || pendingView ? undefined : next.origin || undefined,
        stageId: next.stageId || undefined,
        ownerId: next.ownerId || undefined,
        priority: next.priority,
        tag: next.tag || undefined,
        archive: pendingView ? "active" : next.archive,
        sort: next.sort,
        stat: pendingView ? "all" : next.stat,
        view: pendingView ? "pending" : channelView ? "channel" : "",
        source: channelView ? lockedSource || undefined : undefined,
        scope: pendingView ? pendingScope : undefined,
        reason: pendingView ? pendingReason || undefined : undefined,
        service: next.service || undefined,
        createdFrom: next.createdFrom || undefined,
        createdTo: next.createdTo || undefined,
        minValue: next.minValue || undefined,
        maxValue: next.maxValue || undefined,
        minKeys: next.minKeys || undefined,
        maxKeys: next.maxKeys || undefined,
        followUp: next.followUp || undefined,
      }),
    );
  }

  function exportHref(format: "csv" | "excel" | "pdf" = "csv") {
    const href = hrefLeads({
      q: query,
      origin: channelView || pendingView ? undefined : origin || undefined,
      stageId: stageId || undefined,
      ownerId: ownerId || undefined,
      priority,
      tag: tag || undefined,
      archive: pendingView ? "active" : archive,
      sort,
      stat: pendingView ? "all" : stat,
      view: pendingView ? "pending" : channelView ? "channel" : "",
      source: channelView ? lockedSource || undefined : undefined,
      service: service || undefined,
      createdFrom: createdFrom || undefined,
      createdTo: createdTo || undefined,
      minValue: minValue || undefined,
      maxValue: maxValue || undefined,
      minKeys: minKeys || undefined,
      maxKeys: maxKeys || undefined,
      followUp: followUp || undefined,
    });
    const qs = href.includes("?") ? href.slice(href.indexOf("?") + 1) : "";
    return `/api/crm/leads/export?format=${format}${qs ? `&${qs}` : ""}`;
  }

  function currentQueryString() {
    const href = hrefLeads({
      q: query,
      origin: channelView || pendingView ? undefined : origin || undefined,
      stageId: stageId || undefined,
      ownerId: ownerId || undefined,
      priority,
      tag: tag || undefined,
      archive: pendingView ? "active" : archive,
      sort,
      stat: pendingView ? "all" : stat,
      view: pendingView ? "pending" : channelView ? "channel" : "",
      source: channelView ? lockedSource || undefined : undefined,
      service: service || undefined,
      createdFrom: createdFrom || undefined,
      createdTo: createdTo || undefined,
      minValue: minValue || undefined,
      maxValue: maxValue || undefined,
      minKeys: minKeys || undefined,
      maxKeys: maxKeys || undefined,
      followUp: followUp || undefined,
    });
    return href.includes("?") ? href.slice(href.indexOf("?") + 1) : "";
  }

  function clearFilters() {
    setQuery("");
    setOrigin(lockedOrigin || channelView || pendingView ? initialOrigin : "");
    setStageId("");
    setOwnerId("");
    setPriority("all");
    setTag("");
    setSort("urgent");
    setStat("all");
    if (pendingView) {
      router.push("/dashboard/leads?view=pending");
      return;
    }
    if (channelView) {
      router.push(leaveChannelHref);
      return;
    }
    if (lockedOrigin) {
      router.push("/dashboard/leads");
      return;
    }
    router.push(
      hrefLeads({
        archive: "active",
      }),
    );
  }

  function clearSearchAndArchive() {
    setQuery("");
    setStat("all");
    router.push(
      hrefLeads({
        origin: channelView || pendingView ? undefined : lockedOrigin ? initialOrigin || undefined : undefined,
        stageId: stageId || undefined,
        ownerId: ownerId || undefined,
        sort,
        archive: pendingView ? "active" : archive,
        view: pendingView ? "pending" : channelView ? "channel" : "",
        source: channelView ? lockedSource || undefined : undefined,
        scope: pendingView ? pendingScope : undefined,
        reason: pendingView ? pendingReason || undefined : undefined,
      }),
    );
  }

  function toggleSelect(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  function toggleSelectAll() {
    if (allVisibleSelected) {
      setSelected((prev) => prev.filter((id) => !filtered.some((lead) => lead.id === id)));
      return;
    }
    setSelected((prev) => Array.from(new Set([...prev, ...filtered.map((lead) => lead.id)])));
  }

  function nextStageFor(lead: LeadAllRow) {
    const current = stages.find((stage) => stage.id === lead.stageId);
    if (!current || current.isWon || current.isLost) return null;
    const candidates = stages
      .filter((stage) => !stage.isLost && stage.sortOrder > current.sortOrder)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    return candidates[0] ?? null;
  }

  function runAction(label: string, work: () => Promise<void>) {
    setError(null);
    startTransition(() => {
      void (async () => {
        try {
          await work();
          setNotice(label);
          router.refresh();
        } catch {
          setError("บันทึกไม่สำเร็จ ลองอีกครั้ง");
        }
      })();
    });
  }

  function advanceLead(lead: LeadAllRow) {
    const next = nextStageFor(lead);
    if (!next) return;
    const fd = new FormData();
    fd.set("leadId", lead.id);
    fd.set("stageId", next.id);
    runAction(`เลื่อนขั้น “${lead.contactName}” → ${next.nameTh}`, async () => {
      await changeLeadStage(fd);
    });
  }

  function moveLead(leadId: string, nextStageId: string, contactName: string) {
    if (!nextStageId) return;
    const stage = stages.find((item) => item.id === nextStageId);
    const fd = new FormData();
    fd.set("leadId", leadId);
    fd.set("stageId", nextStageId);
    runAction(`ย้ายขั้น “${contactName}” → ${stage?.nameTh ?? "ขั้นใหม่"}`, async () => {
      await changeLeadStage(fd);
    });
  }

  function assignLead(leadId: string, nextOwnerId: string, contactName: string) {
    const fd = new FormData();
    fd.set("leadId", leadId);
    fd.set("ownerId", nextOwnerId);
    const ownerName = owners.find((item) => item.id === nextOwnerId)?.name;
    runAction(
      nextOwnerId ? `มอบหมาย “${contactName}” ให้ ${ownerName}` : `เอาผู้ดูแลออกจาก “${contactName}”`,
      async () => {
        await assignLeadOwner(fd);
      },
    );
  }

  function archiveLead(leadId: string, archived: boolean, contactName: string) {
    const fd = new FormData();
    fd.set("leadId", leadId);
    fd.set("archived", archived ? "1" : "0");
    runAction(
      archived ? `เก็บ “${contactName}” ออกจากรายการหลักแล้ว` : `คืนค่า “${contactName}” แล้ว`,
      async () => {
        await setLeadArchiveQuiet(fd);
      },
    );
    setConfirmDeleteId(null);
    setOpenId(null);
  }

  function saveEdit(lead: LeadAllRow, formData: FormData) {
    formData.set("leadId", lead.id);
    formData.set("businessName", lead.businessName);
    formData.set("businessType", lead.businessType);
    formData.set("email", lead.email);
    formData.set("location", lead.location);
    formData.set("website", lead.website);
    formData.set("ownerId", lead.ownerId ?? "");
    formData.set("message", lead.message);
    formData.set("priority", lead.priority || "normal");
    formData.set("tagsText", lead.tags.join(", "));
    formData.set("decisionMaker", lead.decisionMaker || "");
    formData.set("needs", lead.needs || "");
    if (lead.roomCount != null) formData.set("roomCount", String(lead.roomCount));
    if (lead.roomKeys != null) formData.set("roomKeys", String(lead.roomKeys));
    for (const service of lead.services) {
      formData.append("services", service);
    }
    runAction(`อัปเดตข้อมูล “${lead.contactName}” แล้ว`, async () => {
      await updateLead(formData);
      setEditingId(null);
    });
  }

  function scheduleNextContact(lead: LeadAllRow, dateValue: string) {
    const dueAt = bangkokDueIso(dateValue, leadTimeInputValue(lead.nextActivityAt));
    if (!dueAt || lead.archivedAt) return;
    if (leadDateInputValue(lead.nextActivityAt) === dateValue) return;
    const fd = new FormData();
    fd.set("leadId", lead.id);
    fd.set("dueAt", dueAt);
    runAction(`ตั้งนัดถัดไป “${lead.contactName}” แล้ว`, async () => {
      await setLeadNextContact(fd);
    });
  }

  function renderDuePicker(lead: LeadAllRow) {
    const archived = Boolean(lead.archivedAt);
    return (
      <LeadDueCalendar
        className="kpi-lead-all-due-pick"
        value={leadDateInputValue(lead.nextActivityAt)}
        disabled={pending || archived}
        aria-label={`เลือกวันนัดถัดไปของ ${lead.contactName}`}
        onChange={(dateValue) => scheduleNextContact(lead, dateValue)}
      />
    );
  }

  function saveFollowUp(lead: LeadAllRow, formData: FormData) {
    const note = String(formData.get("note") ?? "").trim();
    const nextDate = String(formData.get("nextDate") ?? "");
    const nextTime = String(formData.get("nextTime") ?? "09:00");
    const title = String(formData.get("nextTitle") ?? "ติดตามผล").trim() || "ติดตามผล";

    runAction(`บันทึกผลการติดต่อ “${lead.contactName}” แล้ว`, async () => {
      if (note) {
        const noteFd = new FormData();
        noteFd.set("leadId", lead.id);
        noteFd.set("note", note);
        await addNoteFromForm(noteFd);
      }
      if (nextDate) {
        const actFd = new FormData();
        actFd.set("leadId", lead.id);
        actFd.set("type", "call");
        actFd.set("title", title);
        actFd.set("dueAt", new Date(`${nextDate}T${nextTime || "09:00"}:00`).toISOString());
        actFd.set("notes", note);
        if (lead.ownerId) actFd.set("ownerId", lead.ownerId);
        await scheduleActivity(actFd);
      }
    });
  }

  function bulkArchive() {
    const ids = [...selected];
    if (!ids.length) return;
    runAction(`เก็บ ${ids.length} รายการแล้ว`, async () => {
      for (const id of ids) {
        const fd = new FormData();
        fd.set("leadId", id);
        fd.set("archived", "1");
        await setLeadArchiveQuiet(fd);
      }
      setSelected([]);
    });
  }

  function bulkAssign() {
    const ids = [...selected];
    if (!ids.length || !bulkOwnerId) return;
    const ownerName = owners.find((item) => item.id === bulkOwnerId)?.name ?? "ผู้ดูแล";
    runAction(`มอบหมาย ${ids.length} รายการให้ ${ownerName}`, async () => {
      for (const id of ids) {
        const fd = new FormData();
        fd.set("leadId", id);
        fd.set("ownerId", bulkOwnerId);
        await assignLeadOwner(fd);
      }
      setSelected([]);
      setBulkOwnerId("");
    });
  }

  function bulkMove() {
    const ids = [...selected];
    if (!ids.length || !bulkStageId) return;
    const stageName = stages.find((item) => item.id === bulkStageId)?.nameTh ?? "ขั้นใหม่";
    runAction(`ย้าย ${ids.length} รายการไปขั้น ${stageName}`, async () => {
      for (const id of ids) {
        const fd = new FormData();
        fd.set("leadId", id);
        fd.set("stageId", bulkStageId);
        await changeLeadStage(fd);
      }
      setSelected([]);
      setBulkStageId("");
    });
  }

  const hasExtraFilters = Boolean(
    query.trim() ||
      stageId ||
      ownerId ||
      priority !== "all" ||
      tag.trim() ||
      sort !== "urgent" ||
      (!pendingView && stat !== "all") ||
      (pendingView && (pendingReason || pendingScope !== "all")) ||
      Boolean(lockedSource),
  );

  const emptyBecauseSearch = Boolean(
    query.trim() ||
      stat !== "all" ||
      stageId ||
      ownerId ||
      priority !== "all" ||
      tag.trim(),
  );

  function renderInline(lead: LeadAllRow) {
    const next = nextStageFor(lead);
    const archived = Boolean(lead.archivedAt);
    return (
      <div className="kpi-lead-all-inline">
        <div className="kpi-lead-all-inline-card">
          <h3>รายละเอียดลีด</h3>
          <dl className="kpi-lead-all-dl">
            <div>
              <dt>รหัส</dt>
              <dd>{lead.id.slice(0, 10)}…</dd>
            </div>
            <div>
              <dt>ช่องทาง</dt>
              <dd>{lead.sourceLabel}</dd>
            </div>
            <div>
              <dt>ติดต่อล่าสุด</dt>
              <dd>{formatLeadWhen(lead.lastContactAt)}</dd>
            </div>
            <div>
              <dt>ขอบเขตงาน</dt>
              <dd>{lead.services.length ? lead.services.join(", ") : lead.businessType || "—"}</dd>
            </div>
            <div>
              <dt>ความเร่งด่วน</dt>
              <dd>{leadPriorityLabel(lead.priority)}</dd>
            </div>
            <div>
              <dt>จำนวนห้อง</dt>
              <dd>
                {lead.roomCount != null && lead.roomCount > 0
                  ? `${lead.roomCount}${lead.roomKeys != null ? ` · ${lead.roomKeys} กุญแจ` : ""}`
                  : "—"}
              </dd>
            </div>
            {lead.tags.length ? (
              <div>
                <dt>แท็ก</dt>
                <dd>{lead.tags.join(", ")}</dd>
              </div>
            ) : null}
          </dl>

          <div className="kpi-lead-all-inline-actions">
            <h3>การดำเนินการลีด</h3>
            <label className="kpi-lead-all-field">
              ย้ายขั้น
              <select
                defaultValue={lead.stageId}
                disabled={pending || archived}
                onChange={(event) => moveLead(lead.id, event.target.value, lead.contactName)}
              >
                {stages
                  .filter((stage) => !stage.isLost || stage.id === lead.stageId)
                  .map((stage) => (
                    <option key={stage.id} value={stage.id}>
                      {stage.nameTh}
                    </option>
                  ))}
              </select>
            </label>
            <label className="kpi-lead-all-field">
              มอบหมายให้
              <select
                defaultValue={lead.ownerId ?? ""}
                disabled={pending || archived}
                onChange={(event) => assignLead(lead.id, event.target.value, lead.contactName)}
              >
                <option value="">ยังไม่กำหนด</option>
                {owners.map((owner) => (
                  <option key={owner.id} value={owner.id}>
                    {owner.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="kpi-lead-all-inline-btns">
              <button
                type="button"
                className="kpi-lead-all-action-btn is-advance"
                disabled={!next || pending || archived}
                onClick={() => advanceLead(lead)}
              >
                เลื่อนขั้นถัดไป
              </button>
              <button
                type="button"
                className={`kpi-lead-all-action-btn is-edit${editingId === lead.id ? " is-open" : ""}`}
                aria-expanded={editingId === lead.id}
                onClick={() => setEditingId(editingId === lead.id ? null : lead.id)}
              >
                {editingId === lead.id ? "ปิดฟอร์มแก้ไข" : "แก้ไขข้อมูลสั้น"}
              </button>
              <Link href={`/dashboard/leads/${lead.id}`} className="kpi-lead-all-action-btn is-detail">
                เปิดหน้ารายละเอียด
              </Link>
            </div>

            {editingId === lead.id ? (
              <form
                className="kpi-lead-all-edit-grid"
                onSubmit={(event) => {
                  event.preventDefault();
                  saveEdit(lead, new FormData(event.currentTarget));
                }}
              >
                <label className="kpi-lead-all-field">
                  ผู้ติดต่อ
                  <input name="contactName" defaultValue={lead.contactName} required />
                </label>
                <label className="kpi-lead-all-field">
                  เบอร์โทร
                  <input name="phone" defaultValue={lead.phone} />
                </label>
                <label className="kpi-lead-all-field">
                  มูลค่าโดยประมาณ
                  <input
                    name="estimatedValue"
                    type="number"
                    min={0}
                    step={1000}
                    defaultValue={lead.estimatedValue && lead.estimatedValue > 0 ? lead.estimatedValue : ""}
                    placeholder="ว่าง = ยังไม่ประเมิน"
                  />
                </label>
                <div className="kpi-lead-all-inline-btns">
                  <button type="submit" className="kpi-leads-btn-primary" disabled={pending}>
                    บันทึกแก้ไข
                  </button>
                  <button
                    type="button"
                    className="kpi-leads-btn-secondary"
                    onClick={() => setEditingId(null)}
                  >
                    ยกเลิก
                  </button>
                </div>
              </form>
            ) : null}
          </div>
        </div>

        <div className="kpi-lead-all-inline-card">
          <h3>บันทึกผลการติดต่อ</h3>
          <form
            className="kpi-lead-all-edit-grid"
            onSubmit={(event) => {
              event.preventDefault();
              saveFollowUp(lead, new FormData(event.currentTarget));
              event.currentTarget.reset();
            }}
          >
            <label className="kpi-lead-all-field">
              หมายเหตุสั้น ๆ
              <textarea name="note" rows={2} placeholder="สรุปสาย/แชท" disabled={archived || pending} />
            </label>
            <label className="kpi-lead-all-field">
              นัดครั้งถัดไป
              <LeadDueCalendar
                name="nextDate"
                disabled={archived || pending}
                aria-label={`เลือกวันนัดครั้งถัดไปของ ${lead.contactName}`}
              />
            </label>
            <label className="kpi-lead-all-field">
              เวลา
              <input name="nextTime" type="time" defaultValue="09:00" disabled={archived || pending} />
            </label>
            <label className="kpi-lead-all-field">
              ชื่อนัด
              <input name="nextTitle" defaultValue="ติดตามผล" disabled={archived || pending} />
            </label>
            <div className="kpi-lead-all-inline-btns">
              <button type="submit" className="kpi-lead-all-action-btn is-advance" disabled={archived || pending}>
                บันทึกผล
              </button>
            </div>
          </form>

          <div className="kpi-lead-all-danger-zone">
            <h3>เก็บ / คืนค่า</h3>
            {archived ? (
              <button
                type="button"
                className="kpi-lead-all-action-btn is-restore"
                disabled={pending}
                onClick={() => archiveLead(lead.id, false, lead.contactName)}
              >
                คืนค่าลีดนี้
              </button>
            ) : (
              <button
                type="button"
                className="kpi-lead-all-action-btn is-archive"
                disabled={pending}
                onClick={() => archiveLead(lead.id, true, lead.contactName)}
              >
                เก็บออกจากรายการหลัก
              </button>
            )}

            {!archived ? (
              confirmDeleteId === lead.id ? (
                <div className="kpi-lead-all-confirm" role="status">
                  <p>
                    ยืนยันอีกครั้ง: เก็บ “{lead.contactName}” ออกจากรายการหลัก?
                    เรียกคืนได้จากแท็บเก็บแล้ว
                  </p>
                  <div className="kpi-lead-all-inline-btns">
                    <button
                      type="button"
                      className="kpi-lead-all-action-btn is-delete"
                      disabled={pending}
                      onClick={() => archiveLead(lead.id, true, lead.contactName)}
                    >
                      ยืนยันเก็บ/ลบออกจากรายการ
                    </button>
                    <button
                      type="button"
                      className="kpi-lead-all-action-btn is-detail"
                      onClick={() => setConfirmDeleteId(null)}
                    >
                      ยกเลิก
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  className="kpi-lead-all-action-btn is-delete"
                  disabled={pending}
                  onClick={() => setConfirmDeleteId(lead.id)}
                >
                  ลบออกจากรายการหลัก…
                </button>
              )
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  function rowMeta(lead: LeadAllRow) {
    const stage = stages.find((item) => item.id === lead.stageId);
    const tone = stage
      ? stageToneClass(stage)
      : stageToneClass({ sortOrder: lead.stageIndex, isWon: lead.isWon, isLost: lead.isLost });
    const overdue = lead.status === "overdue";
    return { stage, tone, overdue };
  }

  return (
    <div className={`kpi-lead-all${pending ? " is-pending" : ""}`}>
      {(notice || error) && (
        <div
          className={`kpi-lead-all-notice${error ? " is-error" : ""}`}
          role={error ? "alert" : "status"}
          aria-live="polite"
        >
          {error || notice}
        </div>
      )}

      {!hideKpi ? (
        <section className="kpi-lead-all-stats" aria-label="สถิติลีด — คลิกเพื่อกรอง">
          {(
            [
              {
                id: "overdue" as const,
                label: "เกินกำหนด",
                value: kpi.overdue,
                hint: "นัดติดต่อค้าง",
                tone: "rose",
                icon: "history" as CrmHeadingIconName,
                iconTone: "rose" as CrmHeadingTone,
              },
              {
                id: "dueToday" as const,
                label: "ถึงกำหนดวันนี้",
                value: kpi.dueToday,
                hint: "ต้องติดตามวันนี้",
                tone: "amber",
                icon: "calendar" as CrmHeadingIconName,
                iconTone: "amber" as CrmHeadingTone,
              },
              {
                id: "awaiting" as const,
                label: "รอตอบกลับ",
                value: kpi.awaiting,
                hint: "ยังไม่มีนัดถัดไป",
                tone: "sky",
                icon: "inbox" as CrmHeadingIconName,
                iconTone: "sky" as CrmHeadingTone,
              },
              {
                id: "new" as const,
                label: "ลีดใหม่",
                value: kpi.new,
                hint: "ขั้นแรกของขั้นขาย",
                tone: "lime",
                icon: "spark" as CrmHeadingIconName,
                iconTone: "brand" as CrmHeadingTone,
              },
            ] as const
          ).map((item) => {
            const active = stat === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`kpi-lead-all-stat is-${item.tone}${active ? " is-active" : ""}`}
                aria-pressed={active}
                onClick={() => pushState({ stat: active ? "all" : item.id })}
              >
                <CrmStatCardTop
                  label={item.label}
                  icon={item.icon}
                  tone={item.iconTone}
                  labelClassName="kpi-lead-all-stat-label"
                />
                <strong className="kpi-lead-all-stat-value">{item.value}</strong>
                <span className="kpi-lead-all-stat-hint">
                  {active ? "กำลังกรองด้วยค่านี้" : item.hint}
                </span>
              </button>
            );
          })}
        </section>
      ) : null}

      <section className="kpi-lead-all-panel" aria-labelledby="kpi-lead-all-list-heading">
        <div className="kpi-lead-all-panel-head">
          <CrmSectionHeading
            title={listHeading}
            titleId="kpi-lead-all-list-heading"
            icon="inbox"
            tone="brand"
            href="/dashboard/leads"
          />
          <label className="kpi-lead-all-search">
            <span className="sr-only">ค้นหาลีด</span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="ชื่อ โรงแรม บริษัท เบอร์ อีเมล หรือรายละเอียด"
              autoComplete="off"
            />
          </label>
        </div>

        <div className="kpi-lead-all-toolbar">
          {!pendingView ? (
            <div className="kpi-lead-all-chips" role="group" aria-label="สถานะการเก็บลีด">
              {(
                [
                  { id: "active" as const, label: "ใช้งานอยู่", count: counts.active },
                  { id: "archived" as const, label: "เก็บแล้ว", count: counts.archived },
                  { id: "all" as const, label: "รวมเก็บแล้ว", count: counts.all },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  className={`kpi-lead-all-chip${archive === chip.id ? " is-active" : ""}`}
                  aria-pressed={archive === chip.id}
                  onClick={() => pushState({ archive: chip.id })}
                >
                  {chip.label} <strong>{chip.count}</strong>
                </button>
              ))}
            </div>
          ) : null}

          <div className={`kpi-lead-all-filters${pendingView ? " is-no-archive" : ""}`}>
            <label className="kpi-lead-all-field">
              ลำดับขั้น
              <select value={stageId} onChange={(event) => pushState({ stageId: event.target.value })}>
                <option value="">ทุกขั้น</option>
                {stages.map((stage) => (
                  <option key={stage.id} value={stage.id}>
                    {stage.nameTh}
                  </option>
                ))}
              </select>
            </label>
            <label className="kpi-lead-all-field">
              ผู้ดูแล
              <select value={ownerId} onChange={(event) => pushState({ ownerId: event.target.value })}>
                <option value="">ทุกคน</option>
                {owners.map((owner) => (
                  <option key={owner.id} value={owner.id}>
                    {owner.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="kpi-lead-all-field">
              ความเร่งด่วน
              <select
                value={priority}
                onChange={(event) =>
                  pushState({ priority: event.target.value as LeadAllPriorityFilter })
                }
              >
                <option value="all">ทุกระดับ</option>
                <option value="urgent">{LEAD_PRIORITY_LABEL.urgent}</option>
                <option value="high">{LEAD_PRIORITY_LABEL.high}</option>
                <option value="normal">{LEAD_PRIORITY_LABEL.normal}</option>
                <option value="low">{LEAD_PRIORITY_LABEL.low}</option>
              </select>
            </label>
            <label className="kpi-lead-all-field">
              แท็ก
              <input
                value={tag}
                onChange={(event) => setTag(event.target.value)}
                onBlur={() => {
                  if (tag.trim() === initialTag.trim()) return;
                  pushState({ tag });
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    pushState({ tag });
                  }
                }}
                placeholder="เช่น boutique"
                autoComplete="off"
              />
            </label>
            <label className="kpi-lead-all-field">
              เรียงลำดับ
              <select
                value={sort}
                onChange={(event) => pushState({ sort: event.target.value as LeadAllSort })}
              >
                <option value="urgent">เร่งด่วนก่อน</option>
                <option value="value">มูลค่าสูงสุด</option>
                <option value="updated">อัปเดตล่าสุด</option>
              </select>
            </label>
          </div>
        </div>

        <div className="kpi-lead-all-toolbar" style={{ flexWrap: "wrap", gap: "0.5rem" }}>
          <button
            type="button"
            className="kpi-leads-btn-secondary"
            onClick={() => setShowAdvanced((v) => !v)}
          >
            {showAdvanced ? "ซ่อนตัวกรองเพิ่ม" : "ตัวกรองเพิ่ม / ส่งออก"}
          </button>
          <a className="kpi-leads-btn-secondary has-icon is-export-csv" href={exportHref("csv")}>
            <IconExportCsv />
            <span>ส่งออก CSV</span>
          </a>
          <a className="kpi-leads-btn-secondary has-icon is-export-excel" href={exportHref("excel")}>
            <IconExportExcel />
            <span>ส่งออก Excel</span>
          </a>
          <a
            className="kpi-leads-btn-secondary has-icon is-export-pdf"
            href={exportHref("pdf")}
            target="_blank"
            rel="noreferrer"
          >
            <IconExportPdf />
            <span>ส่งออก PDF</span>
          </a>
          {presets.length ? (
            <label className="kpi-lead-all-field">
              มุมมองที่บันทึก
              <select
                defaultValue=""
                onChange={(event) => {
                  const value = event.target.value;
                  if (!value) return;
                  router.push(value.startsWith("?") ? `/dashboard/leads${value}` : `/dashboard/leads?${value}`);
                }}
              >
                <option value="">เลือก…</option>
                {presets.map((preset) => (
                  <option key={preset.id} value={preset.query ? `?${preset.query}` : ""}>
                    {preset.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>

        {showAdvanced ? (
          <div className="kpi-lead-all-filters" style={{ marginTop: "0.75rem" }}>
            <label className="kpi-lead-all-field">
              บริการ
              <input
                value={service}
                onChange={(event) => setService(event.target.value)}
                onBlur={() => pushState({ service })}
                placeholder="เช่น Revenue Management"
              />
            </label>
            <label className="kpi-lead-all-field">
              สร้างจาก
              <input
                type="date"
                value={createdFrom}
                onChange={(event) => pushState({ createdFrom: event.target.value })}
              />
            </label>
            <label className="kpi-lead-all-field">
              สร้างถึง
              <input
                type="date"
                value={createdTo}
                onChange={(event) => pushState({ createdTo: event.target.value })}
              />
            </label>
            <label className="kpi-lead-all-field">
              มูลค่าขั้นต่ำ
              <input
                type="number"
                value={minValue}
                onChange={(event) => setMinValue(event.target.value)}
                onBlur={() => pushState({ minValue })}
              />
            </label>
            <label className="kpi-lead-all-field">
              มูลค่าสูงสุด
              <input
                type="number"
                value={maxValue}
                onChange={(event) => setMaxValue(event.target.value)}
                onBlur={() => pushState({ maxValue })}
              />
            </label>
            <label className="kpi-lead-all-field">
              กุญแจขั้นต่ำ
              <input
                type="number"
                value={minKeys}
                onChange={(event) => setMinKeys(event.target.value)}
                onBlur={() => pushState({ minKeys })}
              />
            </label>
            <label className="kpi-lead-all-field">
              กุญแจสูงสุด
              <input
                type="number"
                value={maxKeys}
                onChange={(event) => setMaxKeys(event.target.value)}
                onBlur={() => pushState({ maxKeys })}
              />
            </label>
            <label className="kpi-lead-all-field">
              สถานะติดตาม
              <select
                value={followUp}
                onChange={(event) => pushState({ followUp: event.target.value })}
              >
                <option value="">ทั้งหมด</option>
                <option value="overdue">เกินกำหนด</option>
                <option value="dueToday">ถึงกำหนดวันนี้</option>
                <option value="awaiting">รอตอบกลับ</option>
                <option value="none">ยังไม่มีนัดถัดไป</option>
                <option value="stale">เงียบ ≥ 7 วัน</option>
                <option value="nofollowup">ไม่ติดตามต่อ</option>
              </select>
            </label>
            <form
              action={saveLeadFilterPreset}
              className="kpi-lead-all-field"
              style={{ display: "flex", gap: "0.35rem", alignItems: "end" }}
            >
              <input type="hidden" name="query" value={currentQueryString()} />
              <label style={{ flex: 1 }}>
                บันทึกมุมมอง
                <input
                  className="crm-field"
                  name="name"
                  value={presetName}
                  onChange={(event) => setPresetName(event.target.value)}
                  placeholder="ชื่อมุมมอง"
                  required
                />
              </label>
              <button type="submit" className="kpi-leads-btn-secondary">
                บันทึก
              </button>
            </form>
            {presets.length ? (
              <ul className="kpi-leads-side-list">
                {presets.map((preset) => (
                  <li key={preset.id} className="kpi-leads-side-item">
                    <Link href={preset.query ? `/dashboard/leads?${preset.query}` : "/dashboard/leads"}>
                      {preset.name}
                    </Link>{" "}
                    <form action={deleteLeadFilterPreset} style={{ display: "inline" }}>
                      <input type="hidden" name="presetId" value={preset.id} />
                      <button type="submit" className="kpi-leads-inline-link">
                        ลบ
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        {roomSummary && roomSummary.counted > 0 ? (
          <p className="kpi-lead-all-room-rollup" aria-label="สรุปจำนวนห้อง">
            ห้องรวมในลีดเปิด{" "}
            <strong>{roomSummary.sum.toLocaleString("th-TH")}</strong>
            {" · "}
            เฉลี่ย <strong>{roomSummary.avg.toLocaleString("th-TH")}</strong> จาก{" "}
            {roomSummary.counted.toLocaleString("th-TH")} รายการที่มีข้อมูลห้อง
          </p>
        ) : null}

        {(() => {
          const chips: { key: string; label: string; clear: () => void }[] = [];
          if (query.trim()) {
            chips.push({
              key: "q",
              label: `ค้นหา: ${query.trim()}`,
              clear: () => {
                setQuery("");
                pushState({ q: "" });
              },
            });
          }
          if (!pendingView && archive !== "active") {
            chips.push({
              key: "archive",
              label: archive === "archived" ? "สถานะ: เก็บแล้ว" : "สถานะ: รวมเก็บแล้ว",
              clear: () => pushState({ archive: "active" }),
            });
          }
          if (!pendingView && stat !== "all") {
            chips.push({
              key: "stat",
              label: `สถานะ: ${STAT_FILTER_LABEL[stat]}`,
              clear: () => pushState({ stat: "all" }),
            });
          }
          if (stageId) {
            const stageName = stages.find((item) => item.id === stageId)?.nameTh ?? "ขั้นที่เลือก";
            chips.push({
              key: "stage",
              label: `ขั้น: ${stageName}`,
              clear: () => pushState({ stageId: "" }),
            });
          }
          if (ownerId) {
            const ownerName = owners.find((item) => item.id === ownerId)?.name ?? "ผู้ดูแล";
            chips.push({
              key: "owner",
              label: `ผู้ดูแล: ${ownerName}`,
              clear: () => pushState({ ownerId: "" }),
            });
          }
          if (priority !== "all") {
            chips.push({
              key: "priority",
              label: `ความเร่งด่วน: ${leadPriorityLabel(priority)}`,
              clear: () => pushState({ priority: "all" }),
            });
          }
          if (tag.trim()) {
            chips.push({
              key: "tag",
              label: `แท็ก: ${tag.trim()}`,
              clear: () => {
                setTag("");
                pushState({ tag: "" });
              },
            });
          }
          if (pendingView && pendingScopeLabel && pendingScope !== "all") {
            chips.push({
              key: "scope",
              label: `ขอบเขต: ${pendingScopeLabel}`,
              clear: () => {
                const next = new URLSearchParams();
                next.set("view", "pending");
                if (pendingReason) next.set("reason", pendingReason);
                if (query.trim()) next.set("q", query.trim());
                if (stageId) next.set("stageId", stageId);
                if (ownerId) next.set("ownerId", ownerId);
                if (sort !== "urgent") next.set("sort", sort);
                router.push(`/dashboard/leads?${next.toString()}`);
              },
            });
          }
          if (pendingView && pendingReason && pendingReasonLabel && clearReasonHref) {
            chips.push({
              key: "reason",
              label: `สาเหตุ: ${pendingReasonLabel}`,
              clear: () => router.push(clearReasonHref),
            });
          }
          if (lockedSource && lockedSourceLabel) {
            chips.push({
              key: "source",
              label: `ช่องทาง: ${lockedSourceLabel}`,
              clear: () => router.push(leaveChannelHref),
            });
          }
          if (lockedOrigin && origin === "manual") {
            chips.push({
              key: "manual",
              label: "มุมมอง: คีย์เอง",
              clear: () => router.push("/dashboard/leads"),
            });
          }
          if (chips.length === 0) return null;
          return (
            <div className="kpi-lead-all-active-filters" role="region" aria-label="ตัวกรองที่ใช้อยู่">
              <span className="kpi-lead-all-active-filters-label">กำลังกรอง</span>
              <ul className="kpi-lead-all-active-filter-chips">
                {chips.map((chip) => (
                  <li key={chip.key}>
                    <button type="button" className="kpi-lead-all-active-filter-chip" onClick={chip.clear}>
                      <span>{chip.label}</span>
                      <span aria-hidden="true">×</span>
                      <span className="sr-only">ลบตัวกรองนี้</span>
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" className="kpi-lead-all-active-filters-clear" onClick={clearFilters}>
                ล้างทั้งหมด
              </button>
              <span className="kpi-lead-all-active-filters-count">{filtered.length} รายการ</span>
            </div>
          );
        })()}

        <div className="kpi-lead-all-meta-row">
          <p className="kpi-lead-all-meta" aria-live="polite">
            แสดง {filtered.length} จาก {scopedLeads.length} รายการ
          </p>
          <div className="kpi-lead-all-inline-btns">
            {lockedSource ? (
              <Link href={leaveChannelHref} className="kpi-leads-btn-secondary">
                ทุกช่องทาง
              </Link>
            ) : null}
            {hasExtraFilters ? (
              <button type="button" className="kpi-leads-btn-secondary" onClick={clearFilters}>
                ล้างตัวกรอง
              </button>
            ) : null}
          </div>
        </div>

        {selected.length > 0 ? (
          <div className="kpi-lead-all-bulk" role="region" aria-label="การกระทำกับรายการที่เลือก">
            <strong>เลือก {selected.length} รายการ</strong>
            <label className="sr-only" htmlFor="bulk-stage">
              ย้ายขั้นกลุ่ม
            </label>
            <select
              id="bulk-stage"
              value={bulkStageId}
              onChange={(event) => setBulkStageId(event.target.value)}
            >
              <option value="">ย้ายขั้น…</option>
              {stages
                .filter((stage) => !stage.isLost)
                .map((stage) => (
                  <option key={stage.id} value={stage.id}>
                    {stage.nameTh}
                  </option>
                ))}
            </select>
            <button
              type="button"
              className="kpi-lead-all-action-btn is-move"
              disabled={!bulkStageId || pending}
              onClick={bulkMove}
            >
              ย้ายขั้น
            </button>
            <label className="sr-only" htmlFor="bulk-owner">
              มอบหมายกลุ่ม
            </label>
            <select
              id="bulk-owner"
              value={bulkOwnerId}
              onChange={(event) => setBulkOwnerId(event.target.value)}
            >
              <option value="">มอบหมายให้…</option>
              {owners.map((owner) => (
                <option key={owner.id} value={owner.id}>
                  {owner.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="kpi-lead-all-action-btn is-assign"
              disabled={!bulkOwnerId || pending}
              onClick={bulkAssign}
            >
              มอบหมาย
            </button>
            <button
              type="button"
              className="kpi-lead-all-action-btn is-archive"
              disabled={pending || archive === "archived"}
              onClick={bulkArchive}
            >
              เก็บที่เลือก
            </button>
            <button
              type="button"
              className="kpi-lead-all-action-btn is-detail"
              onClick={() => setSelected([])}
            >
              ยกเลิกการเลือก
            </button>
          </div>
        ) : null}

        {filtered.length === 0 ? (
          <div className="kpi-lead-all-empty">
            <h3>
              {lockedSource
                ? emptyBecauseSearch
                  ? `ไม่พบลีดในช่องทาง ${lockedSourceLabel || lockedSource} ตามเงื่อนไข`
                  : `ยังไม่มีลีดในช่องทาง ${lockedSourceLabel || lockedSource}`
                : emptyBecauseSearch
                  ? "ไม่พบลีดตามเงื่อนไข"
                  : "ยังไม่มีลีด"}
            </h3>
            <p>
              {lockedSource && emptyBecauseSearch
                ? "ลองล้างคำค้นหาและช่วงสถานะ หรือเลือกทุกช่องทาง"
                : lockedSource
                  ? "เลือกลีดเข้าช่องทางนี้ หรือกลับไปดูทุกช่องทาง"
                  : "ลองล้างตัวกรอง หรือเพิ่มลีดใหม่"}
            </p>
            <div className="kpi-lead-all-inline-btns" style={{ justifyContent: "center" }}>
              {emptyBecauseSearch ? (
                <button type="button" className="kpi-leads-btn-secondary" onClick={clearSearchAndArchive}>
                  ล้างคำค้นหาและช่วงสถานะ
                </button>
              ) : null}
              {lockedSource ? (
                <Link href={leaveChannelHref} className="kpi-leads-btn-secondary">
                  ทุกช่องทาง
                </Link>
              ) : null}
              {hasExtraFilters && !emptyBecauseSearch ? (
                <button type="button" className="kpi-leads-btn-secondary" onClick={clearFilters}>
                  ล้างตัวกรอง
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <>
            <div className="kpi-lead-all-table-wrap kpi-lead-all-desktop">
              <table className="kpi-lead-all-table">
                <caption className="sr-only">รายการลีดทั้งหมด</caption>
                <colgroup>
                  <col className="is-check" />
                  <col className="is-contact" />
                  <col className="is-stage" />
                  <col className="is-value" />
                  <col className="is-owner" />
                  <col className="is-due" />
                  <col className="is-actions" />
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col" className="is-check">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleSelectAll}
                        aria-label="เลือกทุกรายการที่แสดง"
                      />
                    </th>
                    <th scope="col" className="is-contact">
                      ผู้ติดต่อ / โรงแรม
                    </th>
                    <th scope="col" className="is-stage">
                      ลำดับขั้น
                    </th>
                    <th scope="col" className="is-value">
                      มูลค่า
                    </th>
                    <th scope="col" className="is-owner">
                      ผู้ดูแล
                    </th>
                    <th scope="col" className="is-due">
                      กำหนดติดต่อ
                    </th>
                    <th scope="col" className="is-actions">
                      จัดการ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((lead) => {
                    const open = openId === lead.id;
                    const { tone, overdue } = rowMeta(lead);
                    const next = nextStageFor(lead);
                    const callHref = lead.phone ? phoneHref(lead.phone) : "";
                    const dueUrgent = overdue || lead.status === "dueToday";
                    return (
                      <Fragment key={lead.id}>
                        <tr
                          className={`${open ? "is-open" : ""}${lead.archivedAt ? " is-archived" : ""}${overdue ? " is-overdue" : ""}${lead.status === "dueToday" ? " is-due-today" : ""}`}
                        >
                          <td className="is-check">
                            <input
                              type="checkbox"
                              checked={selectedSet.has(lead.id)}
                              onChange={() => toggleSelect(lead.id)}
                              aria-label={`เลือก ${lead.contactName}`}
                            />
                          </td>
                          <td className="is-contact">
                            <div className="kpi-lead-all-name">
                              <Link href={`/dashboard/leads/${lead.id}`}>{lead.contactName}</Link>
                              <span>{lead.businessName || "—"}</span>
                              {lead.phone ? (
                                <a className="kpi-lead-all-phone" href={callHref}>
                                  {lead.phone}
                                </a>
                              ) : null}
                              <span className="kpi-lead-all-qual-chips">
                                {lead.priority && lead.priority !== "normal" ? (
                                  <span className={`kpi-lead-all-qual-chip is-priority-${lead.priority}`}>
                                    {leadPriorityLabel(lead.priority)}
                                  </span>
                                ) : null}
                                {lead.roomCount != null && lead.roomCount > 0 ? (
                                  <span className="kpi-lead-all-qual-chip is-rooms">{lead.roomCount} ห้อง</span>
                                ) : null}
                                {lead.tags.slice(0, 2).map((item) => (
                                  <span key={item} className="kpi-lead-all-qual-chip is-tag">
                                    {item}
                                  </span>
                                ))}
                              </span>
                              <span className="kpi-lead-all-sub">{leadSubMeta(lead, Boolean(lockedSource))}</span>
                            </div>
                          </td>
                          <td className="is-stage">
                            <span className={`kpi-lead-all-stage ${tone}`}>
                              <i aria-hidden="true" />
                              <span className="kpi-lead-all-stage-label">{lead.stageName}</span>
                            </span>
                          </td>
                          <td className="is-value">{formatLeadValue(lead.estimatedValue)}</td>
                          <td className="is-owner">
                            {lead.ownerName ? (
                              lead.ownerName
                            ) : (
                              <span className="kpi-lead-all-owner is-empty">
                                <IconAlert />
                                ยังไม่มอบหมาย
                              </span>
                            )}
                          </td>
                          <td className="is-due">
                            <div
                              className={`kpi-lead-all-due${overdue ? " is-overdue" : ""}${lead.status === "dueToday" ? " is-due-today" : ""}`}
                            >
                              {overdue ? <span className="kpi-lead-all-due-flag">เกินกำหนด</span> : null}
                              {lead.status === "dueToday" ? (
                                <span className="kpi-lead-all-due-flag is-today">วันนี้</span>
                              ) : null}
                              <strong>{formatLeadDueLabel(lead.nextActivityAt, lead.status)}</strong>
                              {renderDuePicker(lead)}
                              <span>อัปเดต {formatLeadDay(lead.updatedAt)}</span>
                            </div>
                          </td>
                          <td className="is-actions">
                            <div className="kpi-lead-all-row-actions">
                              {callHref ? (
                                <a
                                  className={`kpi-lead-all-call${dueUrgent ? " is-priority" : ""}`}
                                  href={callHref}
                                >
                                  โทร
                                </a>
                              ) : null}
                              <button
                                type="button"
                                className="kpi-lead-all-advance"
                                disabled={!next || pending || Boolean(lead.archivedAt)}
                                onClick={() => advanceLead(lead)}
                              >
                                เลื่อนขั้น
                              </button>
                              <button
                                type="button"
                                className="kpi-lead-all-expand"
                                aria-expanded={open}
                                aria-label={open ? `ปิดแผง ${lead.contactName}` : `เปิดแผง ${lead.contactName}`}
                                onClick={() => {
                                  setOpenId(open ? null : lead.id);
                                  setConfirmDeleteId(null);
                                  setEditingId(null);
                                }}
                              >
                                <IconChevron />
                              </button>
                            </div>
                          </td>
                        </tr>
                        {open ? (
                          <tr className="kpi-lead-all-inline-row">
                            <td colSpan={7}>{renderInline(lead)}</td>
                          </tr>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="kpi-lead-all-cards" aria-label="รายการลีดแบบการ์ด">
              {filtered.map((lead) => {
                const open = openId === lead.id;
                const { tone, overdue } = rowMeta(lead);
                const next = nextStageFor(lead);
                const callHref = lead.phone ? phoneHref(lead.phone) : "";
                const dueUrgent = overdue || lead.status === "dueToday";
                return (
                  <article
                    key={lead.id}
                    className={`kpi-lead-all-card${overdue ? " is-overdue" : ""}${lead.status === "dueToday" ? " is-due-today" : ""}`}
                  >
                    <div className="kpi-lead-all-card-top">
                      <label>
                        <input
                          type="checkbox"
                          checked={selectedSet.has(lead.id)}
                          onChange={() => toggleSelect(lead.id)}
                          aria-label={`เลือก ${lead.contactName}`}
                        />
                      </label>
                      <div className="kpi-lead-all-name" style={{ flex: 1 }}>
                        <Link href={`/dashboard/leads/${lead.id}`}>{lead.contactName}</Link>
                        <span>{lead.businessName || "—"}</span>
                        {lead.phone ? (
                          <a className="kpi-lead-all-phone" href={callHref}>
                            {lead.phone}
                          </a>
                        ) : null}
                        <span className="kpi-lead-all-qual-chips">
                          {lead.priority && lead.priority !== "normal" ? (
                            <span className={`kpi-lead-all-qual-chip is-priority-${lead.priority}`}>
                              {leadPriorityLabel(lead.priority)}
                            </span>
                          ) : null}
                          {lead.roomCount != null && lead.roomCount > 0 ? (
                            <span className="kpi-lead-all-qual-chip is-rooms">{lead.roomCount} ห้อง</span>
                          ) : null}
                          {lead.tags.slice(0, 2).map((item) => (
                            <span key={item} className="kpi-lead-all-qual-chip is-tag">
                              {item}
                            </span>
                          ))}
                        </span>
                        <span className="kpi-lead-all-sub">{leadSubMeta(lead, Boolean(lockedSource))}</span>
                      </div>
                      <div className="kpi-lead-all-row-actions">
                        {callHref ? (
                          <a
                            className={`kpi-lead-all-call${dueUrgent ? " is-priority" : ""}`}
                            href={callHref}
                          >
                            โทร
                          </a>
                        ) : null}
                        <button
                          type="button"
                          className="kpi-lead-all-advance"
                          disabled={!next || pending || Boolean(lead.archivedAt)}
                          onClick={() => advanceLead(lead)}
                        >
                          เลื่อนขั้น
                        </button>
                        <button
                          type="button"
                          className="kpi-lead-all-expand"
                          aria-expanded={open}
                          aria-label={open ? `ปิดแผง ${lead.contactName}` : `เปิดแผง ${lead.contactName}`}
                          onClick={() => {
                            setOpenId(open ? null : lead.id);
                            setConfirmDeleteId(null);
                            setEditingId(null);
                          }}
                        >
                          <IconChevron />
                        </button>
                      </div>
                    </div>
                    <dl className="kpi-lead-all-card-meta">
                      <div>
                        <dt>ลำดับขั้น</dt>
                        <dd>
                          <span className={`kpi-lead-all-stage ${tone}`}>
                            <i aria-hidden="true" />
                            {lead.stageName}
                          </span>
                        </dd>
                      </div>
                      <div>
                        <dt>มูลค่า</dt>
                        <dd>{formatLeadValue(lead.estimatedValue)}</dd>
                      </div>
                      <div>
                        <dt>ผู้ดูแล</dt>
                        <dd>
                          {lead.ownerName || (
                            <span className="kpi-lead-all-owner is-empty">ยังไม่มอบหมาย</span>
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt>กำหนดติดต่อ</dt>
                        <dd
                          className={`kpi-lead-all-due${overdue ? " is-overdue" : ""}${lead.status === "dueToday" ? " is-due-today" : ""}`}
                        >
                          {overdue ? <span className="kpi-lead-all-due-flag">เกินกำหนด</span> : null}
                          {lead.status === "dueToday" ? (
                            <span className="kpi-lead-all-due-flag is-today">วันนี้</span>
                          ) : null}
                          <strong>{formatLeadDueLabel(lead.nextActivityAt, lead.status)}</strong>
                          {renderDuePicker(lead)}
                        </dd>
                      </div>
                    </dl>
                    {open ? renderInline(lead) : null}
                  </article>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
