import { redirect } from "next/navigation";

export default function ManagementModelRedirectPage() {
  redirect("/dashboard/management/operations");
}
