import type { Metadata, Viewport } from "next";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#111827",
};

export const metadata: Metadata = {
  title: {
    default: "Klientyora Studio — Editorial CMS",
    template: "%s | Klientyora Studio",
  },
  description:
    "Klientyora Publication CMS — Editorial operations, newsroom publishing, audience analytics, and site curation.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-canvas text-ink antialiased selection:bg-cobalt selection:text-white">
        {children}
      </body>
    </html>
  );
}
