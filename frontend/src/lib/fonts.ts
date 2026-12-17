import { Source_Serif_4 } from "next/font/google";

/** Serif used for newspaper-style headlines (Latest Articles, Development). */
export const headlineSerif = Source_Serif_4({
  subsets: ["latin"],
  weight: ["700"],
  display: "swap",
});

/** Regular-weight serif for descriptions under serif headlines. */
export const bodySerif = Source_Serif_4({
  subsets: ["latin"],
  weight: ["400"],
  display: "swap",
});

/** Bold italic serif, for large list numbers (e.g. sidebar Latest News). */
export const headlineSerifItalic = Source_Serif_4({
  subsets: ["latin"],
  weight: ["700"],
  style: ["italic"],
  display: "swap",
});
