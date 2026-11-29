import { requirePortalUser } from "@/lib/portal/auth";

export default async function JobsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requirePortalUser();
  return children;
}
