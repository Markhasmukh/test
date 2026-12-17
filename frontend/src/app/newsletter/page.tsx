import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { NewsletterBanner } from "@/components/newsletter/NewsletterBanner";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Weekly Technology Newsletter",
  description:
    "Subscribe to the Klientyora Weekly Briefing for curated analysis on AI agents, software architecture, open source, startups, cybersecurity, and digital business.",
  path: "/newsletter",
});

export default function NewsletterPage() {
  return (
    <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 pt-8 pb-6">
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Newsletter" }]}
      />
      <div className="max-w-2xl mb-4">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-crimson">
          KLIENTYORA WEEKLY BRIEFING
        </p>
        <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
          Stay Ahead Without the Noise
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          Every week our editors distill key engineering benchmarks, open-source
          releases, security advisories, and SaaS economics into one concise
          digest.
        </p>
      </div>

      <div className="-mx-4 sm:-mx-6 lg:-mx-8">
        <NewsletterBanner id="newsletter-dedicated" />
      </div>
    </section>
  );
}
