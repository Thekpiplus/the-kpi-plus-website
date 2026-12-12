"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CrmSelect } from "@/components/crm/CrmSelect";
import { addNoteFromForm } from "@/lib/crm/actions";

type StaffOption = { id: string; name: string };

export function LeadNoteForm({
  leadId,
  staff,
  templates = [],
  compact = false,
  submitLabel = "เพิ่มบันทึก",
  placeholder = "คุยอะไรไปแล้ว ต้องทำอะไรต่อ",
}: {
  leadId: string;
  staff: StaffOption[];
  templates?: { id: string; title: string; body: string }[];
  compact?: boolean;
  submitLabel?: string;
  placeholder?: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const mentionOptions = useMemo(
    () => [
      { value: "", label: "ไม่แท็กใคร" },
      ...staff.map((person) => ({ value: person.id, label: person.name })),
    ],
    [staff],
  );

  return (
    <form
      className={compact ? "mt-3 grid gap-2" : "mt-4 grid max-w-lg gap-2"}
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        setError("");
        setPending(true);
        void (async () => {
          try {
            await addNoteFromForm(data);
            form.reset();
            setNote("");
            router.refresh();
          } catch {
            setError("บันทึกไม่สำเร็จ ลองอีกครั้ง");
          } finally {
            setPending(false);
          }
        })();
      }}
    >
      <input type="hidden" name="leadId" value={leadId} />
      {templates.length ? (
        <label className="text-sm font-bold text-[#3B3B3B]">
          แม่แบบข้อความ
          <select
            className="crm-select"
            defaultValue=""
            disabled={pending}
            onChange={(event) => {
              const selected = templates.find((item) => item.id === event.target.value);
              if (selected) setNote(selected.body);
            }}
          >
            <option value="">เลือกแม่แบบ…</option>
            {templates.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <label className="text-sm font-bold text-[#3B3B3B]">
        {compact ? "บันทึก / คอมเมนต์" : "บันทึกการคุยครั้งนี้"}{" "}
        <span className="crm-required" aria-hidden="true">
          *
        </span>
        <textarea
          className="crm-field"
          name="note"
          rows={compact ? 3 : 3}
          required
          aria-required="true"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder={placeholder}
          disabled={pending}
        />
      </label>
      <div className={`grid gap-2 ${compact ? "" : "sm:grid-cols-2"}`}>
        <label className="text-sm font-bold text-[#3B3B3B]">
          การมองเห็น
          <CrmSelect
            name="visibility"
            aria-label="การมองเห็น"
            defaultValue="internal"
            options={[
              { value: "internal", label: "ภายในทีม (ส่วนตัว)" },
              { value: "client", label: "สำหรับลูกค้า / ส่งต่อได้" },
            ]}
          />
        </label>
        <label className="text-sm font-bold text-[#3B3B3B]">
          แท็กเพื่อนร่วมงาน
          <CrmSelect
            name="mentionedUserId"
            aria-label="แท็กเพื่อนร่วมงาน"
            defaultValue=""
            options={mentionOptions}
          />
        </label>
      </div>
      <p className="text-xs text-[#555555]">
        แท็กแล้วจะสร้างงานติดตามให้คนนั้น · คอมเมนต์ภายในไม่แสดงเป็นข้อมูลลูกค้า
      </p>
      {error ? (
        <p className="text-sm font-semibold text-[#9a3412]" role="alert">
          {error}
        </p>
      ) : null}
      <button className="kpi-button" type="submit" disabled={pending}>
        {pending ? "กำลังบันทึก…" : submitLabel}
      </button>
    </form>
  );
}
