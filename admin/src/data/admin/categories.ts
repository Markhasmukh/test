import type { AdminCategory } from "@/types/admin";

export const INITIAL_CATEGORIES: AdminCategory[] = [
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
    accentHex: "#315BFF",
    visible: true,
    seoTitle: "Artificial Intelligence News, Agents & Model Analysis",
    metaDescription:
      "Independent analysis on AI agents, frontier language models, inference benchmarks, and enterprise machine intelligence from Klientyora.",
    updatedAt: "2026-12-16T10:15:00Z",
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
    accentHex: "#8157E8",
    visible: true,
    seoTitle: "Software & Development Guides, Architecture & Engineering",
    metaDescription:
      "Production engineering tutorials, distributed systems architecture, and language runtime insights for software builders on Klientyora.",
    updatedAt: "2026-12-15T14:20:00Z",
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
    accentHex: "#12A594",
    visible: true,
    seoTitle: "Open Source Software, Self-Hosting & Repository Coverage",
    metaDescription:
      "Explore self-hosted infrastructure, open-weight models, Linux engineering, and open-source ecosystem analysis at Klientyora.",
    updatedAt: "2026-12-14T09:40:00Z",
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
    accentHex: "#E8A23B",
    visible: true,
    seoTitle: "Startups & SaaS Growth, Pricing & Business Strategy",
    metaDescription:
      "In-depth reporting on SaaS unit economics, startup resilience, pricing models, and software market shifts from Klientyora.",
    updatedAt: "2026-12-13T11:30:00Z",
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
    accentHex: "#F07868",
    visible: true,
    seoTitle: "Cybersecurity Threat Research, Zero-Trust & Privacy",
    metaDescription:
      "Technical cybersecurity intelligence on AI-powered threats, zero-trust systems, supply chain security, and cryptography at Klientyora.",
    updatedAt: "2026-12-12T16:10:00Z",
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
    accentHex: "#24B8D8",
    visible: true,
    seoTitle: "Digital Business, Search Strategy & Automation Analysis",
    metaDescription:
      "Evidence-based analysis on digital commerce, AI search traffic shifts, RevOps automation, and analytics from Klientyora.",
    updatedAt: "2026-12-11T08:45:00Z",
  },
];
