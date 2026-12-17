export type CategorySlug =
  | "artificial-intelligence"
  | "software-development"
  | "open-source"
  | "startups-saas"
  | "cybersecurity"
  | "digital-business";

export interface CategoryDefinition {
  slug: CategorySlug;
  name: string;
  shortName: string;
  navLabel: string;
  exploreCardLabel: string;
  tagline: string;
  description: string;
  editorialFocus: string;
  subtopics: string[];
  heroImage: string;
  exploreCardImage: string;
  // Consistent category color tokens
  accentHex: string;
  secondaryHex: string;
  badgeBgClass: string;
  badgeTextClass: string;
  softCardBgClass: string;
  softCardBorderClass: string;
  iconColorClass: string;
  textAccentClass: string;
  numberBadgeClass: string;
  heroGradientClass: string;
  exploreBorderGradient: string;
  metaTitle: string;
  metaDescription: string;
}

export const CATEGORIES: CategoryDefinition[] = [
  {
    slug: "artificial-intelligence",
    name: "Artificial Intelligence",
    shortName: "AI",
    navLabel: "AI",
    exploreCardLabel: "AI",
    tagline: "Models, Autonomous Agents & Applied Machine Intelligence",
    description:
      "Deep reporting and technical analysis on frontier models, multi-agent orchestration, inference economics, and enterprise AI deployment.",
    editorialFocus:
      "Covering model evaluations, agentic workflows, local inference infrastructure, and real-world deployment benchmarks.",
    subtopics: [
      "AI Agents",
      "Frontier Models",
      "Inference Economics",
      "Evaluation & Benchmarks",
      "Multimodal Systems",
    ],
    heroImage: "/images/articles/hero-ai-agents.jpg",
    exploreCardImage: "/images/articles/hero-ai-agents.jpg",
    accentHex: "#2340C8",
    secondaryHex: "#14141A",
    badgeBgClass: "bg-[#2340C8]",
    badgeTextClass: "text-white",
    softCardBgClass: "bg-white",
    softCardBorderClass: "border-ink",
    iconColorClass: "text-[#2340C8]",
    textAccentClass: "text-[#2340C8]",
    numberBadgeClass: "bg-[#2340C8] text-white",
    heroGradientClass:
      "from-[#060B1E] via-[#0B1B4D] to-[#2E1065]",
    exploreBorderGradient: "from-[#2340C8] to-[#2340C8]",
    metaTitle: "Artificial Intelligence News, Agents & Model Analysis",
    metaDescription:
      "Independent analysis on AI agents, frontier language models, inference benchmarks, and enterprise machine intelligence from Klientyora.",
  },
  {
    slug: "software-development",
    name: "Software & Development",
    shortName: "Development",
    navLabel: "Development",
    exploreCardLabel: "Development",
    tagline: "Systems Architecture, APIs & Modern Engineering Craft",
    description:
      "Practical engineering guides, runtime benchmarks, and architectural deep dives for teams building reliable distributed software.",
    editorialFocus:
      "Focused on production systems, Go and TypeScript runtimes, database internals, developer tooling, and API resilience.",
    subtopics: [
      "Systems Architecture",
      "Go & Rust",
      "TypeScript & Compilers",
      "Databases & Vectors",
      "AI Coding Tools",
    ],
    heroImage: "/images/articles/hero-dev-architecture.jpg",
    exploreCardImage: "/images/articles/go-ai-agent.jpg",
    accentHex: "#5B2A86",
    secondaryHex: "#14141A",
    badgeBgClass: "bg-[#5B2A86]",
    badgeTextClass: "text-white",
    softCardBgClass: "bg-white",
    softCardBorderClass: "border-ink",
    iconColorClass: "text-[#5B2A86]",
    textAccentClass: "text-[#5B2A86]",
    numberBadgeClass: "bg-[#5B2A86] text-white",
    heroGradientClass:
      "from-[#09051A] via-[#2E1065] to-[#1E1B4B]",
    exploreBorderGradient: "from-[#5B2A86] to-[#5B2A86]",
    metaTitle: "Software & Development Guides, Architecture & Engineering",
    metaDescription:
      "Production engineering tutorials, distributed systems architecture, and language runtime insights for software builders on Klientyora.",
  },
  {
    slug: "open-source",
    name: "Open Source",
    shortName: "Open Source",
    navLabel: "Open Source",
    exploreCardLabel: "Open Source",
    tagline: "Self-Hosted Infrastructure, Repositories & Open Weights",
    description:
      "Independent coverage of open-source ecosystems, self-hosted SaaS replacements, maintainer sustainability, and open-weight AI.",
    editorialFocus:
      "Spotlighting credible open-source alternatives, Linux kernel advances, licensing shifts, and community-driven infrastructure.",
    subtopics: [
      "Self-Hosted Tools",
      "Open-Weight AI",
      "Linux & eBPF",
      "Licensing & Governance",
      "Developer Ecosystems",
    ],
    heroImage: "/images/articles/hero-open-source.jpg",
    exploreCardImage: "/images/categories/explore-open-source.png",
    accentHex: "#0E6B5C",
    secondaryHex: "#14141A",
    badgeBgClass: "bg-[#0E6B5C]",
    badgeTextClass: "text-white",
    softCardBgClass: "bg-white",
    softCardBorderClass: "border-ink",
    iconColorClass: "text-[#0E6B5C]",
    textAccentClass: "text-[#0E6B5C]",
    numberBadgeClass: "bg-[#0E6B5C] text-white",
    heroGradientClass:
      "from-[#021414] via-[#064E3B] to-[#0F766E]",
    exploreBorderGradient: "from-[#0E6B5C] to-[#0E6B5C]",
    metaTitle: "Open Source Software, Self-Hosting & Repository Coverage",
    metaDescription:
      "Explore self-hosted infrastructure, open-weight models, Linux engineering, and open-source ecosystem analysis at Klientyora.",
  },
  {
    slug: "startups-saas",
    name: "Startups & SaaS",
    shortName: "Startups",
    navLabel: "Startups & SaaS",
    exploreCardLabel: "Startups",
    tagline: "Unit Economics, Product Strategy & Software Markets",
    description:
      "Unfiltered analysis of SaaS growth benchmarks, pricing transitions, founder post-mortems, and sustainable software businesses.",
    editorialFocus:
      "Tracking capital efficiency, usage-based pricing models, vertical AI moats, and B2B distribution realities.",
    subtopics: [
      "SaaS Metrics",
      "Pricing & Packaging",
      "Venture & Funding",
      "Vertical AI",
      "Product-Led Growth",
    ],
    heroImage: "/images/articles/saas-reality-check.png",
    exploreCardImage: "/images/categories/explore-startups.png",
    accentHex: "#C2410C",
    secondaryHex: "#14141A",
    badgeBgClass: "bg-[#C2410C]",
    badgeTextClass: "text-white",
    softCardBgClass: "bg-white",
    softCardBorderClass: "border-ink",
    iconColorClass: "text-[#C2410C]",
    textAccentClass: "text-[#C2410C]",
    numberBadgeClass: "bg-[#C2410C] text-white",
    heroGradientClass:
      "from-[#170704] via-[#7C2D12] to-[#9A3412]",
    exploreBorderGradient: "from-[#C2410C] to-[#C2410C]",
    metaTitle: "Startups & SaaS Growth, Pricing & Business Strategy",
    metaDescription:
      "In-depth reporting on SaaS unit economics, startup resilience, pricing models, and software market shifts from Klientyora.",
  },
  {
    slug: "cybersecurity",
    name: "Cybersecurity",
    shortName: "Cybersecurity",
    navLabel: "Cybersecurity",
    exploreCardLabel: "Security",
    tagline: "Threat Intelligence, Zero-Trust & Application Security",
    description:
      "Authoritative security coverage spanning AI-assisted threat defense, software supply chain integrity, identity, and cryptography.",
    editorialFocus:
      "Examining real-world attack vectors, zero-trust architectures, passkey rollouts, SBOM verification, and post-quantum readiness.",
    subtopics: [
      "Threat Research",
      "Zero-Trust",
      "Supply Chain Security",
      "Identity & IAM",
      "Post-Quantum Crypto",
    ],
    heroImage: "/images/articles/hero-cybersecurity.png",
    exploreCardImage: "/images/categories/explore-security.png",
    accentHex: "#A3123A",
    secondaryHex: "#14141A",
    badgeBgClass: "bg-[#A3123A]",
    badgeTextClass: "text-white",
    softCardBgClass: "bg-white",
    softCardBorderClass: "border-ink",
    iconColorClass: "text-[#A3123A]",
    textAccentClass: "text-[#A3123A]",
    numberBadgeClass: "bg-[#A3123A] text-white",
    heroGradientClass:
      "from-[#130416] via-[#831843] to-[#4C0519]",
    exploreBorderGradient: "from-[#A3123A] to-[#A3123A]",
    metaTitle: "Cybersecurity Threat Research, Zero-Trust & Privacy",
    metaDescription:
      "Technical cybersecurity intelligence on AI-powered threats, zero-trust systems, supply chain security, and cryptography at Klientyora.",
  },
  {
    slug: "digital-business",
    name: "Digital Business",
    shortName: "Business",
    navLabel: "Digital Business",
    exploreCardLabel: "Business",
    tagline: "Search Discovery, Revenue Operations & Commerce Systems",
    description:
      "Strategic intelligence on AI-era search visibility, revenue automation, composable commerce, and measurable digital growth.",
    editorialFocus:
      "Helping technical leaders and operators navigate zero-click search shifts, martech consolidation, and conversion engineering.",
    subtopics: [
      "Search & Discovery",
      "RevOps Automation",
      "Composable Martech",
      "Conversion Strategy",
      "Analytics & Attribution",
    ],
    heroImage: "/images/articles/ai-search-traffic-shift.png",
    exploreCardImage: "/images/categories/explore-business.png",
    accentHex: "#946200",
    secondaryHex: "#14141A",
    badgeBgClass: "bg-[#946200]",
    badgeTextClass: "text-white",
    softCardBgClass: "bg-white",
    softCardBorderClass: "border-ink",
    iconColorClass: "text-[#946200]",
    textAccentClass: "text-[#946200]",
    numberBadgeClass: "bg-[#946200] text-white",
    heroGradientClass:
      "from-[#140B02] via-[#78350F] to-[#92400E]",
    exploreBorderGradient: "from-[#946200] to-[#946200]",
    metaTitle: "Digital Business, Search Strategy & Automation Analysis",
    metaDescription:
      "Evidence-based analysis on digital commerce, AI search traffic shifts, RevOps automation, and analytics from Klientyora.",
  },
];

export const CATEGORY_MAP: Record<CategorySlug, CategoryDefinition> =
  CATEGORIES.reduce(
    (acc, category) => {
      acc[category.slug] = category;
      return acc;
    },
    {} as Record<CategorySlug, CategoryDefinition>
  );

export function getCategoryBySlug(slug: string): CategoryDefinition | undefined {
  return CATEGORIES.find((c) => c.slug === slug);
}
