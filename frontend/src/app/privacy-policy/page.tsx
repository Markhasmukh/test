import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Privacy Policy",
  description:
    "Klientyora privacy practices covering newsletter subscriptions, minimal telemetry, and reader data rights.",
  path: "/privacy-policy",
});

export default function PrivacyPolicyPage() {
  return (
    <section className="mx-auto max-w-[820px] px-4 sm:px-6 lg:px-8 pt-8 pb-16">
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Privacy Policy" }]}
      />
      <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
        Privacy Policy
      </h1>
      <p className="mt-2 text-xs text-slate-500">Last updated: December 16, 2026</p>

      <div className="mt-6 space-y-5 text-sm sm:text-base leading-relaxed text-slate-700">
        <p>
          Klientyora respects reader privacy. We collect only the information
          needed to deliver requested services—such as your email address when
          you voluntarily subscribe to the Klientyora weekly newsletter.
        </p>
        <h2 className="text-lg font-extrabold text-slate-900">
          Information We Collect
        </h2>
        <p>
          When newsletter delivery is enabled, submitted email addresses are
          used exclusively to send weekly editorial digests and essential
          service updates. You may unsubscribe at any time via the link in any
          edition.
        </p>
        <h2 className="text-lg font-extrabold text-slate-900">
          Third-Party Links &amp; Data Sales
        </h2>
        <p>
          Klientyora does not sell personal reader data to data brokers. Articles
          include outbound links to primary documentation and cited sources
          governed by their respective privacy policies.
        </p>
      </div>
    </section>
  );
}
