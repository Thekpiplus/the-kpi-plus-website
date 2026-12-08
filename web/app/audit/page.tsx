import { AuditView } from "@/components/AuditView";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("/audit");

export default function AuditPage() {
  return <AuditView locale="th" />;
}
