import { redirect } from "next/navigation";

/** The old account page is now the member dashboard; settings live at /account/settings. */
export default function AccountPage() {
  redirect("/dashboard");
}
