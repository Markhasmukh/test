/*
 * Default empty/baseline config shapes returned when admin_settings rows have
 * not been saved yet. These are real configuration defaults (not fake data).
 */

export const DEFAULT_HOMEPAGE_CONFIG = {
  heroItems: [] as Array<{ articleId: string; enabled: boolean }>,
  trendingItems: [] as Array<{ articleId: string; visible: boolean }>,
  latestSection: {
    title: "Latest Articles",
    count: 16,
    showCategoryTabs: true,
  },
  exploreInDepth: {
    visible: true,
    heading: "Six Perspectives on the Technology of Tomorrow",
    description:
      "From AI and open source to startups and cybersecurity — in-depth stories, guides and analysis for builders and decision-makers.",
    categoryOrder: [
      "artificial-intelligence",
      "software-development",
      "open-source",
      "startups-saas",
      "cybersecurity",
      "digital-business",
    ],
  },
  categorySections: [
    { slug: "artificial-intelligence", title: "Artificial Intelligence", enabled: true, count: 4 },
    { slug: "software-development", title: "Development", enabled: true, count: 5 },
    { slug: "open-source", title: "Open Source", enabled: true, count: 4 },
    { slug: "startups-saas", title: "Startups & SaaS", enabled: true, count: 4 },
    { slug: "cybersecurity", title: "Cybersecurity", enabled: true, count: 4 },
    { slug: "digital-business", title: "Business", enabled: true, count: 4 },
  ],
  newsletterBanner: {
    enabled: true,
    headline: "Get the Best of Klientyora in Your Inbox",
    description:
      "Weekly insights on AI, development, open source, startups and digital business — no spam, ever.",
    ctaLabel: "Subscribe Free",
  },
};

export const DEFAULT_SEO_CONFIG = {
  siteTitle: "Klientyora — Technology, Innovation, Business.",
  titleTemplate: "%s | Klientyora",
  metaDescription:
    "An independent international technology media publication covering artificial intelligence, software engineering, open-source technology, startups, cybersecurity, and digital business.",
  canonicalBaseUrl: "https://klientyora.com",
  trailingSlash: false,
  defaultOgImage: "/images/articles/hero-ai-agents.jpg",
  defaultOgTitle: "Klientyora — Independent Technology Media",
  defaultOgDescription:
    "Deep reporting, technical engineering guides, and market analysis across AI, development, open source, startups, security, and digital business.",
  twitterHandle: "@klientyora",
  robotsAllowIndex: true,
  robotsAllowFollow: true,
  sitemapUrl: "https://klientyora.com/sitemap.xml",
  rssUrl: "https://klientyora.com/rss.xml",
  robotsTxtPreview:
    "User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /api/\n\nSitemap: https://klientyora.com/sitemap.xml",
  articleSeoTemplate: "{article_title} | {category} — Klientyora",
  categorySeoTemplate: "{category_name}: Guides, Analysis & News | Klientyora",
  authorSeoTemplate: "{author_name}, {author_role} | Klientyora",
  enableArticleJsonLd: true,
  enableFaqJsonLd: true,
};

export const DEFAULT_SITE_SETTINGS = {
  general: {
    siteName: "Klientyora",
    tagline: "Technology, Innovation, Business.",
    description:
      "An independent international technology media publication covering AI, software development, open source, startups, cybersecurity, and digital business.",
    timezone: "UTC",
    dateFormat: "MMM d, yyyy",
    contactEmail: "editorial@klientyora.com",
  },
  branding: {
    primaryColor: "#315BFF",
    logoLight: "/images/klientyora-logo.png",
    logoDark: "/images/klientyora-logo-white.png",
    favicon: "/favicon.ico",
    socialX: "https://x.com/klientyora",
    socialLinkedIn: "https://www.linkedin.com/company/klientyora",
    socialGitHub: "https://github.com/klientyora",
    socialYouTube: "https://youtube.com/@klientyora",
  },
  navigation: {
    headerLinks: [
      { id: "nav-1", label: "AI", href: "/category/artificial-intelligence", visible: true },
      { id: "nav-2", label: "Development", href: "/category/software-development", visible: true },
      { id: "nav-3", label: "Open Source", href: "/category/open-source", visible: true },
      { id: "nav-4", label: "Startups & SaaS", href: "/category/startups-saas", visible: true },
      { id: "nav-5", label: "Cybersecurity", href: "/category/cybersecurity", visible: true },
      { id: "nav-6", label: "Digital Business", href: "/category/digital-business", visible: true },
    ],
    footerLinks: [
      { id: "foot-1", label: "About", href: "/about", visible: true },
      { id: "foot-2", label: "Write for Us", href: "/write-for-us", visible: true },
      { id: "foot-3", label: "Advertising", href: "/advertising", visible: true },
      { id: "foot-4", label: "Newsletter", href: "/newsletter", visible: true },
      { id: "foot-5", label: "Privacy Policy", href: "/privacy-policy", visible: true },
      { id: "foot-6", label: "Terms of Use", href: "/terms", visible: true },
    ],
  },
  account: {
    name: "Admin",
    email: "editorial@klientyora.com",
    role: "Managing Editor",
    avatar: "",
    location: "",
  },
  security: {
    twoFactorEnabled: false,
    sessionTimeoutMinutes: 120,
    sessions: [] as Array<{ id: string; device: string; location: string; lastActive: string; current: boolean }>,
    loginActivity: [] as Array<{ id: string; event: string; ip: string; location: string; timestamp: string; status: "success" | "blocked" }>,
  },
};
