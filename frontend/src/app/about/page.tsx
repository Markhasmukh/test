import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { AUTHORS } from "@/data/authors";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { NewsletterBanner } from "@/components/newsletter/NewsletterBanner";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "About Klientyora",
  description:
    "Learn about Klientyora, an independent international technology publication covering AI, software engineering, open source, startups, cybersecurity, and digital business.",
  path: "/about",
});

export default function AboutPage() {
  const editorialTeam = Object.values(AUTHORS);

  return (
    <>
      <section className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 pt-8 pb-8">
        <Breadcrumbs
          items={[{ label: "Home", href: "/" }, { label: "About Klientyora" }]}
        />

        <div className="max-w-3xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-crimson">
            ABOUT KLIENTYORA
          </p>
          <h1 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Independent Technology Journalism for Builders and Decision-Makers
          </h1>
          <p className="mt-4 text-base sm:text-lg leading-relaxed text-slate-600">
            Klientyora (klientyora.com) is an independent international
            technology media publication covering artificial intelligence,
            software development, open-source infrastructure, startups and SaaS,
            cybersecurity, and digital business.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-2xl border-2 border-ink bg-white p-6">
            <h2 className="text-lg font-extrabold text-slate-900">
              Editorial Independence
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Our reporting, comparisons, and architectural guides are produced
              independently from commercial sponsorships. Sponsored content is
              always clearly labeled.
            </p>
          </div>
          <div className="rounded-2xl border-2 border-ink bg-white p-6">
            <h2 className="text-lg font-extrabold text-slate-900">
              Technical Rigor
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Every engineering tutorial, security briefing, and SaaS analysis
              cites primary documentation, benchmarks, or verifiable research.
            </p>
          </div>
          <div className="rounded-2xl border-2 border-ink bg-white p-6">
            <h2 className="text-lg font-extrabold text-slate-900">
              Corrections Policy
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              When technical specifications or facts change, we update stories
              transparently with revised timestamps and clear attribution.
            </p>
          </div>
        </div>

        {/* Editorial Team */}
        <div className="mt-14">
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Editorial Team
          </h2>
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            {editorialTeam.map((member) => (
              <div
                key={member.id}
                id={member.id}
                className="scroll-mt-24 rounded-3xl border-2 border-ink bg-white p-6 shadow-card flex items-start gap-5"
              >
                <div className="relative h-16 w-16 overflow-hidden rounded-full ring-2 ring-slate-100 shrink-0">
                  <Image
                    src={member.avatar}
                    alt={member.name}
                    fill
                    sizes="64px"
                    className="object-cover"
                  />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    {member.name}
                  </h3>
                  <p className="text-xs font-semibold text-crimson">
                    {member.role} · {member.location}
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {member.bio}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {member.expertise.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10">
          <Link
            href="/contact"
            className="inline-flex items-center rounded-full bg-ink px-6 py-2.5 text-sm font-semibold text-white hover:opacity-95"
          >
            Contact the Editorial Desk
          </Link>
        </div>
      </section>

      <NewsletterBanner id="newsletter-about" />
    </>
  );
}
