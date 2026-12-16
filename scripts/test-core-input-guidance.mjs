// Run against a local Vite preview with Playwright and Chromium installed outside the app.
// FIRE_PREVIEW_URL defaults to the local preview; PLAYWRIGHT_MODULE and CHROMIUM_PATH are optional.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const url = process.env.FIRE_PREVIEW_URL || "http://127.0.0.1:4788";
if (new URL(url).hostname !== "127.0.0.1") throw new Error("Use only an isolated local preview.");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const widths = [320, 375, 390];
const profile = { age: "42", retirementAge: "54", cash: "16", investments: "29", expenses: "17", contribution: "0" };

async function open(page) {
  await page.goto(url);
  const trigger = page.getByRole("button", { name: "核心輸入試算", exact: true });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "核心輸入試算" });
  await dialog.waitFor();
  assert.equal(await dialog.locator("input:visible").count(), 6);
  return { trigger, dialog };
}
async function layout(page, dialog) {
  const box = await dialog.boundingBox();
  assert.ok(box.x >= 0 && box.x + box.width <= page.viewportSize().width);
  const footer = await dialog.locator("footer").boundingBox();
  assert.ok(footer.y >= 0 && footer.y + footer.height <= page.viewportSize().height);
  assert.equal(await dialog.locator(".core-input-dialog-body").evaluate((el) => el.scrollWidth <= el.clientWidth), true);
}
async function focus(page, locator) {
  await page.waitForFunction((text) => document.activeElement?.textContent?.trim() === text, await locator.textContent());
}
async function endResult(page) {
  await page.locator("#planner-results-title").waitFor();
  await page.waitForFunction(() => document.activeElement?.id === "planner-results-title");
  return page.locator(".planner-results").innerText();
}

try {
  for (const width of widths) {
    for (const asset of ["cash", "investments"]) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true });
      const page = await context.newPage();
      const { trigger, dialog } = await open(page);
      const change = (id, value) => dialog.locator("#" + id).fill(value);
      const help = dialog.getByRole("button", { name: "需要填寫引導？" });
      const all = dialog.getByRole("button", { name: "顯示全部欄位" });
      const next = dialog.getByRole("button", { name: "下一步" });
      const back = dialog.getByRole("button", { name: "上一步" });
      await layout(page, dialog);
      await help.click();
      assert.equal(await dialog.locator("input:visible").count(), 2);
      const heading = dialog.getByRole("heading", { name: /第 1 步，共 3 步/ });
      await focus(page, heading);
      await next.click();
      await page.waitForFunction(() => document.activeElement?.id === "age");
      assert.equal(await heading.isVisible(), true);
      await change("age", profile.age); await change("retirement-age", "38");
      await next.click();
      assert.equal(await dialog.getByText("退休年齡不能小於目前年齡。").isVisible(), true);
      await change("retirement-age", profile.retirementAge); await next.click();
      await focus(page, dialog.getByRole("heading", { name: /第 2 步，共 3 步/ }));
      assert.equal(await dialog.locator("input:visible").count(), 2);
      await next.click();
      assert.equal(await dialog.getByRole("alert").isVisible(), true);
      await change(asset, profile[asset]); await back.click();
      assert.equal(await dialog.locator("#age").inputValue(), profile.age);
      await next.click();
      assert.equal(await dialog.locator("#" + asset).inputValue(), profile[asset]);
      await next.click();
      await focus(page, dialog.getByRole("heading", { name: /第 3 步，共 3 步/ }));
      await all.click(); assert.equal(await dialog.locator("input:visible").count(), 6);
      assert.equal(await dialog.locator("#" + asset).inputValue(), profile[asset]);
      await page.keyboard.press("Escape"); await dialog.waitFor({ state: "hidden" });
      await focus(page, trigger);
      await trigger.click(); assert.equal(await dialog.locator("input:visible").count(), 6);
      assert.equal(await dialog.locator("#" + asset).inputValue(), profile[asset]);
      await help.click(); await next.click(); await next.click();
      await change("expenses", profile.expenses); await change("annual-contribution", profile.contribution);
      await page.setViewportSize({ width, height: 360 });
      await layout(page, dialog);
      for (const key of ["Tab", "Tab", "Tab", "Tab", "Shift+Tab", "Shift+Tab"]) {
        await page.keyboard.press(key);
        assert.equal(await page.evaluate(() => document.activeElement === document.body || document.activeElement.closest("dialog")?.open), true);
      }
      await dialog.getByRole("button", { name: "查看退休試算結果" }).click();
      const guided = await endResult(page);
      await context.close();
      const directContext = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true });
      const direct = await directContext.newPage();
      const directDialog = (await open(direct)).dialog;
      for (const [id, val] of [["age", profile.age], ["retirement-age", profile.retirementAge], [asset, profile[asset]], ["expenses", profile.expenses], ["annual-contribution", profile.contribution]]) {
        await directDialog.locator("#" + id).fill(val);
      }
      await directDialog.getByRole("button", { name: "查看退休試算結果" }).click();
      assert.equal(await endResult(direct), guided);
      await directContext.close();
      console.log(`PASS ${width}px / ${asset} / step, focus, exit, reduced viewport, parity`);
    }
  }
} finally {
  await browser.close();
}
