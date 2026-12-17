import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Terms of Use",
  description:
    "Terms of Use governing access to Klientyora editorial articles, code examples, and services.",
  path: "/terms",
});

export default function TermsPage() {
  return (
    <section className="mx-auto max-w-[820px] px-4 sm:px-6 lg:px-8 pt-8 pb-16">
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Terms of Use" }]}
      />
      <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
        Terms of Use
      </h1>
      <p className="mt-2 text-xs text-slate-500">Last updated: December 16, 2026</p>

      <div className="mt-6 space-y-5 text-sm sm:text-base leading-relaxed text-slate-700">
        <p>
          By accessing Klientyora (klientyora.com), you agree to use published
          articles, benchmarks, and educational code examples responsibly and in
          compliance with applicable law.
        </p>
        <h2 className="text-lg font-extrabold text-slate-900">
          Editorial Content &amp; Code Snippets
        </h2>
        <p>
          All editorial articles and graphics remain the intellectual property
          of Klientyora unless attributed otherwise. Technical guides and code
          snippets are provided for educational purposes without warranty;
          always validate security and reliability before deploying into
          production environments.
        </p>
      </div>
    </section>
  );
}
