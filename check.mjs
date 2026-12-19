import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
const page = await b.newPage({ viewport: { width: 1440, height: 960 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto("http://localhost:3000");
await page.waitForTimeout(800);
await page.screenshot({ path: "/tmp/desktop.png" });
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(300);
await page.screenshot({ path: "/tmp/mobile.png" });
for (let i = 1; i <= 6; i++) {
  await page
    .locator("nav button")
    .nth(i % 6)
    .click();
  console.log(await page.locator("h1").innerText());
  if (i === 1) {
    await page.getByText("Server Explorer", { exact: true }).first().click();
    await page.getByText("VALORANT", { exact: true }).click();
    await page.getByRole("button", { name: "Warschau" }).click();
  }
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
}
await page.selectOption(
  '[aria-label="Testserver"]',
  "https://fra.speedtest.clouvider.net/backend",
);
await page.reload();
assert.equal(
  await page.locator('[aria-label="Testserver"]').inputValue(),
  "https://fra.speedtest.clouvider.net/backend",
);
await page.selectOption('[aria-label="Testmodus"]', process.env.MODE || "0");
await page.selectOption('[aria-label="Testserver"]', "/measure");
const session = await page.context().newCDPSession(page);
await session.send("Network.enable");
await session.send("Network.emulateNetworkConditions", {
  offline: false,
  latency: 40,
  downloadThroughput: 2500000,
  uploadThroughput: 1250000,
});
await page.route("**/measure/**", (route) => route.abort());
await page.click(".launch");
await page.waitForSelector("text=Kein Messserver erreichbar.");
await page.unroute("**/measure/**");
await page.click(".launch");
await page.waitForSelector(".testing.down");
await page.waitForTimeout(1700);
await page.screenshot({ path: "/tmp/active.png" });
await page.waitForSelector("text=Test abgeschlossen", { timeout: 45000 });
await page.screenshot({ path: "/tmp/done.png" });
assert.equal(await page.locator(".rail").getAttribute("aria-valuenow"), "100");
const numbers = await page.locator(".metricValue").allTextContents();
for (const [i, target] of [20, 10].entries()) {
  const rate = parseFloat(numbers[i].replace(",", "."));
  assert(rate > 0 && rate < target * 1.25);
  console.log("Abweichung %", (100 * (rate - target)) / target);
}
await page.click(".launch");
await page.click(".launch");
await page.waitForSelector("text=Test abgebrochen", { timeout: 3000 });
await page.reload();
await page.locator("nav button").last().click();
await page.getByText("Details", { exact: true }).click();
await page.waitForSelector("text=Test abgeschlossen");
await page.locator("nav button").nth(2).click();
await page.locator(".rings button").nth(3).click();
assert.equal(await page.locator(".rings button").count(), 8);
assert.equal(await page.locator(".legend strong").count(), 6);
await page.waitForTimeout(1200);
await page.screenshot({ path: "/tmp/scores.png" });
assert.deepEqual(errors, []);
await b.close();
