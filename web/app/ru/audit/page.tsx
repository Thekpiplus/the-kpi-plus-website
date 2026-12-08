import { AuditView } from "@/components/AuditView";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("/ru/audit");

export default function RuAuditPage() {
  return <AuditView locale="ru" />;
}
