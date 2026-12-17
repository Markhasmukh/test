import Link from "next/link";
import { CATEGORY_MAP, type CategorySlug } from "@/data/categories";
import { cn } from "@/lib/utils";

interface CategoryBadgeProps {
  categorySlug: CategorySlug;
  useShortLabel?: boolean;
  clickable?: boolean;
  className?: string;
}

export function CategoryBadge({
  categorySlug,
  useShortLabel = false,
  clickable = false,
  className,
}: CategoryBadgeProps) {
  const category = CATEGORY_MAP[categorySlug];
  const label = useShortLabel ? category.shortName : category.name;

  const badgeClasses = cn(
    "inline-flex items-center rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide shadow-sm transition-opacity",
    category.badgeBgClass,
    category.badgeTextClass,
    clickable && "hover:opacity-90",
    className
  );

  if (clickable) {
    return (
      <Link href={`/category/${category.slug}`} className={badgeClasses}>
        {label}
      </Link>
    );
  }

  return <span className={badgeClasses}>{label}</span>;
}
