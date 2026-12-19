import { Playfair_Display } from "next/font/google";
import Link from "next/link";
import { cn } from "@/lib/utils";

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["800", "900"],
  display: "swap",
});

/** Five thin hairlines stacked, like a newspaper section rule. */
function Rules({ className, color = "rgba(20,20,26,0.55)" }: { className?: string; color?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("h-[19px] min-w-6 flex-1", className)}
      style={{
        backgroundImage:
          `repeating-linear-gradient(to bottom, ${color} 0 1px, transparent 1px 4.5px)`,
      }}
    />
  );
}

interface RuledHeadingProps {
  id: string;
  title: string;
  color?: string;
  /** Optional small link under the title, e.g. "View all". */
  href?: string;
  hrefLabel?: string;
  /** Use on dark backgrounds. */
  dark?: boolean;
  className?: string;
  analyticsCategorySlug?: string;
  analyticsCategoryName?: string;
  analyticsLinkLocation?: string;
}

export function RuledHeading({
  id,
  title,
  color = "#A50E24",
  href,
  hrefLabel = "View all",
  dark = false,
  className,
  analyticsCategorySlug,
  analyticsCategoryName,
  analyticsLinkLocation,
}: RuledHeadingProps) {
  return (
    <div className={cn("mb-7", className)}>
      <div className="flex items-center gap-5 sm:gap-7">
        <Rules color={dark ? "rgba(255,255,255,0.18)" : undefined} />
        <h2
          id={id}
          className={cn(
            playfair.className,
            "min-w-0 max-w-[78%] text-balance text-center text-[28px] sm:text-[38px] font-black leading-none tracking-[-0.01em]"
          )}
          style={{ color }}
        >
          {title}
        </h2>
        <Rules color={dark ? "rgba(255,255,255,0.18)" : undefined} />
      </div>
      {href && (
        <div className="mt-2.5 text-center">
          <Link
            href={href}
            data-analytics-event={
              analyticsCategorySlug && analyticsLinkLocation
                ? "category_click"
                : undefined
            }
            data-analytics-category-slug={analyticsCategorySlug}
            data-analytics-category-name={analyticsCategoryName}
            data-analytics-link-location={analyticsLinkLocation}
            className={cn(
              "text-[11px] font-bold uppercase tracking-[0.18em] transition-colors",
              dark ? "text-white/50 hover:text-white" : "text-slate-500 hover:text-slate-900"
            )}
          >
            {hrefLabel} →
          </Link>
        </div>
      )}
    </div>
  );
}
