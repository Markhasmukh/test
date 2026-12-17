import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Advertising & Partnerships",
  description:
    "Partner with Klientyora to reach software engineers, AI builders, security leaders, and digital business decision-makers.",
  path: "/advertising",
});

export default function AdvertisingPage() {
  return (
    <section className="mx-auto max-w-[960px] px-4 sm:px-6 lg:px-8 pt-8 pb-16">
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Advertising" }]}
      />
      <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
        Advertising &amp; Brand Partnerships
      </h1>
      <p className="mt-4 text-base leading-relaxed text-slate-600">
        Klientyora connects developer tools, cloud platforms, security vendors,
        and B2B technology brands with an international readership of builders
        and technical leaders.
      </p>

      <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl border-2 border-ink bg-white p-6">
          <h2 className="text-lg font-extrabold text-slate-900">
            Newsletter Sponsorships
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            High-clarity placements inside our weekly briefing—no cluttered
            popups or intrusive interstitials.
          </p>
        </div>
        <div className="rounded-2xl border-2 border-ink bg-white p-6">
          <h2 className="text-lg font-extrabold text-slate-900">
            Labeled Technical Briefs
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Sponsored technical showcases clearly marked as partner content,
            preserving strict editorial separation.
          </p>
        </div>
      </div>

      <div className="mt-8">
        <Link
          href="/contact"
          className="inline-flex items-center rounded-full bg-vermilion hover:bg-vermilion-dark px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:opacity-95"
        >
          Request Media Kit
        </Link>
      </div>
    </section>
  );
}
