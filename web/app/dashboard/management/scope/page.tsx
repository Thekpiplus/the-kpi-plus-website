import { redirect } from "next/navigation";

export default function ManagementScopeRedirectPage() {
  redirect("/dashboard/management/properties");
}
