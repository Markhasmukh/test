import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Linkedin, Rss, Youtube } from "lucide-react";
import { CATEGORIES } from "@/data/categories";

export function Footer() {
  return (
    <footer className="relative mt-16 print:hidden overflow-hidden bg-[#060B19] text-slate-300">

      <div className="relative mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8 pt-14 pb-8">
        <div className="grid grid-cols-2 gap-x-6 gap-y-9 sm:gap-10 pb-12 border-b border-white/10 lg:grid-cols-12">
          {/* Column 1: Logo + Descriptor + Social Icons (full width on phones) */}
          <div className="col-span-2 sm:col-span-1 lg:col-span-3">
            <Link href="/" className="inline-block" aria-label="Klientyora Home">
              <Image
                src="/images/klientyora-logo-white.png"
                alt="Klientyora"
                width={154}
                height={33}
                className="h-[28px] w-auto object-contain"
              />
            </Link>
            <p className="mt-3 text-xs text-slate-400">
              Technology. Innovation. Business.
            </p>
            <div className="mt-5 flex items-center gap-2.5">
              <a
                href="https://x.com/klientyora"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Klientyora on X"
                data-analytics-event="social_click"
                data-analytics-social-network="x"
                data-analytics-link-location="footer"
                data-analytics-link-url="https://x.com/klientyora"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white transition-colors"
              >
                <span className="text-xs font-bold" aria-hidden="true">
                  𝕏
                </span>
              </a>
              <a
                href="https://www.linkedin.com/company/klientyora"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Klientyora on LinkedIn"
                data-analytics-event="social_click"
                data-analytics-social-network="linkedin"
                data-analytics-link-location="footer"
                data-analytics-link-url="https://www.linkedin.com/company/klientyora"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white transition-colors"
              >
                <Linkedin className="h-4 w-4" aria-hidden="true" />
              </a>
              <a
                href="https://www.youtube.com/@klientyora"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Klientyora on YouTube"
                data-analytics-event="social_click"
                data-analytics-social-network="youtube"
                data-analytics-link-location="footer"
                data-analytics-link-url="https://www.youtube.com/@klientyora"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white transition-colors"
              >
                <Youtube className="h-4 w-4" aria-hidden="true" />
              </a>
              <Link
                href="/rss.xml"
                aria-label="Klientyora RSS Feed"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 hover:bg-white/15 hover:text-white transition-colors"
              >
                <Rss className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Column 2: Explore (All six categories) */}
          <div className="lg:col-span-2">
            <h3 className="text-sm font-bold text-white tracking-tight">
              Explore
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs">
              {CATEGORIES.map((category) => (
                <li key={category.slug}>
                  <Link
                    href={`/category/${category.slug}`}
                    data-analytics-event="category_click"
                    data-analytics-category-slug={category.slug}
                    data-analytics-category-name={category.name}
                    data-analytics-link-location="footer"
                    className="text-slate-400 hover:text-white transition-colors"
                  >
                    {category.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Resources */}
          <div className="lg:col-span-2">
            <h3 className="text-sm font-bold text-white tracking-tight">
              Resources
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs">
              <li>
                <Link
                  href="/about"
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  About Klientyora
                </Link>
              </li>
              <li>
                <Link
                  href="/newsletter"
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  Newsletter
                </Link>
              </li>
              <li>
                <Link
                  href="/write-for-us"
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  Write for Us
                </Link>
              </li>
              <li>
                <Link
                  href="/advertising"
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  Advertising
                </Link>
              </li>
              <li>
                <Link
                  href="/contact"
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  Contact
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Legal */}
          <div className="lg:col-span-2">
            <h3 className="text-sm font-bold text-white tracking-tight">
              Legal
            </h3>
            <ul className="mt-4 space-y-2.5 text-xs">
              <li>
                <Link
                  href="/privacy-policy"
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  href="/terms"
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  Terms of Use
                </Link>
              </li>
              <li>
                <Link
                  href="/cookie-policy"
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  Cookie Policy
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 5: Stay Ahead in Tech */}
          <div className="lg:col-span-3">
            <h3 className="text-sm font-bold text-white tracking-tight">
              Stay Ahead in Tech
            </h3>
            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              Get the latest articles, deep dives and industry insights, delivered
              weekly.
            </p>
            <Link
              href="/newsletter"
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-vermilion hover:bg-vermilion-dark px-5 py-2.5 text-xs font-semibold text-white shadow-md hover:opacity-95 transition-opacity"
            >
              <span>Subscribe</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Bottom Copyright + Secondary Category Navigation */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-400">
          <p>&copy; 2026 Klientyora. All rights reserved.</p>
          <nav
            aria-label="Footer category shortcuts"
            className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1"
          >
            <Link href="/categories" className="hover:text-white transition-colors">
              Technology
            </Link>
            <span aria-hidden="true" className="text-slate-600">
              /
            </span>
            <Link
              href="/category/artificial-intelligence"
              data-analytics-event="category_click"
              data-analytics-category-slug="artificial-intelligence"
              data-analytics-category-name="Artificial Intelligence"
              data-analytics-link-location="footer"
              className="hover:text-white transition-colors"
            >
              AI
            </Link>
            <span aria-hidden="true" className="text-slate-600">
              /
            </span>
            <Link
              href="/category/open-source"
              data-analytics-event="category_click"
              data-analytics-category-slug="open-source"
              data-analytics-category-name="Open Source"
              data-analytics-link-location="footer"
              className="hover:text-white transition-colors"
            >
              Open Source
            </Link>
            <span aria-hidden="true" className="text-slate-600">
              /
            </span>
            <Link
              href="/category/startups-saas"
              data-analytics-event="category_click"
              data-analytics-category-slug="startups-saas"
              data-analytics-category-name="Startups & SaaS"
              data-analytics-link-location="footer"
              className="hover:text-white transition-colors"
            >
              Startups
            </Link>
            <span aria-hidden="true" className="text-slate-600">
              /
            </span>
            <Link
              href="/category/cybersecurity"
              data-analytics-event="category_click"
              data-analytics-category-slug="cybersecurity"
              data-analytics-category-name="Cybersecurity"
              data-analytics-link-location="footer"
              className="hover:text-white transition-colors"
            >
              Cybersecurity
            </Link>
            <span aria-hidden="true" className="text-slate-600">
              /
            </span>
            <Link
              href="/category/digital-business"
              data-analytics-event="category_click"
              data-analytics-category-slug="digital-business"
              data-analytics-category-name="Digital Business"
              data-analytics-link-location="footer"
              className="hover:text-white transition-colors"
            >
              Digital Business
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
