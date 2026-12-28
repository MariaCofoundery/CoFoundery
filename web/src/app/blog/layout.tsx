import type { Metadata } from "next";

/**
 * Das Blog ist oeffentlich und gehoert nicht zur Produkt-Oberflaeche: Es steht bewusst NICHT in isProductChromePath, also zeigt die App hier
 * weder Menue noch Konto. Seit 28.12.2026 traegt jede Blogseite den Rahmen der oeffentlichen Seiten (SiteShell: Kopfzeile, Fuss mit Impressum
 * und Datenschutz). Kein Tracking, keine Cookies, keine Skripte von Dritten.
 */
export const metadata: Metadata = {
  alternates: { types: { "application/rss+xml": "/blog/feed.xml" } },
};

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return children;
}
