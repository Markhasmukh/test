import Link from "next/link";
import {
  BarChart3,
  BrainCircuit,
  ChevronRight,
  Code2,
  GitBranch,
  Rocket,
  Shield,
} from "lucide-react";
import { CATEGORIES, type CategorySlug } from "@/data/categories";
import { cn } from "@/lib/utils";

const CATEGORY_ICONS: Record<CategorySlug, React.ReactNode> = {
  "artificial-intelligence": <BrainCircuit className="h-6 w-6" aria-hidden="true" />,
  "software-development": <Code2 className="h-6 w-6" aria-hidden="true" />,
  "open-source": <GitBranch className="h-6 w-6" aria-hidden="true" />,
  "startups-saas": <Rocket className="h-6 w-6" aria-hidden="true" />,
  cybersecurity: <Shield className="h-6 w-6" aria-hidden="true" />,
  "digital-business": <BarChart3 className="h-6 w-6" aria-hidden="true" />,
};

export function CategoryStrip() {
  return (
    <section
      aria-label="Explore editorial categories"
      className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 py-3"
    >
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {CATEGORIES.map((category) => (
          <Link
            key={category.slug}
            href={`/category/${category.slug}`}
            data-analytics-event="category_click"
            data-analytics-category-slug={category.slug}
            data-analytics-category-name={category.name}
            data-analytics-link-location="category_strip"
            className={cn(
              "group flex min-h-[60px] items-center gap-2.5 rounded-2xl border-2 px-3 py-2.5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card-hover",
              category.softCardBgClass,
              category.softCardBorderClass
            )}
          >
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white [&_svg]:h-5 [&_svg]:w-5"
              style={{ backgroundColor: category.accentHex }}
            >
              {CATEGORY_ICONS[category.slug]}
            </div>
            <span className="min-w-0 flex-1 text-[14px] font-extrabold leading-tight text-slate-950">
              {category.name}
            </span>
            <ChevronRight
              className="h-4 w-4 shrink-0 text-ink transition-transform duration-200 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        ))}
      </div>
    </section>
  );
}
