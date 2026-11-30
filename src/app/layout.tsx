import type { Metadata } from "next";

import { bricolage, hanken } from "@/app/fonts/fonts";
import { SiteHeader } from "@/components/layout/site-header";
import { SITE_DESCRIPTION, SITE_TITLE, SITE_URL } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: "%s — YuSure" },
  description: SITE_DESCRIPTION,
  // No canonical and no og:url here: each public page sets its own, so reports do not inherit the Home's.
  openGraph: { type: "website", locale: "it_IT", siteName: "YuSure", title: SITE_TITLE, description: SITE_DESCRIPTION },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="it" className={`${hanken.variable} ${bricolage.variable}`}>
      <body>
        <a
          href="#contenuto"
          className="sr-only rounded-md bg-surface-raised px-4 py-2 focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
        >
          Salta al contenuto
        </a>
        <SiteHeader />
        <main id="contenuto" className="mx-auto w-full max-w-page px-4 pb-16">
          {children}
        </main>
      </body>
    </html>
  );
}
