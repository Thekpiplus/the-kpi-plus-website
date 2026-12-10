import { sourceLabel } from "@/lib/crm/sources";

const EVENT_TYPE_LABEL: Record<string, string> = {
  created: "ลีดใหม่",
  archived: "เก็บลีด",
  restored: "กู้คืนลีด",
  note: "บันทึกโน้ต",
  assigned: "มอบหมายลีด",
  updated: "อัปเดตข้อมูลลีด",
  stage_change: "เปลี่ยนขั้น",
  activity_created: "สร้างงานติดตาม",
  activity_done: "ปิดงานติดตาม",
  call: "บันทึกการโทร",
  task: "สร้างงาน",
};

const FORM_NAME_TH: Record<string, string> = {
  conversion_enquiry: "แบบฟอร์ม Conversion",
  "conversion enquiry": "แบบฟอร์ม Conversion",
  search_enquiry: "แบบฟอร์มค้นหา/สอบถาม",
  "search enquiry": "แบบฟอร์มค้นหา/สอบถาม",
  contact_enquiry: "แบบฟอร์มติดต่อ",
  "contact enquiry": "แบบฟอร์มติดต่อ",
  contact: "แบบฟอร์มติดต่อ",
  training_enquiry: "แบบฟอร์มอบรม",
  "training enquiry": "แบบฟอร์มอบรม",
  hotel_training: "แบบฟอร์มอบรมโรงแรม",
  "hotel training": "แบบฟอร์มอบรมโรงแรม",
  revenue_enquiry: "แบบฟอร์มรายได้",
  "revenue enquiry": "แบบฟอร์มรายได้",
  partner_enquiry: "แบบฟอร์มพาร์ตเนอร์",
  "partner enquiry": "แบบฟอร์มพาร์ตเนอร์",
  b2b_enquiry: "แบบฟอร์ม B2B",
  "b2b enquiry": "แบบฟอร์ม B2B",
  google_ads: "แบบฟอร์ม Google Ads",
  "google ads": "แบบฟอร์ม Google Ads",
  meta_ads: "แบบฟอร์ม Meta Ads",
  "meta ads": "แบบฟอร์ม Meta Ads",
  website_enquiry: "แบบฟอร์มเว็บไซต์",
  "website enquiry": "แบบฟอร์มเว็บไซต์",
};

function translateFormName(raw: string) {
  const key = raw.trim().toLowerCase().replaceAll(/\s+/g, " ");
  const underscored = key.replaceAll(" ", "_");
  return FORM_NAME_TH[key] || FORM_NAME_TH[underscored] || raw.replaceAll("_", " ").trim();
}

function cleanEventDetail(detail: string) {
  let text = detail.trim();
  if (!text) return "";

  const websiteMatch = text.match(/^Website form\s+(.+)$/i);
  if (websiteMatch) {
    const form = translateFormName(websiteMatch[1]);
    return form ? `แบบฟอร์มเว็บไซต์ · ${form.replace(/^แบบฟอร์ม\s*/, "")}` : "ลีดจากแบบฟอร์มเว็บไซต์";
  }

  if (text.startsWith("website_form")) {
    return "ลีดจากแบบฟอร์มเว็บไซต์";
  }

  return translateFormName(text.replaceAll("_", " "));
}

export function formatLeadEventTitle(event: {
  type: string;
  detail: string;
  lead: { businessName: string | null; contactName: string | null };
}) {
  const who = event.lead.businessName?.trim() || event.lead.contactName?.trim() || "ลีด";
  const detail = cleanEventDetail(event.detail || "");
  const typeLabel = EVENT_TYPE_LABEL[event.type] || "อัปเดตลีด";

  if (event.type === "archived") return `เก็บลีด · ${who}`;
  if (event.type === "restored") return `กู้คืนลีด · ${who}`;
  if (event.type === "created") {
    if (detail) return `${detail} · ${who}`;
    return `${typeLabel} · ${who}`;
  }
  if (event.type === "assigned" && detail) return `${detail} · ${who}`;
  if (event.type === "stage_change" && detail) return `${detail} · ${who}`;
  if (detail && detail !== typeLabel) return `${detail} · ${who}`;
  return `${typeLabel} · ${who}`;
}

export function formatLeadSourceNote(source: string | null | undefined) {
  if (!source) return "ลีด";
  return sourceLabel(source);
}
