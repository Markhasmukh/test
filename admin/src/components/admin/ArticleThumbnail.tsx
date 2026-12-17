import Image from "next/image";
import { ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function ArticleThumbnail({
  src,
  alt,
  size = "md",
  className,
}: {
  src?: string;
  alt: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const dims =
    size === "sm"
      ? "h-10 w-16 rounded-lg"
      : size === "lg"
        ? "aspect-[16/9] w-full rounded-xl"
        : "h-12 w-[76px] rounded-lg";

  return (
    <div
      className={cn(
        "relative shrink-0 overflow-hidden border border-border bg-slate-100",
        dims,
        className
      )}
    >
      {src ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes="(max-width: 768px) 160px, 240px"
          className="object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-slate-400">
          <ImageIcon className="h-4 w-4" aria-hidden="true" />
        </div>
      )}
    </div>
  );
}
