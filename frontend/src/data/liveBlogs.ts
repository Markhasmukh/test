import type { CategorySlug } from "./categories";

/** One timestamped entry in a live blog. */
export interface LiveUpdate {
  id: string;
  /** ISO date-time with offset, e.g. "2026-12-17T10:30:00+05:30". */
  time: string;
  title?: string;
  body: string[];
  /** Optional related article on the site. */
  articleSlug?: string;
}

/** An ongoing story updated over time (shown at /live/<slug>). */
export interface LiveBlog {
  slug: string;
  title: string;
  summary: string;
  categorySlug: CategorySlug;
  /** "live" shows the red LIVE badge; "ended" keeps the page as an archive. */
  status: "live" | "ended";
  startedAt: string;
  image: string;
  imageAlt: string;
  /** Newest first is not required; pages sort by time. */
  updates: LiveUpdate[];
}

export const LIVE_BLOGS: LiveBlog[] = [
  {
    slug: "ai-agents-live-updates",
    title: "AI Agents Live Updates: Our year-end guides, explainers and analysis",
    summary:
      "Follow our running coverage of AI agents, frontier models and local inference as new guides and analysis go live.",
    categorySlug: "artificial-intelligence",
    status: "live",
    startedAt: "2026-12-16T09:00:00+05:30",
    image: "/images/articles/hero-ai-agents.jpg",
    imageAlt: "Cybernetic humanoid profile with glowing blue neural circuitry",
    updates: [
      {
        id: "ai-1",
        time: "2026-12-16T09:00:00+05:30",
        title: "Live coverage begins",
        body: [
          "We're opening this live page to collect our AI coverage in one place. New explainers and guides will be added here as they publish.",
        ],
      },
      {
        id: "ai-2",
        time: "2026-12-16T11:30:00+05:30",
        title: "Agents move from assistants to teams",
        body: [
          "Our lead analysis looks at multi-agent orchestration, durable execution loops and tool permissions, and what they mean for enterprise teams in 2027.",
        ],
        articleSlug: "next-wave-of-ai-agents-autonomous-teams",
      },
      {
        id: "ai-3",
        time: "2026-12-16T23:40:00+05:30",
        title: "New guide: running models on your own hardware",
        body: [
          "A complete walkthrough of memory sizing, quantization and choosing between llama.cpp, Ollama and vLLM for private inference.",
        ],
        articleSlug: "run-ai-models-on-your-own-hardware-guide",
      },
    ],
  },
  {
    slug: "developer-tools-live-updates",
    title: "Developer Tools LIVE: Builds, runtimes and AI coding assistants",
    summary:
      "Running updates on our developer coverage: faster builds, new toolchains and how coding assistants compare in practice.",
    categorySlug: "software-development",
    status: "live",
    startedAt: "2026-12-15T10:00:00+05:30",
    image: "/images/articles/hero-dev-architecture.jpg",
    imageAlt: "Holographic microservice architecture cubes connected by glowing data streams",
    updates: [
      {
        id: "dev-1",
        time: "2026-12-15T10:00:00+05:30",
        title: "Coding assistants, side by side",
        body: [
          "Our practical comparison of terminal-based agents and in-editor assistants is live.",
        ],
        articleSlug: "claude-code-vs-github-copilot-practical-comparison",
      },
      {
        id: "dev-2",
        time: "2026-12-16T15:40:00+05:30",
        title: "Rust tooling in the JavaScript pipeline",
        body: [
          "Why compilers, bundlers and linters written in Rust are replacing long-standing JavaScript tools, and how to migrate safely.",
        ],
        articleSlug: "rust-tooling-javascript-build-pipeline",
      },
      {
        id: "dev-3",
        time: "2026-12-16T23:05:00+05:30",
        title: "Checklist: faster TypeScript builds",
        body: [
          "Project references, incremental builds and splitting type checks from emit. A step-by-step checklist for large codebases.",
        ],
        articleSlug: "speed-up-large-typescript-builds",
      },
    ],
  },
  {
    slug: "cybersecurity-live-updates",
    title: "Cybersecurity Live Updates: Zero-trust, passkeys and supply-chain security",
    summary:
      "Our running security desk: explainers on modern threats and the defences teams are rolling out.",
    categorySlug: "cybersecurity",
    status: "live",
    startedAt: "2026-12-13T09:00:00+05:30",
    image: "/images/articles/hero-cybersecurity.png",
    imageAlt: "Pink cryptographic security shield over a dark fiber-optic grid",
    updates: [
      {
        id: "sec-1",
        time: "2026-12-13T09:00:00+05:30",
        title: "AI-powered attacks explained",
        body: [
          "How attackers are automating reconnaissance and social engineering, and how security teams are responding.",
        ],
        articleSlug: "new-age-of-ai-powered-cyber-attacks-how-to-stay-safe",
      },
      {
        id: "sec-2",
        time: "2026-12-16T22:10:00+05:30",
        title: "Signed SBOMs for the software supply chain",
        body: [
          "Our explainer on stopping dependency confusion and build tampering with signed software bills of materials.",
        ],
        articleSlug: "software-supply-chain-sbom-verification",
      },
    ],
  },
  {
    slug: "startups-saas-live-updates",
    title: "Startups & SaaS LIVE: Pricing, growth and AI-native business models",
    summary:
      "Following the business side of software: pricing experiments, growth pressure and where durable moats come from.",
    categorySlug: "startups-saas",
    status: "live",
    startedAt: "2026-12-12T10:00:00+05:30",
    image: "/images/articles/ai-startups-2026.png",
    imageAlt: "Coral and amber bar chart visualization",
    updates: [
      {
        id: "biz-1",
        time: "2026-12-12T10:00:00+05:30",
        title: "The SaaS reality check",
        body: [
          "Why growth is getting harder, and which metrics now matter most to boards and investors.",
        ],
        articleSlug: "saas-reality-check-why-growth-is-getting-harder-2027",
      },
      {
        id: "biz-2",
        time: "2026-12-16T21:30:00+05:30",
        title: "Hybrid usage-based pricing",
        body: [
          "Our playbook on moving from per-seat billing to credit, outcome and hybrid tiers for AI-native products.",
        ],
        articleSlug: "usage-based-pricing-playbook-ai-saas",
      },
    ],
  },
  {
    slug: "open-source-live-updates",
    title: "Open Source Live Updates: Self-hosting, licensing and open-weight models",
    summary:
      "Our open-source desk: tools worth self-hosting, licences to audit and the rise of open-weight AI.",
    categorySlug: "open-source",
    status: "live",
    startedAt: "2026-12-14T09:00:00+05:30",
    image: "/images/articles/hero-open-source.jpg",
    imageAlt: "Emerald open-source repository network constellation on a dark canvas",
    updates: [
      {
        id: "os-1",
        time: "2026-12-14T09:00:00+05:30",
        title: "Self-hosted alternatives to popular SaaS",
        body: [
          "Ten mature self-hosted platforms that can cut recurring SaaS spend and keep data in-house.",
        ],
        articleSlug: "10-self-hosted-alternatives-to-popular-saas-tools",
      },
      {
        id: "os-2",
        time: "2026-12-16T20:45:00+05:30",
        title: "Open-weight models in the enterprise",
        body: [
          "How open-weight models are reshaping enterprise AI stacks, and what to check before adopting them.",
        ],
        articleSlug: "open-weight-models-reshaping-enterprise-stacks",
      },
    ],
  },
];

/** Updates of a live blog, newest first. */
export function sortedUpdates(blog: LiveBlog): LiveUpdate[] {
  return [...blog.updates].sort((a, b) => b.time.localeCompare(a.time));
}

/** Time of the most recent update (or the start time if there are none). */
export function lastUpdatedAt(blog: LiveBlog): string {
  return sortedUpdates(blog)[0]?.time ?? blog.startedAt;
}

/** All live blogs, most recently updated first. */
export function getLiveBlogs(): LiveBlog[] {
  return [...LIVE_BLOGS].sort((a, b) =>
    new Date(lastUpdatedAt(b)).getTime() - new Date(lastUpdatedAt(a)).getTime()
  );
}

export function getLiveBlogBySlug(slug: string): LiveBlog | undefined {
  return LIVE_BLOGS.find((b) => b.slug === slug);
}
