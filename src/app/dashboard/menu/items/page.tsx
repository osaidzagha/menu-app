import { redirect } from "next/navigation";

// The menu editor replaced the separate Items page.
export default function ItemsRedirect() {
  redirect("/dashboard/menu");
}
