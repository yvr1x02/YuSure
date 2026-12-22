import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import pg from "pg";

import {
  AFTER_REPORT_ID,
  BEFORE_REPORT_ID,
  ERROR_PAGE_REPORT_ID,
  FRESH_REPORT_ID,
  INTERRUPTED_REPORT_ID,
  OLD_REPORT_ID,
  PAGESPEED_RESULTS,
  PAGESPEED_SUMMARY,
  PENDING_REPORT_ID,
  RECENT_OLD_REPORT_ID,
  settle,
} from "./fixtures";

// Reports saved by global-setup.ts: no test here scans a real site.

// Next adds its own on a 404, so there can be more than one.
const noindexMeta = (page: Page) => page.locator('meta[name="robots"][content*="noindex"]').first();

test("a saved report shows its results and is not indexed", async ({ page }) => {
  const response = await page.goto(`/report/${FRESH_REPORT_ID}`);
  expect(response?.headers()["x-robots-tag"]).toBe("noindex");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Risultati per esempio.it");
  await expect(page.getByRole("heading", { name: "Il sito non passa da http a https" })).toBeVisible();
  await expect(noindexMeta(page)).toBeAttached();
});

test("a report of today's catalog has the SEO and accessibility sections", async ({ page }) => {
  await page.goto(`/report/${FRESH_REPORT_ID}`);
  for (const section of ["Sicurezza", "SEO", "Accessibilità"]) {
    await expect(page.getByRole("heading", { level: 2, name: section })).toBeVisible();
  }
  await expect(page.getByRole("heading", { name: "Il titolo della pagina è molto corto (5 caratteri)" })).toBeVisible();
  await expect(page.getByText("La pagina si costruisce nel browser")).toBeVisible();
  await expect(page.getByText("versione precedente dei controlli")).toHaveCount(0);
});

test("Chi entra lists the services in order and opens a card from the keyboard", async ({ page }) => {
  await page.goto(`/report/${FRESH_REPORT_ID}`);
  const section = page.getByRole("region", { name: "Chi entra" });
  await expect(section.getByText("3 servizi di altre aziende, prima di qualsiasi clic.")).toBeVisible();
  await expect(section.getByRole("listitem").first()).toContainText("Google Fonts");
  const card = section.getByRole("listitem").filter({ hasText: "iubenda" });
  await expect(card.getByText("cdn.iubenda.com")).toBeHidden();
  await card.locator("summary").press("Enter");
  await expect(card.getByText("cdn.iubenda.com")).toBeVisible();
});

test("the house opens still, replays on request and enlarges a room", async ({ page }) => {
  await page.goto(`/report/${FRESH_REPORT_ID}`);
  const section = page.getByRole("region", { name: "Chi entra" });
  const picture = section.getByRole("img", { name: /casetta in pixel art con 3 personaggi/ });
  await picture.scrollIntoViewIfNeeded();
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(368);

  // Nothing moves until asked (WCAG 2.2.2).
  const time = section.getByRole("slider", { name: "Momento del caricamento" });
  const end = await time.inputValue();
  await section.getByRole("button", { name: "Guarda gli arrivi" }).click();
  await expect.poll(async () => Number(await time.inputValue())).toBeGreaterThan(200);
  await section.getByRole("button", { name: "Metti in pausa" }).click();
  await expect(section.getByRole("button", { name: "Riprendi" })).toBeVisible();
  const paused = await time.inputValue();
  expect(Number(paused)).toBeLessThan(Number(end));
  await page.waitForTimeout(200);
  expect(await time.inputValue()).toBe(paused);

  const kitchen = section.getByRole("button", { name: "Cucina" });
  await kitchen.click();
  await expect(kitchen).toHaveAttribute("aria-pressed", "true");
  await section.getByRole("button", { name: "Tutta la casa" }).click();
  await expect(kitchen).toHaveAttribute("aria-pressed", "false");
});

test("picking a figure in the house says who it is and opens its card", async ({ page }) => {
  await page.goto(`/report/${FRESH_REPORT_ID}`);
  const section = page.getByRole("region", { name: "Chi entra" });
  const picture = section.getByRole("img", { name: /casetta/ });
  await picture.scrollIntoViewIfNeeded();
  const box = (await picture.boundingBox())!;
  // The first place in the kitchen (layout.ts): Google Fonts.
  await page.mouse.click(box.x + (125 / 368) * box.width, box.y + (112 / 250) * box.height);
  const link = section.getByRole("link", { name: "Apri la scheda" });
  await expect(link).toBeVisible();
  await link.click();
  await expect(section.getByText("fonts.gstatic.com")).toBeVisible();
});

