import { AuditView } from "@/components/AuditView";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("/zh/audit");

export default function ZhAuditPage() {
  return <AuditView locale="zh" />;
}
