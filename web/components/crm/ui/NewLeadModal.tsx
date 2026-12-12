"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { CrmSelect } from "@/components/crm/CrmSelect";
import { LeadServicesField } from "@/components/crm/LeadServicesField";
import "@/components/crm/leads/leads-a.css";
import { createLeadAndOpen } from "@/lib/crm/actions";
import { SOURCES } from "@/lib/crm/constants";
import { sourceLabel } from "@/lib/crm/sources";

type ModalApi = { open: () => void; close: () => void };

const NewLeadModalContext = createContext<ModalApi | null>(null);

const KEY_SOURCES = SOURCES.filter((source) => source !== "website_form");

export function useNewLeadModal() {
  const ctx = useContext(NewLeadModalContext);
  if (!ctx) throw new Error("useNewLeadModal must be used within NewLeadModalProvider");
  return ctx;
}

export function NewLeadOpenButton({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const ctx = useContext(NewLeadModalContext);
  if (!ctx) {
    return (
      <a href="/dashboard/leads?newLead=1" className={className}>
        {children}
      </a>
    );
  }
  return (
    <button type="button" className={className} onClick={ctx.open}>
      {children}
    </button>
  );
}

export function NewLeadModalProvider({
  partners,
  owners,
  currentUserId,
  duplicateId,
  error,
  autoOpen = false,
  children,
}: {
  partners: { id: string; displayName: string; tier: string }[];
  owners: { id: string; name: string }[];
  currentUserId?: string;
  duplicateId?: string;
  error?: string;
  autoOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(autoOpen);
  const [mounted, setMounted] = useState(false);
  const titleId = useId();

  const openModal = useCallback(() => setOpen(true), []);
  const closeModal = useCallback(() => setOpen(false), []);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (autoOpen) setOpen(true);
  }, [autoOpen, duplicateId, error]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const panel =
    open && mounted ? (
      <div className={`kpi-leads-create-root is-open`} role="presentation">
        <button
          type="button"
          className="kpi-leads-create-scrim"
          aria-label="ปิดแผงเพิ่มลีด"
          onClick={closeModal}
        />
        <aside
          className="kpi-leads-create-panel"
          role="region"
          aria-labelledby={titleId}
        >
          <div className="kpi-leads-create-head">
            <div>
              <p className="kpi-leads-create-eyebrow">Lead Management</p>
              <h2 id={titleId} className="kpi-leads-create-title">
                เพิ่มลีดใหม่
              </h2>
              <p className="kpi-leads-create-lead">
                บันทึกลีดจากโทร LINE WhatsApp หรือแหล่งอื่น แล้วติดตามต่อได้ทันที
              </p>
            </div>
            <button
              type="button"
              className="kpi-leads-create-close"
              aria-label="ยกเลิกและปิดแผง"
              onClick={closeModal}
            >
              ✕
            </button>
          </div>

          <form action={createLeadAndOpen} method="post" className="kpi-leads-create-form">
            <div className="kpi-leads-create-body">
              {duplicateId ? (
                <p className="kpi-leads-alert" role="alert">
                  พบบันทึกที่อาจซ้ำ{" "}
                  <a className="underline" href={`/dashboard/leads/${duplicateId}`}>
                    เปิดลีดเดิม
                  </a>{" "}
                  หรือกดบันทึกอีกครั้งเพื่อสร้างต่อ
                </p>
              ) : null}
              {error && !duplicateId ? (
                <p className="kpi-leads-alert" role="alert">
                  บันทึกลีดไม่สำเร็จ ตรวจชื่อผู้ติดต่อแล้วลองใหม่
                </p>
              ) : null}
              {duplicateId ? <input type="hidden" name="confirmDuplicate" value="1" /> : null}

              <div className="kpi-leads-create-grid">
                <label className="kpi-leads-create-field">
                  <span>
                    ชื่อผู้ติดต่อ <span className="crm-required" aria-hidden="true">*</span>
                  </span>
                  <input className="kpi-leads-create-input" name="contactName" required aria-required="true" autoFocus />
                </label>
                <label className="kpi-leads-create-field">
                  <span>กิจการ</span>
                  <input className="kpi-leads-create-input" name="businessName" />
                </label>
                <label className="kpi-leads-create-field">
                  <span>ประเภทกิจการ</span>
                  <input className="kpi-leads-create-input" name="businessType" />
                </label>
                <label className="kpi-leads-create-field">
                  <span>เบอร์โทร</span>
                  <input className="kpi-leads-create-input" name="phone" inputMode="tel" />
                </label>
                <label className="kpi-leads-create-field">
                  <span>อีเมล</span>
                  <input className="kpi-leads-create-input" name="email" type="email" />
                </label>
                <label className="kpi-leads-create-field">
                  <span>ที่ตั้ง</span>
                  <input className="kpi-leads-create-input" name="location" />
                </label>
                <label className="kpi-leads-create-field kpi-leads-create-field-span">
                  <span>เว็บไซต์</span>
                  <input className="kpi-leads-create-input" name="website" />
                </label>
                <label className="kpi-leads-create-field">
                  <span>มอบหมายให้</span>
                  <CrmSelect
                    name="ownerId"
                    aria-label="มอบหมายให้"
                    defaultValue={currentUserId ?? owners[0]?.id ?? ""}
                    options={owners.map((owner) => ({ value: owner.id, label: owner.name }))}
                  />
                </label>
                <label className="kpi-leads-create-field">
                  <span>แหล่งที่มา</span>
                  <CrmSelect
                    name="source"
                    aria-label="แหล่งที่มา"
                    defaultValue="manual"
                    options={KEY_SOURCES.map((source) => ({
                      value: source,
                      label: sourceLabel(source),
                    }))}
                  />
                </label>
                <label className="kpi-leads-create-field">
                  <span>พาร์ตเนอร์ที่ได้รับเครดิต</span>
                  <CrmSelect
                    name="partnerId"
                    aria-label="พาร์ตเนอร์ที่ได้รับเครดิต"
                    defaultValue=""
                    options={[
                      { value: "", label: "ไม่มี" },
                      ...partners.map((partner) => ({
                        value: partner.id,
                        label: partner.displayName,
                      })),
                    ]}
                  />
                </label>
                <label className="kpi-leads-create-field">
                  <span>งบประมาณ / มูลค่าโดยประมาณ</span>
                  <input className="kpi-leads-create-input" name="estimatedValue" type="number" min="0" />
                </label>
                <label className="kpi-leads-create-field">
                  <span>จำนวนห้อง</span>
                  <input className="kpi-leads-create-input" name="roomCount" type="number" min="0" />
                </label>
                <label className="kpi-leads-create-field">
                  <span>จำนวนกุญแจห้อง</span>
                  <input className="kpi-leads-create-input" name="roomKeys" type="number" min="0" />
                </label>
                <label className="kpi-leads-create-field">
                  <span>ผู้มีอำนาจตัดสินใจ</span>
                  <input className="kpi-leads-create-input" name="decisionMaker" />
                </label>
                <label className="kpi-leads-create-field">
                  <span>วันคาดว่าจะตัดสินใจ</span>
                  <input className="kpi-leads-create-input" name="decisionDate" type="date" />
                </label>
                <label className="kpi-leads-create-field">
                  <span>ความเร่งด่วน</span>
                  <CrmSelect
                    name="priority"
                    aria-label="ความเร่งด่วน"
                    defaultValue="normal"
                    options={[
                      { value: "low", label: "ต่ำ" },
                      { value: "normal", label: "ปกติ" },
                      { value: "high", label: "สูง" },
                      { value: "urgent", label: "เร่งด่วน" },
                    ]}
                  />
                </label>
                <label className="kpi-leads-create-field kpi-leads-create-field-span">
                  <span>แท็ก / หมวด (คั่นด้วยจุลภาค)</span>
                  <input
                    className="kpi-leads-create-input"
                    name="tagsText"
                    placeholder="เช่น boutique, ภูเก็ต, website, high-priority"
                  />
                </label>
                <label className="kpi-leads-create-field kpi-leads-create-field-span">
                  <span>ความต้องการ / ปัญหาที่ต้องแก้</span>
                  <textarea
                    className="kpi-leads-create-input is-textarea"
                    name="needs"
                    rows={2}
                    placeholder="ต้องการอะไรจากเรา เป้าหมายหลักของโรงแรม"
                  />
                </label>
              </div>

              <div className="kpi-leads-create-services">
                <LeadServicesField compact />
              </div>

              <label className="kpi-leads-create-field kpi-leads-create-field-span">
                <span>บันทึกการคุยครั้งนี้</span>
                <textarea
                  className="kpi-leads-create-input is-textarea"
                  name="notes"
                  rows={3}
                  placeholder="คุยอะไรไปแล้ว ต้องติดตามเรื่องอะไร"
                />
              </label>
            </div>

            <div className="kpi-leads-create-actions">
              <button type="button" className="kpi-leads-btn-secondary" onClick={closeModal}>
                ยกเลิก
              </button>
              <button className="kpi-leads-btn-primary" type="submit">
                บันทึกลีดแล้วไปติดตาม
              </button>
            </div>
          </form>
        </aside>
      </div>
    ) : null;

  return (
    <NewLeadModalContext.Provider value={{ open: openModal, close: closeModal }}>
      {children}
      {panel && mounted ? createPortal(panel, document.body) : null}
    </NewLeadModalContext.Provider>
  );
}
