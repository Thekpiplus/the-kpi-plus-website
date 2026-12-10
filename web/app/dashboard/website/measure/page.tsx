import { redirect } from "next/navigation";

export default function WebsiteMeasureRedirectPage() {
  redirect("/dashboard/website/reports");
}
