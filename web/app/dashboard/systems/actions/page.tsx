import { redirect } from "next/navigation";

export default function SystemsActionsRedirectPage() {
  redirect("/dashboard/systems/issues");
}
