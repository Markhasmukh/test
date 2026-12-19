import Link from "next/link";
import { CATEGORIES } from "@/data/categories";

export default function NotFound() {
  return (
    <section className="mx-auto max-w-[780px] px-4 sm:px-6 lg:px-8 py-20 text-center">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-crimson">
        404 · PAGE NOT FOUND
      </p>
      <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
        We couldn&apos;t find that page
      </h1>
      <p className="mt-3 text-sm sm:text-base text-slate-600">
        The article or route you requested may have moved. Browse the latest
        stories on Klientyora or jump into a category below.
      </p>

      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="rounded-full bg-ink px-6 py-2.5 text-sm font-semibold text-white hover:opacity-95"
        >
          Back to Homepage
        </Link>
        <Link
          href="/search"
          className="rounded-full border-2 border-ink bg-white px-6 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Search Articles
        </Link>
      </div>

      <div className="mt-10 flex flex-wrap justify-center gap-2">
        {CATEGORIES.map((cat) => (
          <Link
            key={cat.slug}
            href={`/category/${cat.slug}`}
            data-analytics-event="category_click"
            data-analytics-category-slug={cat.slug}
            data-analytics-category-name={cat.name}
            data-analytics-link-location="not_found"
            className="rounded-full bg-slate-100 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
          >
            {cat.name}
          </Link>
        ))}
      </div>
    </section>
  );
}
