import { AuditView } from "@/components/AuditView";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor("/en/audit");

export default function EnAuditPage() {
  return <AuditView locale="en" />;
}
