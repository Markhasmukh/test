import { z } from "zod";

const fallback = process.env.NODE_ENV === "production" ? "database" : "demo";
export const contentSource = z.enum(["database", "demo"]).parse(
  process.env.CONTENT_SOURCE ?? fallback
);
