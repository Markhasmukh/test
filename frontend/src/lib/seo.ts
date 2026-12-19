import type { Metadata } from "next";
import type { Article } from "@/data/articles";
import type { Author } from "@/data/authors";
import type { CategoryDefinition } from "@/data/categories";
import { resolveCdnImageUrl } from "./media-url";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "./utils";

interface BuildMetaInput {
  title: string;
  description: string;
  path: string;
  image?: string;
  type?: "website" | "article";
  publishedTime?: string;
  modifiedTime?: string;
  authors?: string[];
  noIndex?: boolean;
  canonicalUrl?: string;
}

export function buildMetadata({
  title,
  description,
  path,
  image = "/images/articles/hero-ai-agents.jpg",
  type = "website",
  publishedTime,
  modifiedTime,
  authors,
  noIndex = false,
  canonicalUrl: canonicalOverride,
}: BuildMetaInput): Metadata {
  const canonicalUrl = canonicalOverride ?? `${SITE_URL}${path === "/" ? "" : path}`;
  const resolvedImage = resolveCdnImageUrl(image) || "/images/articles/hero-ai-agents.jpg";
  const fullImage = resolvedImage.startsWith("http") ? resolvedImage : `${SITE_URL}${resolvedImage}`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    robots: noIndex
      ? { index: false, follow: true }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-video-preview": -1,
            "max-image-preview": "large",
            "max-snippet": -1,
          },
        },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: SITE_NAME,
      type,
      locale: "en_US",
      images: [
        {
          url: fullImage,
          width: 1280,
          height: 720,
          alt: title,
        },
      ],
      ...(type === "article" && publishedTime
        ? {
            publishedTime,
            modifiedTime: modifiedTime ?? publishedTime,
            authors,
          }
        : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [fullImage],
      site: "@klientyora",
    },
  };
}

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: SITE_NAME,
    url: SITE_URL,
    description: SITE_DESCRIPTION,
    logo: {
      "@type": "ImageObject",
      url: `${SITE_URL}/images/klientyora-logo.png`,
      width: 1758,
      height: 376,
    },
    sameAs: [
      "https://x.com/klientyora",
      "https://www.linkedin.com/company/klientyora",
      "https://www.youtube.com/@klientyora",
    ],
  };
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    url: SITE_URL,
    name: SITE_NAME,
    description: SITE_DESCRIPTION,
    publisher: { "@id": `${SITE_URL}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function breadcrumbJsonLd(
  items: Array<{ name: string; path: string }>
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: `${SITE_URL}${item.path === "/" ? "" : item.path}`,
    })),
  };
}

export function collectionPageJsonLd(
  category: CategoryDefinition,
  articles: Article[]
) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${SITE_URL}/category/${category.slug}#collection`,
    url: `${SITE_URL}/category/${category.slug}`,
    name: `${category.name} — ${SITE_NAME}`,
    description: category.metaDescription,
    isPartOf: { "@id": `${SITE_URL}/#website` },
    mainEntity: {
      "@type": "ItemList",
      itemListElement: articles.map((article, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        url: `${SITE_URL}/articles/${article.slug}`,
        name: article.title,
      })),
    },
  };
}

export function articleJsonLd(
  article: Article,
  category: CategoryDefinition,
  author: Author
) {
  const url = `${SITE_URL}/articles/${article.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": `${url}#article`,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url,
    },
    headline: article.title,
    description: article.subtitle,
    image: [`${SITE_URL}${article.image}`],
    datePublished: article.publishedAt,
    dateModified: article.updatedAt ?? article.publishedAt,
    articleSection: category.name,
    keywords: article.tags.join(", "),
    author: {
      "@type": "Person",
      name: author.name,
      jobTitle: author.role,
      url: `${SITE_URL}/about#${author.id}`,
    },
    publisher: { "@id": `${SITE_URL}/#organization` },
  };
}

export function faqJsonLd(faqs: Array<{ question: string; answer: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}


/** Google "LiveBlogPosting" structured data for a live blog page. */
export function liveBlogJsonLd(blog: {
  slug: string;
  title: string;
  summary: string;
  image: string;
  startedAt: string;
  status: "live" | "ended";
  updates: Array<{ id: string; time: string; title?: string; body: string[] }>;
}) {
  const url = `${SITE_URL}/live/${blog.slug}`;
  const sorted = [...blog.updates].sort((a, b) => b.time.localeCompare(a.time));
  return {
    "@context": "https://schema.org",
    "@type": "LiveBlogPosting",
    "@id": `${url}#liveblog`,
    url,
    headline: blog.title,
    description: blog.summary,
    image: [`${SITE_URL}${blog.image}`],
    datePublished: blog.startedAt,
    dateModified: sorted[0]?.time ?? blog.startedAt,
    coverageStartTime: blog.startedAt,
    ...(blog.status === "ended" && sorted[0] ? { coverageEndTime: sorted[0].time } : {}),
    publisher: { "@id": `${SITE_URL}/#organization` },
    liveBlogUpdate: sorted.map((u) => ({
      "@type": "BlogPosting",
      "@id": `${url}#${u.id}`,
      headline: u.title ?? blog.title,
      articleBody: u.body.join(" "),
      datePublished: u.time,
    })),
  };
}
