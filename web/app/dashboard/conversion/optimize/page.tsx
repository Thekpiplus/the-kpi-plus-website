import { redirect } from "next/navigation";

export default function ConversionOptimizeRedirectPage() {
  redirect("/dashboard/conversion/experiments");
}
