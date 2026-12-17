import "server-only";
import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  DB_ENVIRONMENT: z.enum(["local", "test", "staging", "production"]),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(20).default(5),
  DB_IDLE_TIMEOUT_MS: z.coerce.number().int().min(1000).max(300000).default(30000),
  DB_CONNECTION_TIMEOUT_MS: z.coerce.number().int().min(100).max(60000).default(5000),
  DB_QUERY_TIMEOUT_MS: z.coerce.number().int().min(100).max(120000).default(10000),
  DB_SSL_MODE: z.enum(["disable", "require"]).default("disable"),
});

export function readDbEnv() {
  const env = envSchema.parse(process.env);
  if ((env.DB_ENVIRONMENT === "staging" || env.DB_ENVIRONMENT === "production") && env.DB_SSL_MODE !== "require") {
    throw new Error("DB_SSL_MODE=require is required for staging and production database connections.");
  }
  return env;
}
