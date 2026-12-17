import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Cookie Policy",
  description:
    "How Klientyora handles essential browser storage and minimizes invasive tracking cookies.",
  path: "/cookie-policy",
});

export default function CookiePolicyPage() {
  return (
    <section className="mx-auto max-w-[820px] px-4 sm:px-6 lg:px-8 pt-8 pb-16">
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Cookie Policy" }]}
      />
      <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
        Cookie Policy
      </h1>
      <p className="mt-2 text-xs text-slate-500">Last updated: December 16, 2026</p>

      <div className="mt-6 space-y-5 text-sm sm:text-base leading-relaxed text-slate-700">
        <p>
          Klientyora is engineered with a privacy-first architecture and avoids
          cross-site behavioral advertising trackers.
        </p>
        <h2 className="text-lg font-extrabold text-slate-900">
          Essential Functionality Only
        </h2>
        <p>
          Any browser storage used on the site is strictly limited to
          first-party navigation state and optional configured analytics. No
          unconfigured third-party advertising trackers are active on Klientyora.
        </p>
      </div>
    </section>
  );
}
