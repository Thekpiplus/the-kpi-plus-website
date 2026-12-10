import { redirect } from "next/navigation";

export default function SystemsIntegrationsRedirectPage() {
  redirect("/dashboard/systems/readiness");
}
