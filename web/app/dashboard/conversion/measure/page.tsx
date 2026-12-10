import { redirect } from "next/navigation";

export default function WebsiteMeasureRedirectPage() {
  redirect("/dashboard/conversion/reports");
}
