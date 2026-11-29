import { requireStaffAal2 } from "@/lib/portal/auth";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireStaffAal2();
  return children;
}