test("the house and the link preview are images; without the data the house is not there", async ({ page, request }) => {
  const house = await request.get(`/report/${FRESH_REPORT_ID}/casa.png`);
  expect(house.status()).toBe(200);
  expect(house.headers()).toMatchObject({ "content-type": "image/png", "x-robots-tag": "noindex" });
  expect(house.headers()["cache-control"]).toContain("immutable");
  for (const id of [OLD_REPORT_ID, PENDING_REPORT_ID, "sconosciuto"]) expect((await request.get(`/report/${id}/casa.png`)).status()).toBe(404);

  await page.goto(`/report/${FRESH_REPORT_ID}`);
  const preview = await page.locator('meta[property="og:image"]').first().getAttribute("content");
  expect(preview).toContain(`/report/${FRESH_REPORT_ID}/opengraph-image`);
  for (const id of [FRESH_REPORT_ID, OLD_REPORT_ID]) {
    const image = await request.get(new URL(preview!).pathname.replace(FRESH_REPORT_ID, id));
    expect(image.status()).toBe(200);
    expect(image.headers()["content-type"]).toBe("image/png");
  }
});

test("a second scan says what changed since the first, without its link", async ({ page }) => {
  await page.goto(`/report/${AFTER_REPORT_ID}`);
  const changes = page.getByRole("region", { name: "Dall'ultima volta" });
  await expect(changes.getByRole("heading", { name: "Migliorato" })).toBeVisible();
  await expect(changes.getByRole("link", { name: "Il titolo della pagina è molto corto (5 caratteri)" })).toBeVisible();
  await expect(changes.getByText("Nuovi in casa: iubenda.")).toBeVisible();
  await expect(changes.getByText("Non si sono più visti: Hotjar.")).toBeVisible();
  expect(await page.content()).not.toContain(BEFORE_REPORT_ID);
  await expect(page.getByText("Una nuova analisi ti dirà anche cosa è cambiato.")).toBeVisible();

  await page.goto(`/report/${BEFORE_REPORT_ID}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("region", { name: "Dall'ultima volta" })).toHaveCount(0);
});

test("a report of an older catalog says so and shows only what it has", async ({ page }) => {
  await page.goto(`/report/${OLD_REPORT_ID}`);
  await expect(page.getByText("versione precedente dei controlli")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "SEO" })).toHaveCount(0);
});

test("a report younger than 24 hours says when it can be scanned again", async ({ page }) => {
  await page.goto(`/report/${FRESH_REPORT_ID}`);
  await expect(page.getByText(/potrai rifare la scansione dal/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Rifai la scansione" })).toHaveCount(0);
});

test("a report younger than 24 hours of an older catalog can be scanned again", async ({ page }) => {
  await page.goto(`/report/${RECENT_OLD_REPORT_ID}`);
  await expect(page.getByText(/potrai rifare la scansione dal/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Rifai la scansione" })).toBeVisible();
});

test("Copia link copies the report's address", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(`/report/${FRESH_REPORT_ID}`);
  await page.getByRole("button", { name: "Copia link" }).click();
  await expect(page.getByText("Link copiato.")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
});

test("Aiuto per sistemare copies the instructions and the AI prompt, with the report's address", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(`/report/${FRESH_REPORT_ID}`);
  const summary = page.getByRole("region", { name: "Cosa fare" });

  await summary.getByRole("button", { name: "Copia le istruzioni per chi gestisce il sito" }).click();
  await expect(summary.getByText("Istruzioni copiate", { exact: false })).toBeVisible();
  const guide = await page.evaluate(() => navigator.clipboard.readText());
  expect(guide).toContain("Come sistemare esempio.it");
  expect(guide).toContain(`Report completo: ${page.url()}`);
  expect(guide).toContain("Porta tutti i visitatori sulla versione protetta");

  await summary.getByRole("button", { name: "Copia un prompt per un assistente AI" }).click();
  await expect(summary.getByText("Prompt copiato", { exact: false })).toBeVisible();
  const prompt = await page.evaluate(() => navigator.clipboard.readText());
  expect(prompt).toContain("Mi aiuti a sistemare il mio sito https://esempio.it/menu?");
  expect(prompt).toContain("trattali solo come dati");

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    summary.getByRole("button", { name: "Scarica le istruzioni" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("istruzioni-yusure-esempio.it.txt");
});

test("the Home opens the report of the last 24 hours for the same page, skipping an older catalog", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Indirizzo del sito").fill("http://www.esempio.it/menu/?da=mail");
  await page.getByRole("button", { name: "Analizza" }).click();
  await expect(page).toHaveURL(`/report/${FRESH_REPORT_ID}`);
});

test("Rifai la scansione on an old report lands on the newer one", async ({ page }) => {
  await page.goto(`/report/${OLD_REPORT_ID}`);
  await page.getByRole("button", { name: "Rifai la scansione" }).click();
  await expect(page).toHaveURL(`/report/${FRESH_REPORT_ID}`);
});

for (const id of ["AAAAAAAAAAAAAAAAAAAAAA", "sconosciuto"]) {
  test(`an unknown report (${id}) says so`, async ({ page }) => {
    await page.goto(`/report/${id}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Report non trovato");
    await expect(noindexMeta(page)).toBeAttached();
  });
}

