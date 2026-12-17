import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { z } from "zod";
import { CATEGORIES, type CategoryDefinition } from "../data/categories.ts";

const categorySeedSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().min(1), shortName: z.string().min(1), navLabel: z.string().min(1),
  exploreCardLabel: z.string().min(1), tagline: z.string().min(1),
  description: z.string().min(1), editorialFocus: z.string().min(1),
  subtopics: z.array(z.string().min(1)), heroImage: z.string().min(1),
  exploreCardImage: z.string().min(1), metaTitle: z.string().min(1),
  metaDescription: z.string().min(1),
});
for (const category of CATEGORIES) categorySeedSchema.parse(category);

const presentationKeys = [
  "accentHex", "secondaryHex", "badgeBgClass", "badgeTextClass", "softCardBgClass",
  "softCardBorderClass", "iconColorClass", "textAccentClass", "numberBadgeClass",
  "heroGradientClass", "exploreBorderGradient",
] as const;

function categoryValues(category: CategoryDefinition) {
  const presentation = Object.fromEntries(presentationKeys.map((key) => [key, category[key]]));
  return [
    category.slug, category.name, category.shortName, category.navLabel,
    category.exploreCardLabel, category.tagline, category.description,
    category.editorialFocus, JSON.stringify(category.subtopics), category.heroImage,
    category.exploreCardImage, category.metaTitle, category.metaDescription,
    JSON.stringify(presentation),
  ];
}

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.entries(value).sort(([a], [b]) => a.localeCompare(b))
      .map(([key, item]) => `${JSON.stringify(key)}:${stableJson(item)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

if (process.argv.includes("--check")) {
  if (CATEGORIES.length !== 6 || new Set(CATEGORIES.map((category) => category.slug)).size !== 6) {
    throw new Error("Category configuration must contain six unique categories.");
  }
  // The backend seeds from its own copy of the category file, while the
  // website renders from frontend/src/data/categories.ts. Fail if the two
  // copies have drifted apart, so a change made in one place isn't silently
  // missing from the other. (Skipped when only the backend is checked out,
  // e.g. inside the backend Docker image.)
  const backendCopy = fileURLToPath(new URL("../data/categories.ts", import.meta.url));
  const frontendCopy = fileURLToPath(new URL("../../../frontend/src/data/categories.ts", import.meta.url));
  if (existsSync(frontendCopy)) {
    const normalize = (text: string) => text.replace(/\r\n/g, "\n").trimEnd();
    if (normalize(readFileSync(backendCopy, "utf8")) !== normalize(readFileSync(frontendCopy, "utf8"))) {
      throw new Error(
        "backend/src/data/categories.ts and frontend/src/data/categories.ts differ. " +
          "Make the same change in both files (then add a migration if live categories must change)."
      );
    }
    console.log("Backend and frontend category files match.");
  }
  console.log("Category configuration validated (6 unique slugs); no database writes performed.");
  process.exit(0);
}

if (!process.env.DB_ENVIRONMENT || !["local", "test", "staging", "production"].includes(process.env.DB_ENVIRONMENT)) {
  throw new Error("Set DB_ENVIRONMENT to local, test, staging, or production.");
}
// Same production guard as the migration runner. The seed never overwrites
// existing categories, so it is safe to run once on a fresh production DB.
if (process.env.DB_ENVIRONMENT === "production") {
  if (process.env.ALLOW_PRODUCTION_MIGRATIONS !== "yes") {
    throw new Error("Refusing to seed production. Set ALLOW_PRODUCTION_MIGRATIONS=yes for this one run.");
  }
  if (process.env.DB_SSL_MODE !== "require") {
    throw new Error("DB_SSL_MODE=require is required for production seeding.");
  }
}

const connectionString = process.env.DATABASE_MIGRATION_URL;
if (!connectionString) throw new Error("Set DATABASE_MIGRATION_URL to the database you intend to seed.");
const client = new Client({ connectionString, application_name: "klientyora-category-seed", ssl: process.env.DB_SSL_MODE === "require" ? { rejectUnauthorized: true } : undefined });

try {
  await client.connect();
  await client.query("BEGIN");
  for (const category of CATEGORIES) {
    const values = categoryValues(category);
    const found = await client.query(
      `SELECT slug, name, short_name, nav_label, explore_card_label, tagline,
              description, editorial_focus, subtopics, hero_image, explore_card_image,
              meta_title, meta_description, presentation
         FROM categories WHERE slug = $1`, [category.slug]
    );
    if (found.rowCount) {
      const row = found.rows[0];
      const matches = row.name === values[1] && row.short_name === values[2] &&
        row.nav_label === values[3] && row.explore_card_label === values[4] &&
        row.tagline === values[5] && row.description === values[6] &&
        row.editorial_focus === values[7] && stableJson(row.subtopics) === stableJson(JSON.parse(values[8] as string)) &&
        row.hero_image === values[9] && row.explore_card_image === values[10] &&
        row.meta_title === values[11] && row.meta_description === values[12] &&
        stableJson(row.presentation) === stableJson(JSON.parse(values[13] as string));
      if (!matches) throw new Error(`Existing category '${category.slug}' differs; refusing to overwrite it.`);
      continue;
    }
    await client.query(
      `INSERT INTO categories (
        slug, name, short_name, nav_label, explore_card_label, tagline, description,
        editorial_focus, subtopics, hero_image, explore_card_image, meta_title,
        meta_description, presentation
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12,$13,$14::jsonb)`,
      values
    );
  }
  const seeded = await client.query("SELECT slug FROM categories WHERE slug = ANY($1::text[])", [CATEGORIES.map((category) => category.slug)]);
  if (seeded.rowCount !== CATEGORIES.length) throw new Error("One or more initial categories were not persisted.");
  await client.query("COMMIT");
  console.log("Category seed complete (six rows, existing values verified, no overwrite).");
} catch (error) {
  await client.query("ROLLBACK").catch(() => undefined);
  throw error;
} finally {
  await client.end();
}
