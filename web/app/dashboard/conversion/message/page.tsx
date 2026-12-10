import { redirect } from "next/navigation";

export default function ConversionMessageRedirectPage() {
  redirect("/dashboard/conversion/review");
}
