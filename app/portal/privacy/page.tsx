import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy | Client portal | The Shico Group",
};

export default function PrivacyPage() {
  return (
    <article className="max-w-2xl">
      <div className="mb-6 h-1 w-12 bg-accent" />
      <h1 className="mb-6 text-3xl font-bold tracking-tight">Privacy notice</h1>
      <div className="space-y-4 text-base leading-relaxed text-black/80">
        <p>
          Shico Distributors CC is the responsible party for this client portal
          under POPIA.
        </p>
        <p>
          We store your name, email, phone, site name, and job progress
          (stages, dates, and optional notes) so you can track your job.
        </p>
        <p>
          Access is limited to you and Shico staff. We do not use this
          information for marketing.
        </p>
        <p>
          Supabase processes this information for us. Hosting region: [REGION
          TBC].
        </p>
        <p>We keep this information for [RETENTION TBC].</p>
        <p>
          Information Officer: [CONTACT TBC]. You may ask us to correct or
          delete your login.
        </p>
        <p>
          You may complain to the Information Regulator (South Africa) if you
          are not satisfied with how we handle your information.
        </p>
        <p>
          We do not send portal data to OpenAI yet. This notice will be updated
          before any document parsing that uses OpenAI goes live.
        </p>
      </div>
    </article>
  );
}
