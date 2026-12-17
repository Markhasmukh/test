export interface Author {
  id: string;
  name: string;
  role: string;
  avatar: string;
  bio: string;
  expertise: string[];
  location: string;
  twitter?: string;
  linkedin?: string;
}

export const AUTHORS: Record<string, Author> = {
  mark: {
    id: "mark",
    name: "Mark",
    role: "Managing Editor & AI Systems Lead",
    avatar: "/images/authors/mark.png",
    bio: "Mark leads editorial coverage at Klientyora focusing on autonomous AI systems, production engineering in Go and TypeScript, and software infrastructure benchmarks. He previously built distributed backend services for developer platforms.",
    expertise: ["AI Agents", "Distributed Systems", "Go", "Developer Tooling"],
    location: "London, UK",
    twitter: "https://x.com/klientyora",
    linkedin: "https://www.linkedin.com/company/klientyora",
  },
  elena: {
    id: "elena",
    name: "Elena Vance",
    role: "Senior Cybersecurity & Infrastructure Editor",
    avatar: "/images/authors/elena.png",
    bio: "Elena covers application security, zero-trust identity, cryptographic standards, and threat intelligence at Klientyora. She regularly reviews enterprise security architectures and incident post-mortems.",
    expertise: ["Cybersecurity", "Zero-Trust", "Supply Chain Security", "IAM"],
    location: "Berlin, Germany",
    linkedin: "https://www.linkedin.com/company/klientyora",
  },
  daniel: {
    id: "daniel",
    name: "Daniel Park",
    role: "Open Source & Systems Correspondent",
    avatar: "/images/authors/daniel.png",
    bio: "Daniel writes about open-source ecosystems, Linux kernel observability, self-hosted infrastructure, and database internals. He tracks licensing shifts and community governance across major repositories.",
    expertise: ["Open Source", "Self-Hosting", "Linux & eBPF", "Databases"],
    location: "Toronto, Canada",
    twitter: "https://x.com/klientyora",
  },
  sofia: {
    id: "sofia",
    name: "Sofia Lindqvist",
    role: "SaaS & Digital Business Analyst",
    avatar: "/images/authors/sofia.png",
    bio: "Sofia analyzes B2B software economics, SaaS pricing models, AI search distribution, and revenue operations at Klientyora. Her reporting focuses on measurable operational benchmarks over hype.",
    expertise: ["SaaS Economics", "Digital Business", "Search Strategy", "RevOps"],
    location: "Stockholm, Sweden",
    linkedin: "https://www.linkedin.com/company/klientyora",
  },
};

export function getAuthorById(id: string): Author {
  return AUTHORS[id] ?? AUTHORS.mark;
}
