import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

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
    "3. Utánkövetés és naptár",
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
  await page.getByText("valódi nevet").waitFor();
  await answer(page, "Kovács Anna");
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
  await page.getByText("Minta árazási adatbázis").waitFor();
  await page.screenshot({ path: `${out}/${prefix}-02-calculation.png`, fullPage: true });

  await page.getByRole("button", { name: "1. Előminősítés" }).click();
  await page.getByRole("button", { name: "Tovább a kalkulációhoz és ajánlathoz" }).waitFor();
  await page.getByRole("button", { name: "Tovább a kalkulációhoz és ajánlathoz" }).click();
  await page.getByRole("heading", { name: "Strukturált kalkuláció" }).waitFor();

  const approve = page.getByRole("button", { name: "Ajánlat jóváhagyása és tovább a 3. lépésre" });
  if (!(await approve.isDisabled())) throw new Error(`${prefix}: approve enabled before checklist`);
  await page.getByLabel("Méretek és tervek ellenőrizve").check();
  await page.getByLabel("Anyag- és vasalatköltség jóváhagyva").check();
  await page.getByLabel("Gyártási határidő visszaigazolva").check();
  await approve.click();

  await page.getByRole("heading", { name: "Automatikus utánkövetési sorozat" }).waitFor({ timeout: 15000 });
  await page.getByRole("button", { name: "Előnézet megnyitása" }).first().click();
  await page.getByText("Tisztelt Kovács Anna").first().waitFor();
  await page.screenshot({ path: `${out}/${prefix}-03-followup.png`, fullPage: true });

  await page.locator(".day-grid .slot").first().click();
  await page.getByRole("button", { name: "10:00" }).click();
  await page.getByRole("button", { name: "Időpont lefoglalása és tovább a 4. Riportra" }).click();

  await page.getByRole("heading", { name: "Riport" }).waitFor({ timeout: 15000 });
  await page.getByText("Kovács Anna").waitFor();
  await page.getByText("Mintaadat").first().waitFor();
  await page.getByRole("button", { name: "Új érdeklődés indítása" }).waitFor();
  await page.screenshot({ path: `${out}/${prefix}-04-report.png`, fullPage: true });

  const body = await page.locator("body").innerText();
  if (body.includes("\u2014") || body.includes("\u2013")) {
    throw new Error(`${prefix}: forbidden dash on page`);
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
