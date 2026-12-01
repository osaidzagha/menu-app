import { redirect } from "next/navigation";

// The menu editor replaced the separate Categories page.
export default function CategoriesRedirect() {
  redirect("/dashboard/menu");
}
