import type { Metadata } from "next";
import Link from "next/link";

import { ScanForm } from "@/components/scan-form";
import { ERROR_MESSAGES } from "@/lib/checks/catalog";
import { isScanEnabled } from "@/lib/scan-enabled";
import { SITE_DESCRIPTION, SITE_TITLE, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: { type: "website", locale: "it_IT", siteName: "YuSure", url: "/", title: SITE_TITLE, description: SITE_DESCRIPTION },
};

// The scan action, PageSpeed included, runs within this (ADR-0003): a literal, as Next.js requires; = SCAN_MAX_DURATION_S.
export const maxDuration = 120;

export default function Home() {
  return (
    <div className="flex flex-col gap-10 pt-12 sm:pt-20">
      {/* Structured data (M7): a data block, not run as a script, so the CSP has nothing to say about it. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }} />
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-4xl font-light tracking-tight sm:text-5xl">
          Il tuo sito è in buona salute?
        </h1>
        <p className="max-w-text text-lg text-ink-muted">
          YuSure controlla sicurezza, velocità, visibilità su Google e accessibilità di un sito e
          ti spiega i risultati in parole semplici. Legge solo ciò che il sito mostra a tutti: non
          forza nulla.{" "}
          <Link href="/come-funziona" className="text-ink-accent underline underline-offset-4">
            Come funziona
          </Link>
        </p>
      </div>
      {isScanEnabled() ? <ScanForm /> : <p className="text-lg font-medium">{ERROR_MESSAGES.scan_disabled}</p>}
      <section aria-labelledby="areas-title" className="mt-10 flex flex-col gap-5">
        <h2 id="areas-title" className="text-sm font-medium text-ink-muted">
          Cosa controlla
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {AREAS.map((area) => (
            <li key={area.title} className="flex flex-col gap-1 rounded-xl border border-edge-subtle bg-surface p-5">
              <span aria-hidden="true" className="font-display text-2xl font-extralight text-ink-subtle tabular-nums">
                {area.chapter}
              </span>
              <h3 className="font-medium">{area.title}</h3>
              <p className="text-sm text-ink-muted">{area.text}</p>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="example-title" className="flex flex-col gap-5">
        <h2 id="example-title" className="text-sm font-medium text-ink-muted">
          Cosa ottieni: un esempio di report
        </h2>
        <div className="flex flex-col gap-5 rounded-2xl bg-surface-raised p-5 sm:p-6">
          <p className="flex flex-wrap items-baseline gap-x-3">
            <span className="font-display text-6xl font-extrabold tabular-nums">74</span>
            <span className="sr-only"> su 100, </span>
            <span className="font-display text-2xl font-light">Da migliorare</span>
          </p>
          <ul className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            {EXAMPLE_SCORES.map(([label, value]) => (
              <li key={label} className="flex flex-col rounded-lg border border-edge-subtle p-3">
                <span className="text-ink-muted">{label}</span>
                <span className="font-display text-2xl font-extrabold tabular-nums">{value}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-1 rounded-xl border border-edge-subtle p-4">
            <p className="text-sm font-medium text-status-bad">1 · Problema · Sicurezza</p>
            <p className="font-medium">Porta tutti i visitatori sulla versione protetta</p>
            <p className="text-sm text-ink-muted">
              Serve un reindirizzamento da http a https: negli hosting è un&apos;opzione da accendere. Pochi minuti, dal
              pannello dell&apos;hosting.
            </p>
          </div>
          <p className="text-xs text-ink-subtle">Esempio inventato: i valori del tuo sito arrivano con l&apos;analisi.</p>
        </div>
      </section>
    </div>
  );
}

const AREAS = [
  { chapter: "01", title: "Sicurezza", text: "Connessione protetta, certificato, header di sicurezza e cookie." },
  { chapter: "02", title: "Velocità", text: "Quanto ci mette la pagina a comparire sul telefono, misurato da Google." },
  { chapter: "03", title: "Visibilità su Google", text: "Titolo, descrizione, robots.txt, sitemap e anteprime per i social." },
  { chapter: "04", title: "Accessibilità", text: "Testi alternativi, etichette dei moduli e contrasto dei colori." },
];

const EXAMPLE_SCORES = [
  ["Sicurezza", 58],
  ["Performance", 81],
  ["SEO", 77],
  ["Accessibilità", 92],
] as const;

const STRUCTURED_DATA = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "YuSure",
  url: SITE_URL,
  description: SITE_DESCRIPTION,
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Web",
  inLanguage: "it",
  offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
  author: { "@type": "Person", name: "Yuri Impellizzeri", url: "https://github.com/yvr1x02" },
};
