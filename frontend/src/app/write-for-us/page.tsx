import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Write for Us",
  description:
    "Pitch technical guides, open-source architecture deep dives, security research, or SaaS benchmarks to the Klientyora editorial team.",
  path: "/write-for-us",
});

export default function WriteForUsPage() {
  return (
    <section className="mx-auto max-w-[960px] px-4 sm:px-6 lg:px-8 pt-8 pb-16">
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Write for Us" }]}
      />
      <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
        Write for Klientyora
      </h1>
      <p className="mt-4 text-base leading-relaxed text-slate-600">
        We welcome deeply practical, evidence-backed articles from software
        engineers, security researchers, open-source maintainers, and founders.
      </p>

      <div className="mt-8 space-y-6 text-sm sm:text-base leading-relaxed text-slate-700">
        <div className="rounded-2xl border-2 border-ink bg-white p-6">
          <h2 className="text-lg font-extrabold text-slate-900">
            What We Publish
          </h2>
          <ul className="mt-3 list-disc pl-5 space-y-2">
            <li>Production engineering tutorials with tested code and benchmarks.</li>
            <li>Architectural comparisons grounded in measurable trade-offs.</li>
            <li>Threat intelligence, IAM rollouts, and supply-chain security guides.</li>
            <li>Candid SaaS economics, pricing lessons, and digital business research.</li>
          </ul>
        </div>

        <div className="rounded-2xl border-2 border-ink bg-white p-6">
          <h2 className="text-lg font-extrabold text-slate-900">
            Editorial Standards
          </h2>
          <p className="mt-2">
            We do not accept undisclosed promotional guest posts, link-insertion
            schemes, or unverified AI-generated summaries. Every submission
            undergoes technical review and source verification.
          </p>
          <Link
            href="/contact"
            className="mt-4 inline-flex items-center rounded-full bg-ink px-5 py-2 text-xs font-semibold text-white hover:opacity-95"
          >
            Submit an Editorial Pitch
          </Link>
        </div>
      </div>
    </section>
  );
}
