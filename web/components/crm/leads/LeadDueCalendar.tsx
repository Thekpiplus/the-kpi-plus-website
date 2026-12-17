"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { createPortal } from "react-dom";

const WEEKDAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const PANEL_WIDTH = 304;
const PANEL_HEIGHT = 368;

type LeadDueCalendarProps = {
  value?: string;
  defaultValue?: string;
  name?: string;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  "aria-label": string;
  onChange?: (value: string) => void;
};

type PanelBox = { top: number; left: number; width: number };

function bangkokToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function parseYmd(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

function toYmd(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function shiftMonth(year: number, month: number, delta: number) {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function addDays(value: string, delta: number) {
  const parsed = parseYmd(value);
  if (!parsed) return value;
  const date = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day + delta));
  return toYmd(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

function formatThaiDay(value: string, compact = false) {
  const parsed = parseYmd(value);
  if (!parsed) return "";
  const date = new Date(`${value}T12:00:00+07:00`);
  if (!compact) {
    return new Intl.DateTimeFormat("th-TH", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Bangkok",
    }).format(date);
  }
  const dayMonth = new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Bangkok",
  }).format(date);
  return `${dayMonth} ${String(parsed.year + 543).slice(-2)}`;
}

function monthTitle(year: number, month: number) {
  return new Intl.DateTimeFormat("th-TH", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Bangkok",
  }).format(new Date(`${toYmd(year, month, 1)}T12:00:00+07:00`));
}

function monthCells(year: number, month: number) {
  const firstWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const count = daysInMonth(year, month);
  const prev = shiftMonth(year, month, -1);
  const prevCount = daysInMonth(prev.year, prev.month);
  const cells: { value: string; day: number; inMonth: boolean }[] = [];

  for (let index = 0; index < firstWeekday; index += 1) {
    const day = prevCount - firstWeekday + 1 + index;
    cells.push({ value: toYmd(prev.year, prev.month, day), day, inMonth: false });
  }
  for (let day = 1; day <= count; day += 1) {
    cells.push({ value: toYmd(year, month, day), day, inMonth: true });
  }

  const next = shiftMonth(year, month, 1);
  let nextDay = 1;
  while (cells.length < 42) {
    cells.push({ value: toYmd(next.year, next.month, nextDay), day: nextDay, inMonth: false });
    nextDay += 1;
  }
  return cells;
}

