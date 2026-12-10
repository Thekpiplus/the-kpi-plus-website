"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/crm/auth";
import { hasModule } from "@/lib/crm/modules";
import { isFullAccessRole } from "@/lib/crm/roles";
import { storeCmsImageUpload } from "@/lib/media/store-upload";
import { readImageSize } from "./case-studies";
import {
  CLIENT_LOGO_IMAGE_TYPES,
  CLIENT_LOGO_MAX_SIZE,
  CLIENT_LOGO_MIN_SIZE,
  MAX_CLIENT_LOGO_BYTES,
  inputFromForm,
  normalizeWebsiteUrl,
  parseClientLogoPermission,
  validateClientLogoInput,
  type ClientLogoSaveResult,
} from "./client-logos";
import {
  clientLogoCount,
  deleteClientLogoRow,
  findClientLogo,
  insertClientLogo,
  listClientLogoRows,
  moveClientLogoRow,
  reindexClientLogoOrder,
  rowFromInput,
  updateClientLogoRow,
} from "./client-logo-store";

function validateClientLogoBuffer(buffer: Buffer) {
  const size = readImageSize(buffer);
  if (!size) return "";
  if (size.width > CLIENT_LOGO_MAX_SIZE.width || size.height > CLIENT_LOGO_MAX_SIZE.height) return "image_dimensions";
  if (size.width < CLIENT_LOGO_MIN_SIZE.width || size.height < CLIENT_LOGO_MIN_SIZE.height) return "image_dimensions";
  return "";
}

async function requireCms() {
  const user = await requireUser();
  if (!isFullAccessRole(user.role) && !hasModule(user, "cms")) redirect("/dashboard?error=forbidden");
  return user;
}

function revalidateClientLogos() {
  revalidatePath("/dashboard/cms");
  revalidatePath("/dashboard/cms/client-logos");
  revalidatePath("/case-studies");
  revalidatePath("/en/case-studies");
  revalidatePath("/ru/case-studies");
  revalidatePath("/zh/case-studies");
  revalidatePath("/about-us");
  revalidatePath("/en/about-us");
  revalidatePath("/ru/about-us");
  revalidatePath("/zh/about-us");
}

async function storeClientLogoFile(file: File): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
  const original = file.name || "";
  const dot = original.lastIndexOf(".");
  const ext = dot >= 0 ? original.slice(dot).toLowerCase() : "";
  if (!CLIENT_LOGO_IMAGE_TYPES.has(ext) || file.size > MAX_CLIENT_LOGO_BYTES) {
    return { ok: false, error: "invalid_image" };
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const dimensionError = validateClientLogoBuffer(buffer);
  if (dimensionError) return { ok: false, error: dimensionError };
  const validated = new File([buffer], original || "logo.jpg", { type: file.type || "image/jpeg" });
  return storeCmsImageUpload(validated, {
    allowedExt: CLIENT_LOGO_IMAGE_TYPES,
    maxBytes: MAX_CLIENT_LOGO_BYTES,
  });
}

export async function saveClientLogo(formData: FormData): Promise<ClientLogoSaveResult> {
  const user = await requireCms();
  const input = inputFromForm(formData);
  const file = formData.get("logoFile");
  const hasFile = file instanceof File && file.size > 0;
  if (hasFile) {
    const stored = await storeClientLogoFile(file);
    if (!stored.ok) return stored;
    input.filePath = stored.path;
  }
  if (formData.get("clearLogoFile") === "1" && !hasFile) input.filePath = "";

  // Client logos go live immediately — no pending / approval step.
  input.permission = "approved";
  input.isActive = true;
  // Form only collects client name; keep internal name in sync for lists/public alt.
  if (input.clientName.trim()) input.name = input.clientName.trim();

  const website = normalizeWebsiteUrl(input.websiteUrl);
  if (!website.ok) return { ok: false, error: "invalid_website" };
  input.websiteUrl = website.url;

  const invalid = validateClientLogoInput(input);
  if (invalid) return { ok: false, error: invalid };

  const existing = input.id ? await findClientLogo(input.id) : null;
  if (input.id && !existing) return { ok: false, error: "missing" };

  const data = rowFromInput(input, existing, user.id);
  if (existing) {
    await updateClientLogoRow(existing.id, data);
    revalidateClientLogos();
    return { ok: true, id: existing.id };
  }

  const count = await clientLogoCount();
  const created = await insertClientLogo({
    ...data,
    sortOrder: input.sortOrder || count,
  });
  revalidateClientLogos();
  return { ok: true, id: created.id };
}

export async function setClientLogoActive(formData: FormData) {
  await requireCms();
  const id = String(formData.get("id") ?? "").trim();
  const isActive = formData.get("isActive") === "1";
  if (!id) redirect("/dashboard/cms/client-logos?error=missing");
  const existing = await findClientLogo(id);
  if (!existing) redirect("/dashboard/cms/client-logos?error=missing");
  await updateClientLogoRow(id, { isActive });
  revalidateClientLogos();
  redirect(`/dashboard/cms/client-logos?id=${id}&saved=1`);
}

export async function setClientLogoPermission(formData: FormData) {
  await requireCms();
  const id = String(formData.get("id") ?? "").trim();
  const permission = parseClientLogoPermission(formData.get("permission"));
  if (!id) redirect("/dashboard/cms/client-logos?error=missing");
  const existing = await findClientLogo(id);
  if (!existing) redirect("/dashboard/cms/client-logos?error=missing");
  if (permission === "approved" && !existing.filePath.trim()) {
    redirect("/dashboard/cms/client-logos?error=cannot_approve_without_logo");
  }
  await updateClientLogoRow(id, { permission });
  revalidateClientLogos();
  redirect(`/dashboard/cms/client-logos?id=${id}&saved=1`);
}

export async function moveClientLogo(formData: FormData) {
  await requireCms();
  const id = String(formData.get("id") ?? "").trim();
  const direction = String(formData.get("direction") ?? "") === "up" ? "up" : "down";
  if (!id) redirect("/dashboard/cms/client-logos?error=missing");
  await moveClientLogoRow(id, direction);
  revalidateClientLogos();
  redirect(`/dashboard/cms/client-logos?id=${id}`);
}

/** Persist a full display order without redirect (used by drag / in-table reorder). */
export async function reorderClientLogos(ids: string[]): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireCms();
  const unique = Array.from(new Set(ids.map((id) => id.trim()).filter(Boolean)));
  if (!unique.length) return { ok: false, error: "missing" };
  const existing = await listClientLogoRows();
  if (unique.length !== existing.length || unique.some((id) => !existing.some((row) => row.id === id))) {
    return { ok: false, error: "invalid_order" };
  }
  await reindexClientLogoOrder(unique);
  revalidateClientLogos();
  return { ok: true };
}

export async function deleteClientLogo(formData: FormData) {
  await requireCms();
  const id = String(formData.get("id") ?? "").trim();
  const existing = await findClientLogo(id);
  if (!existing) redirect("/dashboard/cms/client-logos?error=missing");
  await deleteClientLogoRow(id);
  revalidateClientLogos();
  redirect("/dashboard/cms/client-logos?deleted=1");
}
