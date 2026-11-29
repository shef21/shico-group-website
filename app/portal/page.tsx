import { getVerifiedPortalUser, redirectPortalHome } from "@/lib/portal/auth";
import { redirect } from "next/navigation";

export default async function PortalIndexPage() {
  const user = await getVerifiedPortalUser();

  if (!user) {
    redirect("/portal/login");
  }

  redirectPortalHome(user);
}
