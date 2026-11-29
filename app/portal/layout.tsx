import Link from "next/link";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Client portal | The Shico Group",
  description: "Track your Shico job progress.",
};

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen min-w-0 flex-col overflow-x-hidden bg-white text-black">
      <header className="border-b border-black/10 bg-white">
        <div className="mx-auto flex h-16 w-full min-w-0 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/portal" className="text-base font-semibold tracking-tight">
            Client portal
          </Link>
          <Link
            href="/portal/privacy"
            className="text-sm font-medium text-accent hover:opacity-80"
          >
            Privacy
          </Link>
        </div>
      </header>
      <main id="portal-main" className="mx-auto w-full min-w-0 max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {children}
      </main>
    </div>
  );
}
