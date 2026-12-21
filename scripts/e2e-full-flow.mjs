import { chromium } from "playwright";
import { mkdir, stat } from "node:fs/promises";
import { execFileSync } from "node:child_process";

const base = process.env.E2E_BASE_URL || "http://127.0.0.1:43124";
const out = "/opt/cursor/artifacts";
await mkdir(out, { recursive: true });

async function answer(page, text) {
  const input = page.locator(".composer input");
  await input.fill(text);
  await page.getByRole("button", { name: "Küldés" }).click();
  await page.waitForTimeout(250);
}

async function run(viewport, prefix) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport,
    recordVideo: { dir: `${out}/tmp-${prefix}`, size: viewport },
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  await page.goto(base, { waitUntil: "networkidle" });
  await page.getByText("milyen néven szólíthatjuk").waitFor();

  for (const label of [
    "1. Előminősítés",
    "2. Kalkuláció és ajánlat",
    "3. Naptár",
    "4. Riport",
  ]) {
    const tab = page.getByRole("button", { name: label });
    if (await tab.isDisabled()) throw new Error(`${prefix}: ${label} is disabled`);
  }
  if (await page.getByText("nem része ennek a csomagnak").count()) {
    throw new Error(`${prefix}: excluded-phase footer is still visible`);
  }

  await page.screenshot({ path: `${out}/${prefix}-01-open.png`, fullPage: true });
  await answer(page, "23");
  await page.locator(".bubble.assistant.current").getByText("valódi nevet").waitFor();
  await answer(page, "Kovács Anna");
  await answer(page, "23");
  await page.locator(".bubble.assistant.current").getByText("érvényes telefonszámot").waitFor();
  await answer(page, "anna@example.com");
  await page.locator(".bubble.assistant.current").getByText("érvényes telefonszámot").waitFor();
  await answer(page, "+36 30 123 4567");
  await answer(page, "23");
  await page.locator(".bubble.assistant.current").getByText("érvényes e-mail-címet").waitFor();
  await answer(page, "+36 30 123 4567");
  await page.locator(".bubble.assistant.current").getByText("érvényes e-mail-címet").waitFor();
  await answer(page, "anna@example.com");
  await page.getByRole("button", { name: "Konyhabútor" }).click();
  await page.getByRole("button", { name: "Budapest", exact: true }).click();
  await page.getByRole("button", { name: "Közepes projekt (konyha vagy több bútor)" }).click();
  await page.getByRole("button", { name: "3-6 hónapon belül" }).click();
  await page.getByRole("button", { name: "Még nincs tervem, csak elképzelésem" }).click();
  await page.getByRole("button", { name: "4-8 millió Ft" }).click();
  await page.getByRole("button", { name: "Natúr tölgy / furnér" }).click();

  await page.getByRole("heading", { name: "Strukturált kalkuláció" }).waitFor({ timeout: 15000 });
  await page.getByText("Előminősítve").waitFor();
  await page.getByText("+36 30 123 4567").waitFor();
  await page.getByText("anna@example.com").first().waitFor();
  await page.getByText("A tételek a mintaártáblából származnak.").waitFor();
  await page.getByText("Az ajánlatot csak Vadász Márkó jóváhagyása után lehet elküldeni.").waitFor();
  await page.screenshot({ path: `${out}/${prefix}-02-calculation.png`, fullPage: true });

  const qty = page.locator(".calc-body input[type='number']").first();
  await qty.fill("8");
  await page.getByText("Az ajánlat meghaladja a megadott költségkeretet.").waitFor({ timeout: 10000 });
  await qty.waitFor({ state: "visible" });
  await page.waitForFunction(() => {
    const input = document.querySelector(".calc-body input[type='number']");
    return input instanceof HTMLInputElement && !input.disabled;
  });
  await qty.fill("1");
  await page.waitForFunction(() => {
    const input = document.querySelector(".calc-body input[type='number']");
    return input instanceof HTMLInputElement && !input.disabled && input.value === "1";
  });

  await page.getByRole("button", { name: "1. Előminősítés" }).click();
  await page.getByRole("button", { name: "Tovább a kalkulációhoz és ajánlathoz" }).waitFor();
  await page.getByRole("button", { name: "Tovább a kalkulációhoz és ajánlathoz" }).click();
  await page.getByRole("heading", { name: "Strukturált kalkuláció" }).waitFor();

  const approve = page.getByRole("button", { name: "Jóváhagyás és továbblépés" });
  if (!(await approve.isDisabled())) throw new Error(`${prefix}: approve enabled before checklist`);
  await page.getByText("A folytatáshoz mindhárom pontot jelölje be.").waitFor();
  await page.getByLabel("Méretek és tervek ellenőrizve").check();
  await page.getByLabel("Anyag- és vasalatköltség jóváhagyva").check();
  await page.getByLabel("Gyártási határidő visszaigazolva").check();
  await approve.click();

  await page.getByRole("heading", { name: "Konzultáció foglalása" }).waitFor({ timeout: 15000 });
  if (await page.getByText("Automatikus utánkövetési sorozat").count()) {
    throw new Error(`${prefix}: follow-up section is still visible`);
  }
  if (await page.getByText("Utánkövetés").count()) {
    throw new Error(`${prefix}: follow-up wording is still visible`);
  }
  await page.getByText("Kovács Anna").waitFor();
  await page.getByRole("heading", { name: "Szabad időpontok" }).waitFor();
  await page.screenshot({ path: `${out}/${prefix}-03-calendar.png`, fullPage: true });

  await page.locator(".day-tile").first().click();
  await page.getByRole("button", { name: "10:00" }).click();
  await page.getByRole("button", { name: "Időpont foglalása és tovább a riporthoz" }).click();

  await page.getByRole("heading", { name: "Projekt összefoglaló" }).waitFor({ timeout: 15000 });
  await page.getByText("Kovács Anna").first().waitFor();
  await page.getByText("Kitöltött projektadatok").waitFor();
  await page.getByRole("link", { name: "Google Naptárba mentés" }).waitFor();
  const google = await page.getByRole("link", { name: "Google Naptárba mentés" }).getAttribute("href");
  const outlook = await page.getByRole("link", { name: "Outlook naptárba mentés" }).getAttribute("href");
  if (!google?.startsWith("https://calendar.google.com/calendar/render?")) {
    throw new Error(`${prefix}: google calendar link missing`);
  }
  if (!outlook?.startsWith("https://outlook.live.com/calendar/0/deeplink/compose?")) {
    throw new Error(`${prefix}: outlook calendar link missing`);
  }
  await page.getByRole("button", { name: "Apple / egyéb naptár (.ics)" }).waitFor();
  if (await page.getByText("Mintaadat").count()) {
    throw new Error(`${prefix}: owner sample rows are still on the customer report`);
  }
  if (await page.getByText("Tulajdonosi nézet").count()) {
    throw new Error(`${prefix}: owner view is still visible`);
  }
  await page.getByRole("link", { name: "+36 30 695 1205" }).waitFor();
  const pdfButton = page.getByRole("button", { name: "Árajánlat letöltése (PDF)" });
  await pdfButton.waitFor();
  if (!(await pdfButton.isVisible())) throw new Error(`${prefix}: PDF download button is not visible`);
  const downloadPromise = page.waitForEvent("download");
  await pdfButton.click();
  const download = await downloadPromise;
  const pdfName = download.suggestedFilename();
  if (!/^NUBUT-arajanlat-kovacs-anna\.pdf$/.test(pdfName)) {
    throw new Error(`${prefix}: unexpected PDF filename ${pdfName}`);
  }
  const pdfPath = `${out}/${prefix}-arajanlat.pdf`;
  await download.saveAs(pdfPath);
  const pdfStat = await stat(pdfPath);
  if (pdfStat.size < 2000) throw new Error(`${prefix}: downloaded PDF is empty`);
  const pdfText = execFileSync("pdftotext", ["-enc", "UTF-8", pdfPath, "-"], { encoding: "utf8" }).replace(/\s+/g, " ");
  for (const needle of ["Tájékoztató árajánlat", "Kovács Anna", "Bruttó összeg", "Vadász Márkó", "ő", "ű", "műhely"]) {
    if (!pdfText.includes(needle)) throw new Error(`${prefix}: PDF missing ${needle}`);
  }
  await page.screenshot({ path: `${out}/${prefix}-04-report.png`, fullPage: true });

  const body = await page.locator("body").innerText();
  if (body.includes("\u2014") || body.includes("\u2013")) {
    throw new Error(`${prefix}: forbidden dash on page`);
  }
  await page.goto(`${base}/tulajdonos`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "1. Előminősítés" }).waitFor();
  if (await page.getByText("Tulajdonosi nézet").count()) {
    throw new Error(`${prefix}: owner dashboard is still reachable`);
  }
  if (errors.length) throw new Error(`${prefix}: ${errors.join(" | ")}`);

  const video = page.video();
  await page.close();
  if (video) {
    await video.saveAs(`${out}/${prefix}-full-flow.webm`);
  }
  await context.close();
  await browser.close();
  console.log(`${prefix}: ok`);
}

await run({ width: 1280, height: 800 }, "desktop");
await run({ width: 390, height: 844 }, "mobile");
