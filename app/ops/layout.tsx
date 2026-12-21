import Link from "next/link";
import { getOpsConfigFlags } from "@/lib/ops/page-data";

export const dynamic = "force-dynamic";

export default function OpsLayout({ children }: { children: React.ReactNode }) {
  const flags = getOpsConfigFlags();

  return (
    <div className="min-h-screen bg-neutral-50 text-black">
      <header className="sticky top-0 z-40 border-b border-black/10 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-black/50">
              Staff only
            </p>
            <Link href="/ops" className="text-xl font-bold tracking-tight">
              Shico Ops
            </Link>
          </div>
          <nav className="flex items-center gap-5 text-sm font-semibold" aria-label="Operations">
            <Link href="/ops" className="hover:text-accent">
              Live feed
            </Link>
            <Link href="/ops/settings" className="hover:text-accent">
              Rate card
            </Link>
          </nav>
        </div>
      </header>
      {!flags.openai ? (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-950">
          OpenAI is not configured. Voice notes still save; transcription and AI quoting stay off until{" "}
          <code className="font-mono">OPENAI_API_KEY</code> is set on the server.
        </div>
      ) : null}
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</div>
    </div>
  );
}
