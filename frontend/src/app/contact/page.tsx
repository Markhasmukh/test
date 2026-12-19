import type { Metadata } from "next";
import { Mail, ShieldAlert, Newspaper } from "lucide-react";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Contact Klientyora",
  description:
    "Reach Klientyora editorial, press, security disclosures, or advertising teams.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <section className="mx-auto max-w-[960px] px-4 sm:px-6 lg:px-8 pt-8 pb-16">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Contact" }]} />
      <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
        Contact Klientyora
      </h1>
      <p className="mt-4 text-base leading-relaxed text-slate-600">
        Reach the appropriate desk directly for story tips, corrections,
        contributor pitches, or partnership inquiries.
      </p>

      <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="rounded-2xl border-2 border-ink bg-white p-6 shadow-card">
          <Newspaper className="h-5 w-5 text-crimson" aria-hidden="true" />
          <h2 className="mt-3 text-base font-extrabold text-slate-900">
            Editorial &amp; Corrections
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Tips, briefings, and factual updates.
          </p>
          <a
            href="mailto:editorial@klientyora.com"
            data-analytics-event="contact_click"
            data-analytics-contact-desk="editorial"
            data-analytics-contact-method="mailto"
            className="mt-3 inline-block text-sm font-semibold text-crimson hover:underline"
          >
            editorial@klientyora.com
          </a>
        </div>

        <div className="rounded-2xl border-2 border-ink bg-white p-6 shadow-card">
          <Mail className="h-5 w-5 text-[#C2410C]" aria-hidden="true" />
          <h2 className="mt-3 text-base font-extrabold text-slate-900">
            Partnerships &amp; Ads
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Newsletter sponsorships and media kit requests.
          </p>
          <a
            href="mailto:partners@klientyora.com"
            data-analytics-event="contact_click"
            data-analytics-contact-desk="partners"
            data-analytics-contact-method="mailto"
            className="mt-3 inline-block text-sm font-semibold text-crimson hover:underline"
          >
            partners@klientyora.com
          </a>
        </div>

        <div className="rounded-2xl border-2 border-ink bg-white p-6 shadow-card">
          <ShieldAlert className="h-5 w-5 text-[#A3123A]" aria-hidden="true" />
          <h2 className="mt-3 text-base font-extrabold text-slate-900">
            Security &amp; Legal
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Vulnerability reports and compliance inquiries.
          </p>
          <a
            href="mailto:security@klientyora.com"
            data-analytics-event="contact_click"
            data-analytics-contact-desk="security"
            data-analytics-contact-method="mailto"
            className="mt-3 inline-block text-sm font-semibold text-crimson hover:underline"
          >
            security@klientyora.com
          </a>
        </div>
      </div>
    </section>
  );
}
