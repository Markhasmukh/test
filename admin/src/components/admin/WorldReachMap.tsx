import { cn } from "@/lib/utils";

/** Stylized dotted continent matrix matching the pine & gold aesthetic. */
const CONTINENT_DOTS: Array<[number, number]> = [
  // North America
  [26, 28], [32, 26], [38, 25], [44, 26], [50, 28], [56, 30],
  [28, 34], [34, 33], [40, 32], [46, 33], [52, 34], [58, 35],
  [34, 40], [40, 39], [46, 40], [52, 41], [44, 46], [48, 48],
  // South America
  [58, 60], [64, 58], [70, 60], [60, 66], [66, 65], [72, 66],
  [64, 72], [68, 73], [66, 79], [64, 85],
  // Europe
  [102, 26], [108, 24], [114, 25], [120, 24], [126, 26],
  [104, 32], [110, 31], [116, 32], [122, 32], [108, 37], [115, 37],
  // Africa
  [104, 46], [110, 45], [116, 45], [122, 47],
  [106, 52], [112, 52], [118, 52], [124, 54],
  [112, 59], [118, 59], [122, 64], [116, 66], [118, 72],
  // Asia
  [134, 24], [142, 23], [150, 24], [158, 25], [166, 26], [174, 27],
  [132, 30], [140, 30], [148, 30], [156, 31], [164, 32], [172, 33],
  [136, 37], [144, 37], [152, 38], [160, 38], [168, 39], [176, 40],
  [144, 44], [152, 45], [160, 45], [166, 47], [152, 51], [158, 52],
  // Oceania
  [172, 66], [178, 65], [184, 67], [175, 72], [182, 72], [188, 78],
];

interface WorldReachMapProps {
  compact?: boolean;
  showLabels?: boolean;
  className?: string;
}

export function WorldReachMap({
  compact = false,
  showLabels = false,
  className,
}: WorldReachMapProps) {
  return (
    <svg
      viewBox="0 0 212 98"
      className={cn("w-full h-auto select-none", className)}
      role="img"
      aria-label="Global editorial readership reach map"
    >
      {/* Muted sage-pine continent dot matrix */}
      {CONTINENT_DOTS.map(([cx, cy], idx) => (
        <circle
          key={idx}
          cx={cx}
          cy={cy}
          r={compact ? 1.15 : 1.3}
          fill="#6C8482"
          opacity={compact ? 0.55 : 0.65}
        />
      ))}

      {/* Gold curved readership/newsroom arcs */}
      <path
        d="M 48 39 Q 78 16 108 31"
        fill="none"
        stroke="#D49E35"
        strokeWidth={compact ? 1.1 : 1.35}
        strokeDasharray="2.5 2"
      />
      <path
        d="M 108 31 Q 132 22 152 46"
        fill="none"
        stroke="#D49E35"
        strokeWidth={compact ? 1.0 : 1.25}
      />
      {!compact && (
        <path
          d="M 48 39 Q 112 10 176 39"
          fill="none"
          stroke="#D49E35"
          strokeWidth="1"
          strokeDasharray="2 2.5"
          opacity="0.7"
        />
      )}

      {/* Gold pins */}
      {[
        { x: 48, y: 39, label: "NEW YORK" },
        { x: 108, y: 31, label: "LONDON" },
        { x: 152, y: 46, label: "BENGALURU" },
      ].map((hub, idx) => (
        <g key={hub.label}>
          <circle
            cx={hub.x}
            cy={hub.y}
            r={compact ? 2.4 : 3}
            fill="#D49E35"
          />
          <circle
            cx={hub.x}
            cy={hub.y}
            r={compact ? 4.4 : 5.5}
            fill="none"
            stroke="#D49E35"
            strokeWidth="0.8"
            opacity="0.45"
          />
          {showLabels && idx !== 1 && (
            <text
              x={hub.x}
              y={hub.y + 9.5}
              textAnchor="middle"
              className="fill-white text-[5.2px] font-bold tracking-wider"
            >
              {hub.label}
            </text>
          )}
          {showLabels && idx === 1 && (
            <text
              x={hub.x}
              y={hub.y - 6.5}
              textAnchor="middle"
              className="fill-[#EED49B] text-[4.8px] font-bold tracking-wider"
            >
              {hub.label}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}