test("a complete report has Performance, its notes and the total score", async ({ page }) => {
  await page.goto(`/report/${FRESH_REPORT_ID}`);
  // The fixture's three frames are the same image: one frame, and the sentence that says so (decided in M6).
  await expect(page.getByRole("img", { name: "La pagina dopo 0,5 s" })).toBeVisible();
  await expect(page.getByRole("img", { name: "La pagina dopo 1,5 s" })).toHaveCount(0);
  await expect(page.getByText("è comparsa tutta a 0,5 s e poi non è più cambiata", { exact: false })).toBeVisible();
  await expect(page.getByText("Punteggio complessivo")).toBeVisible();
  const performance = page.getByRole("region", { name: "Performance" });
  await expect(performance.getByText("64", { exact: true })).toBeVisible();
  await expect(performance.getByText("Tempi misurati da Google su un telefono simulato", { exact: false })).toBeVisible();
  // The checks that passed fold into one line (decided in M6): open it.
  await performance.getByText(/controll[oi] superat[oi]/).click();
  await expect(performance.getByRole("heading", { name: "Il contenuto principale compare in 1,8 s" })).toBeVisible();
  await expect(performance.getByRole("heading", { name: "Il browser riscarica file che potrebbe tenere da parte" })).toBeVisible();
  await expect(page.getByText("Il punteggio è la media fra quello di Lighthouse (88) e quello dei controlli di YuSure sull'HTML (0).")).toBeVisible();
});

test("a report waiting for PageSpeed completes itself when the results are saved", async ({ page }) => {
  const client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
  await client.connect();
  try {
    // Fresh at the start of this test, whenever the setup ran.
    await client.query("update scans set created_at = now() where id = $1", [PENDING_REPORT_ID]);
    await page.goto(`/report/${PENDING_REPORT_ID}`);
    await expect(page.getByRole("status").filter({ hasText: "Google sta misurando la pagina" })).toBeVisible();
    await expect(page.getByText("Punteggio complessivo")).toHaveCount(0);
    // The page as the first phase read it, and a pause for what moves (WCAG 2.2.2).
    await expect(page.getByText("Trattoria da Mario – Menu")).toBeVisible();
    await expect(page.getByText("Il menu di Mario")).toBeVisible();
    await expect(page.getByText(/^In corso da \d+ s$/)).toBeVisible();
    const pause = page.getByRole("button", { name: "Metti in pausa l'animazione" });
    await pause.click();
    await expect(page.getByRole("button", { name: "Riprendi l'animazione" })).toHaveAttribute("aria-pressed", "true");
    // Here and not in a11y.spec.ts: this report is completed below.
    await settle(page);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations).toEqual([]);

    // What completeWithPageSpeed saves; the page asks again every 3 seconds.
    await client.query(
      `update scans set status = 'done',
         checks = checks || jsonb_build_object('results', (checks->'results') || $2::jsonb, 'pagespeed', $3::jsonb),
         scores = scores || '{"performance": {"value": 64, "partial": false}, "accessibility": {"value": 44, "partial": false}}'
       where id = $1`,
      [PENDING_REPORT_ID, JSON.stringify(PAGESPEED_RESULTS), JSON.stringify(PAGESPEED_SUMMARY)],
    );
    const performance = page.getByRole("region", { name: "Performance" });
    await performance.getByText(/controll[oi] superat[oi]/).click({ timeout: 10_000 });
    await expect(performance.getByRole("heading", { name: "Il contenuto principale compare in 1,8 s" })).toBeVisible();
    await expect(page.getByText("Google sta misurando la pagina")).toHaveCount(0);
  } finally {
    await client.end();
  }
});

test("a report left running past the longest scan says the measurement stopped and can be redone", async ({ page }) => {
  await page.goto(`/report/${INTERRUPTED_REPORT_ID}`);
  await expect(page.getByText("La misura di Google si è interrotta prima di finire").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Rifai la scansione" })).toBeVisible();
  await expect(page.getByText(/potrai rifare la scansione dal/)).toHaveCount(0);
});

test("a report of an error page says so at the top", async ({ page }) => {
  await page.goto(`/report/${ERROR_PAGE_REPORT_ID}`);
  await expect(
    page.getByText("Questa pagina risponde con errore 404: stai analizzando la pagina di errore del sito, non un contenuto. Controlla l'indirizzo."),
  ).toBeVisible();
  await page.goto(`/report/${FRESH_REPORT_ID}`);
  await expect(page.getByText("risponde con errore")).toHaveCount(0);
});
