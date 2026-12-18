import { z } from "zod";

const urlOrPath = z.string().trim().min(1).max(2048);

export const articleSectionSchema = z.object({
  id: z.string().min(1).max(160),
  heading: z.string().max(500),
  paragraphs: z.array(z.string()),
  bullets: z.array(z.string()).optional(),
  codeBlock: z.object({ language: z.string().max(80), filename: z.string().max(255).optional(), code: z.string() }).optional(),
  table: z.object({ headers: z.array(z.string()), rows: z.array(z.array(z.string())) }).optional(),
  callout: z.object({ title: z.string().max(500), body: z.string() }).optional(),
  alsoRead: z
    .object({
      mode: z.enum(["manual", "auto"]),
      slug: z.string().min(1).max(200).optional(),
      title: z.string().min(1).max(500).optional(),
    })
    .optional(),
});

export const articleContentSchema = z.object({
  schemaVersion: z.literal(1),
  keyTakeaways: z.array(z.string()),
  sections: z.array(articleSectionSchema),
  faqs: z.array(z.object({ question: z.string(), answer: z.string() })).optional(),
  sources: z.array(z.object({ title: z.string(), publisher: z.string(), url: z.url() })),
  tags: z.array(z.string().trim().min(1).max(100)),
});

export const authorProfileSchema = z.object({
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(120),
  name: z.string().trim().min(1).max(160),
  role: z.string().trim().min(1).max(200),
  biography: z.string().trim().min(1).max(12000),
  avatar: urlOrPath.nullable().optional(),
  expertise: z.array(z.string().trim().min(1).max(100)).max(30),
  location: z.string().trim().max(160).nullable().optional(),
  socialLinks: z.record(z.string(), z.url()).default({}),
  seoTitle: z.string().trim().max(200).nullable().optional(),
  seoDescription: z.string().trim().max(500).nullable().optional(),
});

export const articleSearchParamsSchema = z.object({
  q: z.string().trim().max(200).default(""),
  category: z.string().trim().max(120).optional(),
  tag: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).max(100000).default(0),
});

export type ArticleContent = z.infer<typeof articleContentSchema>;

const faqSchema = z.object({ question: z.string(), answer: z.string() });
const sourceSchema = z.object({ title: z.string(), publisher: z.string(), url: z.url() });
const tagSchema = z.string().trim().min(1).max(100);

/** Keeps the items of `value` that pass `schema`; anything else is dropped. */
function keepValid<T>(value: unknown, schema: z.ZodType<T>): { items: T[]; dropped: number } {
  if (!Array.isArray(value)) return { items: [], dropped: value === undefined ? 0 : 1 };
  const items: T[] = [];
  for (const item of value) {
    const parsed = schema.safeParse(item);
    if (parsed.success) items.push(parsed.data);
  }
  return { items, dropped: value.length - items.length };
}

/**
 * Reads an article's stored JSON content without ever throwing.
 *
 * Valid content passes straight through. If something in it is broken (a bad
 * source URL, a malformed table…), only the broken pieces are dropped and the
 * rest of the article still renders, instead of the whole page failing with
 * a 500. What was dropped is logged so editors can fix the record.
 */
export function parseArticleContent(raw: unknown, articleSlug: string): ArticleContent {
  const strict = articleContentSchema.safeParse(raw);
  if (strict.success) return strict.data;

  const record = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const keyTakeaways = keepValid(record.keyTakeaways, z.string());
  const sections = keepValid(record.sections, articleSectionSchema);
  const faqs = keepValid(record.faqs, faqSchema);
  const sources = keepValid(record.sources, sourceSchema);
  const tags = keepValid(record.tags, tagSchema);

  console.error(
    `[content] article "${articleSlug}" has invalid content; rendering the valid parts. ` +
      `Dropped: keyTakeaways=${keyTakeaways.dropped}, sections=${sections.dropped}, ` +
      `faqs=${faqs.dropped}, sources=${sources.dropped}, tags=${tags.dropped}.`,
    strict.error.issues.slice(0, 5)
  );

  return {
    schemaVersion: 1,
    keyTakeaways: keyTakeaways.items,
    sections: sections.items,
    faqs: faqs.items.length ? faqs.items : undefined,
    sources: sources.items,
    tags: tags.items,
  };
}
