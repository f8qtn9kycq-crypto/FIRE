// Run against isolated local Vite previews of this branch (4788) and the previous exact #89 three-step baseline (4789).
// Configure FIRE_PREVIEW_URL, FIRE_BASELINE_URL, PLAYWRIGHT_MODULE, or CHROMIUM_PATH as needed.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const url = process.env.FIRE_PREVIEW_URL || "http://127.0.0.1:4788";
const baselineUrl = process.env.FIRE_BASELINE_URL || "http://127.0.0.1:4789";
for (const target of [url, baselineUrl]) {
  if (new URL(target).hostname !== "127.0.0.1") throw new Error("Use only isolated local previews.");
}
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const widths = [320, 375, 390];
const profile = { age: "42", retirementAge: "54", cash: "16", investments: "29", expenses: "17", contribution: "0" };

async function open(page, target = url) {
  await page.goto(target);
  const trigger = page.getByRole("button", { name: /^(核心輸入試算|開始填寫|繼續填寫|編輯核心資料|調整輸入)$/ });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "核心輸入試算" });
  await dialog.waitFor();
  if (target === baselineUrl) assert.equal(await dialog.locator("input:visible").count(), 2);
  else await assertStep(dialog, 1);
  return { trigger, dialog };
}
async function assertStep(dialog, number, visible = 2) {
  if (visible === 2) {
    const label = ["年齡", "目前資產", "退休現金流"][number - 1];
    const heading = dialog.getByRole("heading", { name: new RegExp(`${label} 第 ${number} 步，共 3 步`) });
    await heading.waitFor();
    assert.equal(await heading.locator(":scope > span").first().textContent(), label);
    const row = dialog.getByRole("list", { name: "填寫步驟" });
    assert.equal(await row.locator("li").count(), 3);
    assert.equal(await row.locator("button, a, [tabindex]").count(), 0);
    const active = row.locator('[aria-current="step"]');
    assert.equal(await active.locator(".core-input-step-node").textContent(), `${number}/3`);
    assert.equal(await active.locator(".core-input-step-label").count(), 0);
    assert.equal(await active.locator(".core-input-visually-hidden").textContent(), "目前步驟");
    assert.equal(await dialog.getByText(`第 ${number} 步，共 3 步`, { exact: true }).count(), 1);
    assert.equal(await row.locator("[data-step-state=complete]").count(), number - 1);
    assert.equal(await row.locator("[data-step-state=upcoming]").count(), 3 - number);
    assert.equal(await row.locator(".core-input-step-label").count(), 2);
    assert.ok(await heading.evaluate(el => parseFloat(getComputedStyle(el).fontSize)) > 18);
    if (number > 1) assert.equal(await row.locator("[data-step-state=complete]").first().locator(".core-input-step-node").textContent(), "✓");
    assert.ok(await row.locator(".core-input-step-label").first().evaluate(el => {
      const luminance = (rgb) => rgb.match(/\d+(?:\.\d+)?/g).slice(0, 3).map(Number).map(v => v / 255)
        .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
        .reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
      const text = luminance(getComputedStyle(el).color);
      const background = luminance(getComputedStyle(el.closest("dialog")).backgroundColor);
      return (Math.max(text, background) + .05) / (Math.min(text, background) + .05) >= 4.5;
    }));
    const group = dialog.getByRole("group", { name: label, exact: true });
    const legend = group.locator(":scope > legend");
    assert.equal(await legend.textContent(), label);
    assert.equal(await legend.evaluate(el => getComputedStyle(el).clipPath), "inset(50%)");
    assert.equal(await dialog.getByRole("button", { name: /顯示全部欄位|需要填寫引導/ }).count(), 0);
  }
  assert.equal(await dialog.locator("input:visible").count(), visible);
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
async function expectValue(page, id, value) {
  await page.waitForFunction(({ id, value }) => document.getElementById(id)?.value === value, { id, value });
}
async function endResult(page) {
  await page.locator("#planner-results-title").waitFor();
  await page.waitForFunction(() => document.activeElement?.id === "planner-results-title");
  return page.locator(".planner-results").innerText();
}

async function outer(page, label, resultAvailable = false) {
  const inputView = page.locator(".planner-inputs");
  const buttons = inputView.locator(".planner-input-actions");
  await buttons.getByRole("button", { name: label, exact: true }).waitFor();
  assert.equal(await buttons.locator(".primary-cta:visible").count(), 1);
  assert.equal(await inputView.locator(".input-progress, .planner-results-kicker").count(), 0);
  assert.equal(await page.locator(".sticky-summary").count(), 0);
  assert.equal(await buttons.getByRole("button", { name: "查看退休試算結果", exact: true }).count(), Number(resultAvailable));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
}

try {
  for (const width of widths) {
    for (const asset of ["cash", "investments"]) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true });
      const page = await context.newPage();
      await page.goto(url);
      await outer(page, "開始填寫");
      const { trigger, dialog } = await open(page);
      const change = (id, value) => dialog.locator("#" + id).fill(value);
      const next = dialog.getByRole("button", { name: "下一步" });
      const back = dialog.getByRole("button", { name: "上一步" });
      await layout(page, dialog);
      const heading = dialog.getByRole("heading", { name: /第 1 步，共 3 步/ });
      await focus(page, heading);
      await next.click();
      await page.waitForFunction(() => document.activeElement?.id === "age");
      assert.equal(await heading.isVisible(), true);
      await change("age", profile.age); await change("retirement-age", "38");
      await next.click();
      assert.equal(await dialog.getByText("退休年齡不能小於目前年齡。").isVisible(), true);
      await change("retirement-age", "95"); await next.click();
      assert.equal(await dialog.getByText("長期規劃年齡必須大於退休年齡。").isVisible(), true);
      await page.waitForFunction(() => document.activeElement?.id === "retirement-age");
      await change("retirement-age", profile.retirementAge);
      await page.keyboard.press("Escape"); await dialog.waitFor({ state: "hidden" });
      await outer(page, "繼續填寫");
      assert.equal(await page.getByText("下一步：現金或投資總額", { exact: true }).isVisible(), true);
      await trigger.click();
      await next.click();
      await focus(page, dialog.getByRole("heading", { name: /第 2 步，共 3 步/ }));
      await assertStep(dialog, 2);
      await next.click();
      assert.equal(await dialog.getByRole("alert").isVisible(), true);
      await page.waitForFunction(() => document.activeElement?.id === "cash");
      await change(asset, profile[asset]); await expectValue(page, asset, profile[asset]); await back.click();
      assert.equal(await dialog.locator("#age").inputValue(), profile.age);
      await next.click(); await assertStep(dialog, 2);
      await expectValue(page, asset, profile[asset]);
      await next.click();
      await focus(page, dialog.getByRole("heading", { name: /第 3 步，共 3 步/ }));
      await assertStep(dialog, 3);
      await page.keyboard.press("Escape"); await dialog.waitFor({ state: "hidden" });
      await focus(page, trigger);
      await trigger.click(); await assertStep(dialog, 1);
      assert.equal(await dialog.locator("#age").inputValue(), profile.age);
      await next.click(); await assertStep(dialog, 2);
      await expectValue(page, asset, profile[asset]);
      await dialog.getByRole("button", { name: "關閉" }).click();
      await dialog.waitFor({ state: "hidden" }); await focus(page, trigger);
      await trigger.click(); await assertStep(dialog, 1);
      await next.click(); await next.click();
      await change("expenses", profile.expenses); await change("annual-contribution", profile.contribution);
      await page.setViewportSize({ width, height: 360 });
      const enlarged = await page.addStyleTag({ content: "html { font-size: 137.5% !important; }" });
      await layout(page, dialog);
      await assertStep(dialog, 3);
      await enlarged.evaluate(el => el.remove());
      for (const key of ["Tab", "Tab", "Tab", "Tab", "Shift+Tab", "Shift+Tab"]) {
        await page.keyboard.press(key);
        assert.equal(await page.evaluate(() => document.activeElement === document.body || document.activeElement.closest("dialog")?.open), true);
      }
      await dialog.getByRole("button", { name: "查看退休試算結果" }).click();
      const guided = await endResult(page);
      await page.setViewportSize({ width, height: 844 });
      await page.locator(".planner-results-header").getByRole("button", { name: "調整規劃" }).click();
      await page.waitForFunction(() => document.activeElement?.id === "planner-inputs-title");
      await outer(page, "編輯核心資料", true);
      await page.locator(".planner-input-actions").getByRole("button", { name: "查看退休試算結果" }).click();
      assert.equal(await endResult(page), guided);
      await page.locator(".planner-results-header").getByRole("button", { name: "調整規劃" }).click();
      await trigger.click(); await assertStep(dialog, 1);
      assert.equal(await dialog.locator("#age").inputValue(), profile.age);
      await next.click(); await assertStep(dialog, 2);
      await expectValue(page, asset, profile[asset]);
      await next.click(); await assertStep(dialog, 3);
      assert.equal(await dialog.locator("#expenses").inputValue(), profile.expenses);
      if (width === 390 && asset === "cash") {
        // An unrelated tax error does not block group navigation, but still blocks results.
        await page.keyboard.press("Escape"); await dialog.waitFor({ state: "hidden" });
        await page.getByText("進階設定", { exact: true }).click();
        await page.getByText("稅務設定", { exact: true }).click();
        await page.locator("#capital-gains-tax-rate").fill("100");
        await outer(page, "調整輸入");
        await trigger.click(); await assertStep(dialog, 1);
        await next.click(); await assertStep(dialog, 2);
        await next.click(); await assertStep(dialog, 3);
        assert.equal(await dialog.getByRole("button", { name: "請先修正輸入設定" }).isDisabled(), true);
        assert.equal(await dialog.getByText("資本利得稅率必須介於 0%（含）與 100%（不含）之間。").isVisible(), true);
        console.log("PASS global tax-validation gate is preserved");
      }
      if (await dialog.isVisible()) {
        await page.keyboard.press("Escape"); await dialog.waitFor({ state: "hidden" });
      }
      await page.getByRole("button", { name: "重設", exact: true }).click();
      await page.getByRole("button", { name: "確認重設" }).click();
      await outer(page, "開始填寫");
      assert.equal(await dialog.isVisible(), false);
      await context.close();
      const directContext = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true });
      const direct = await directContext.newPage();
      const directDialog = (await open(direct, baselineUrl)).dialog;
      await directDialog.locator("#age").fill(profile.age);
      await directDialog.locator("#retirement-age").fill(profile.retirementAge);
      await directDialog.getByRole("button", { name: "下一步" }).click();
      await directDialog.locator("#" + asset).fill(profile[asset]);
      await directDialog.getByRole("button", { name: "下一步" }).click();
      await directDialog.locator("#expenses").fill(profile.expenses);
      await directDialog.locator("#annual-contribution").fill(profile.contribution);
      await directDialog.getByRole("button", { name: "查看退休試算結果" }).click();
      assert.equal(await endResult(direct), guided);
      await directContext.close();
      console.log(`PASS ${width}px / ${asset} / step, focus, exit, reduced viewport, parity`);
    }
  }
} finally {
  await browser.close();
}