function IconCalendar() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" stroke="currentColor" strokeWidth="1.7" />
      <path d="M8 3.5v3.2M16 3.5v3.2M3.5 9.5h17" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M8 13.2h.01M12 13.2h.01M16 13.2h.01M8 16.6h.01M12 16.6h.01" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function LeadDueCalendar({
  value,
  defaultValue = "",
  name,
  disabled = false,
  className = "",
  placeholder = "เลือกวัน",
  "aria-label": ariaLabel,
  onChange,
}: LeadDueCalendarProps) {
  const dialogId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const isControlled = value !== undefined;
  const [internal, setInternal] = useState(defaultValue);
  const selected = isControlled ? value : internal;
  const today = bangkokToday();
  const selectedParts = parseYmd(selected) ?? parseYmd(today)!;
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [panelBox, setPanelBox] = useState<PanelBox | null>(null);
  const [viewYear, setViewYear] = useState(selectedParts.year);
  const [viewMonth, setViewMonth] = useState(selectedParts.month);
  const [focusDay, setFocusDay] = useState(selected || today);

  const cells = useMemo(() => monthCells(viewYear, viewMonth), [viewYear, viewMonth]);
  const label = selected ? formatThaiDay(selected, true) : placeholder;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const form = rootRef.current?.closest("form");
    if (!form || isControlled) return;
    const onReset = () => setInternal(defaultValue);
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [defaultValue, isControlled]);

  useLayoutEffect(() => {
    if (!open) {
      setPanelBox(null);
      return;
    }
    const place = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const width = Math.min(PANEL_WIDTH, window.innerWidth - 16);
      const gap = 8;
      const spaceBelow = window.innerHeight - rect.bottom - gap - 8;
      const spaceAbove = rect.top - gap - 8;
      const openBelow = spaceBelow >= PANEL_HEIGHT || spaceBelow >= spaceAbove;
      const top = openBelow
        ? Math.min(rect.bottom + gap, window.innerHeight - PANEL_HEIGHT - 8)
        : Math.max(8, rect.top - gap - PANEL_HEIGHT);
      const left = Math.min(Math.max(8, rect.right - width), window.innerWidth - width - 8);
      setPanelBox({ top: Math.max(8, top), left, width });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      panelRef.current?.querySelector<HTMLButtonElement>(`[data-day="${focusDay}"]`)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open, focusDay, viewYear, viewMonth]);

  function openCalendar() {
    if (disabled) return;
    const start = parseYmd(selected) ?? parseYmd(today)!;
    setViewYear(start.year);
    setViewMonth(start.month);
    setFocusDay(selected || today);
    setOpen(true);
  }

  function commit(next: string) {
    if (!parseYmd(next)) return;
    if (!isControlled) setInternal(next);
    onChange?.(next);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function moveFocus(next: string) {
    const parsed = parseYmd(next);
    if (!parsed) return;
    setFocusDay(next);
    setViewYear(parsed.year);
    setViewMonth(parsed.month);
  }

  function showMonth(year: number, month: number) {
    const day = Math.min(parseYmd(focusDay)?.day ?? 1, daysInMonth(year, month));
    setViewYear(year);
    setViewMonth(month);
    setFocusDay(toYmd(year, month, day));
  }

  function onPanelKey(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      moveFocus(addDays(focusDay, -1));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      moveFocus(addDays(focusDay, 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveFocus(addDays(focusDay, -7));
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      moveFocus(addDays(focusDay, 7));
    } else if (event.key === "PageUp") {
      event.preventDefault();
      const next = shiftMonth(viewYear, viewMonth, -1);
      const day = Math.min(parseYmd(focusDay)?.day ?? 1, daysInMonth(next.year, next.month));
      moveFocus(toYmd(next.year, next.month, day));
    } else if (event.key === "PageDown") {
      event.preventDefault();
      const next = shiftMonth(viewYear, viewMonth, 1);
      const day = Math.min(parseYmd(focusDay)?.day ?? 1, daysInMonth(next.year, next.month));
      moveFocus(toYmd(next.year, next.month, day));
    } else if (event.key === "Home") {
      event.preventDefault();
      const weekday = new Date(`${focusDay}T12:00:00+07:00`).getUTCDay();
      moveFocus(addDays(focusDay, -weekday));
    } else if (event.key === "End") {
      event.preventDefault();
      const weekday = new Date(`${focusDay}T12:00:00+07:00`).getUTCDay();
      moveFocus(addDays(focusDay, 6 - weekday));
    } else if (event.key === "Enter" || event.key === " ") {
      const target = event.target as HTMLElement;
      if (target.dataset.day) {
        event.preventDefault();
        commit(target.dataset.day);
      }
    }
  }

  const panel =
    open && mounted && panelBox
      ? createPortal(
          <div
            ref={panelRef}
            id={dialogId}
            className="kpi-lead-cal"
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel}
            style={{
              position: "fixed",
              top: panelBox.top,
              left: panelBox.left,
              width: panelBox.width,
              zIndex: 140,
            }}
            onKeyDown={onPanelKey}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="kpi-lead-cal-head">
              <button
                type="button"
                className="kpi-lead-cal-nav"
                aria-label="เดือนก่อนหน้า"
                onClick={() => {
                  const next = shiftMonth(viewYear, viewMonth, -1);
                  showMonth(next.year, next.month);
                }}
              >
                ‹
              </button>
              <strong>{monthTitle(viewYear, viewMonth)}</strong>
              <button
                type="button"
                className="kpi-lead-cal-nav"
                aria-label="เดือนถัดไป"
                onClick={() => {
                  const next = shiftMonth(viewYear, viewMonth, 1);
                  showMonth(next.year, next.month);
                }}
              >
                ›
              </button>
            </div>
            <div className="kpi-lead-cal-week" aria-hidden="true">
              {WEEKDAYS.map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>
            <div className="kpi-lead-cal-grid" role="grid" aria-label={monthTitle(viewYear, viewMonth)}>
              {cells.map((cell) => {
                const isSelected = cell.value === selected;
                const isToday = cell.value === today;
                const isFocus = cell.value === focusDay;
                return (
                  <button
                    key={cell.value}
                    type="button"
                    role="gridcell"
                    data-day={cell.value}
                    tabIndex={isFocus ? 0 : -1}
                    className={[
                      "kpi-lead-cal-day",
                      cell.inMonth ? "" : "is-outside",
                      isToday ? "is-today" : "",
                      isSelected ? "is-selected" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    aria-label={formatThaiDay(cell.value)}
                    aria-selected={isSelected}
                    aria-current={isToday ? "date" : undefined}
                    onClick={() => commit(cell.value)}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>
            <div className="kpi-lead-cal-foot">
              <span>{selected ? formatThaiDay(selected) : "ยังไม่ได้เลือกวัน"}</span>
              <button type="button" className="kpi-lead-cal-today" onClick={() => commit(today)}>
                วันนี้
              </button>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <div className={`kpi-lead-cal-root${className ? ` ${className}` : ""}`} ref={rootRef}>
      {name ? <input type="hidden" name={name} value={selected} disabled={disabled} /> : null}
      <button
        type="button"
        ref={triggerRef}
        className={`kpi-lead-cal-trigger${selected ? "" : " is-empty"}${open ? " is-open" : ""}`}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        onClick={(event) => {
          event.stopPropagation();
          if (open) setOpen(false);
          else openCalendar();
        }}
      >
        <span className="kpi-lead-cal-trigger-icon">
          <IconCalendar />
        </span>
        <span className="kpi-lead-cal-trigger-label">{label}</span>
      </button>
      {panel}
    </div>
  );
}
