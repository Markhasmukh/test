import Image from "next/image";
import Link from "next/link";
import {
  BarChart3,
  BrainCircuit,
  Code2,
  GitBranch,
  Rocket,
  Shield,
} from "lucide-react";
import type { CategoryDefinition, CategorySlug } from "@/data/categories";
import { Breadcrumbs } from "@/components/shared/Breadcrumbs";
import { cn } from "@/lib/utils";

const HERO_ICONS: Record<CategorySlug, React.ReactNode> = {
  "artificial-intelligence": <BrainCircuit className="h-5 w-5" aria-hidden="true" />,
  "software-development": <Code2 className="h-5 w-5" aria-hidden="true" />,
  "open-source": <GitBranch className="h-5 w-5" aria-hidden="true" />,
  "startups-saas": <Rocket className="h-5 w-5" aria-hidden="true" />,
  cybersecurity: <Shield className="h-5 w-5" aria-hidden="true" />,
  "digital-business": <BarChart3 className="h-5 w-5" aria-hidden="true" />,
};

export function CategoryHero({
  category,
  articleCount,
}: {
  category: CategoryDefinition;
  articleCount: number;
}) {
  return (
    <section
      aria-labelledby="category-title"
      className="mx-auto max-w-[1280px] px-4 pt-6 pb-4 sm:px-6 lg:px-8"
    >
      <div className="mb-5 border-b border-slate-300 pb-3">
        <Breadcrumbs
          items={[
            { label: "Home", href: "/" },
            { label: "Categories", href: "/categories" },
            { label: category.name },
          ]}
        />
      </div>

      <div
        className={cn(
          "relative overflow-hidden rounded-3xl bg-gradient-to-br text-white shadow-xl",
          category.heroGradientClass
        )}
      >
        <div className="absolute inset-0">
          <Image
            src={category.heroImage}
            alt={`${category.name} editorial visual`}
            fill
            priority
            sizes="(max-width: 1280px) 100vw, 1280px"
            className="object-cover object-right opacity-55"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#060B19] via-[#060B19]/85 to-transparent"
          />
        </div>

        {category.slug === "software-development" && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-15"
            style={{
              backgroundImage:
                "linear-gradient(rgba(192,132,252,0.25) 1px, transparent 1px), linear-gradient(90deg, rgba(192,132,252,0.25) 1px, transparent 1px)",
              backgroundSize: "32px 32px",
            }}
          />
        )}
        {category.slug === "cybersecurity" && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                "radial-gradient(rgba(244,114,182,0.4) 1px, transparent 1px)",
              backgroundSize: "20px 20px",
            }}
          />
        )}

        <div className="relative z-10 grid grid-cols-1 items-end gap-8 p-6 sm:p-10 lg:grid-cols-12 lg:p-12">
          <div className="lg:col-span-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold backdrop-blur-md">
              <span style={{ color: category.secondaryHex }}>
                {HERO_ICONS[category.slug]}
              </span>
              <span>{category.name} Vertical</span>
              <span className="text-white/40">•</span>
              <span className="text-slate-200">{articleCount} Stories</span>
            </div>

            <h1
              id="category-title"
              className="mt-4 text-3xl font-extrabold leading-[1.12] tracking-tight text-white sm:text-4xl lg:text-[42px]"
            >
              {category.name}
            </h1>
            <p className="mt-2 text-base font-semibold text-slate-200 sm:text-lg">
              {category.tagline}
            </p>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-[15px]">
              {category.description}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-2">
              <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Subtopics:
              </span>
              {category.subtopics.map((topic) => (
                <Link
                  key={topic}
                  href={`#topic-${encodeURIComponent(topic.toLowerCase().replace(/\s+/g, "-"))}`}
                  className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-slate-100 transition-colors hover:bg-white/20"
                >
                  {topic}
                </Link>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4 lg:text-right">
            <div className="inline-block max-w-xs rounded-2xl border border-white/15 bg-white/10 p-4 text-left backdrop-blur-md">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Editorial Coverage
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                {category.editorialFocus}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
