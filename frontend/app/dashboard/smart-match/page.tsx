import { redirect } from "next/navigation";

export default function SmartMatchRedirectPage() {
  redirect("/dashboard/properties?focus=ai");
}
