import Image from "next/image";
import { cn } from "@/lib/utils";

const AVATAR_TONES = [
  "bg-cobalt-soft text-cobalt",
  "bg-violet-100 text-violet-700",
  "bg-teal-50 text-teal-700",
  "bg-amber-50 text-amber-700",
  "bg-rose-50 text-rose-700",
  "bg-cyan-50 text-cyan-700",
];

function toneForName(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

export function AuthorAvatar({
  name,
  avatar,
  size = "md",
  className,
}: {
  name: string;
  avatar?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
}) {
  const sizeClass =
    size === "xs"
      ? "h-6 w-6 text-[10px]"
      : size === "sm"
        ? "h-8 w-8 text-[11px]"
        : size === "lg"
          ? "h-12 w-12 text-[15px]"
          : size === "xl"
            ? "h-16 w-16 text-[20px]"
            : "h-9 w-9 text-[12px]";

  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border font-bold select-none",
        !avatar && toneForName(name),
        avatar && "bg-slate-100",
        sizeClass,
        className
      )}
    >
      {avatar ? (
        <Image
          src={avatar}
          alt={name}
          fill
          sizes="64px"
          className="object-cover"
        />
      ) : (
        <span>{initials || "K"}</span>
      )}
    </div>
  );
}
