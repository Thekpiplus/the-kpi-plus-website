import { AuditSectionHost } from "@/components/AuditSection";
import { SiteShell } from "@/components/SiteShell";
import { localizePath, type Locale } from "@/lib/seo";

/** Dedicated hotel performance audit page — same form as the home `#audit` section. */
export function AuditView({ locale }: { locale: Locale }) {
  return (
    <SiteShell locale={locale} route={localizePath("/audit", locale)} hideFaqs>
      <AuditSectionHost locale={locale} />
    </SiteShell>
  );
}
