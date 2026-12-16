// Compare isolated Vite builds: B inline (4788) vs A production modal (4789).
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const inline = new URL(process.env.FIRE_PREVIEW_URL || "http://127.0.0.1:4788/FIRE/?blank=1");
const modal = new URL(process.env.FIRE_BASELINE_URL || "http://127.0.0.1:4789/FIRE/?blank=1");
for (const url of [inline, modal]) assert.equal(url.hostname, "127.0.0.1", "Use only isolated local previews");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const firstAge = "#age";
const retirementAge = "#retirement-age";
const results = "查看退休試算結果";

async function step(scope, n) {
  const title = scope.getByRole("heading", { name: new RegExp(`第 ${n} 步，共 3 步`) });
  await title.waitFor();
  assert.equal(await scope.locator('li[aria-current="step"] .core-input-step-node').textContent(), `${n}/3`);
  assert.equal(await scope.getByText(`第 ${n} 步，共 3 步`, { exact: true }).count(), 1);
  assert.equal(await scope.locator("input:visible").count(), 2);
  return title;
}
async function fillPlan(scope, asset) {
  await scope.locator(firstAge).fill("25");
  await scope.locator(retirementAge).fill("65");
  await button(scope, "下一步").click();
  await step(scope, 2);
  await scope.locator("#" + asset).fill("25");
  await button(scope, "下一步").click();
  await step(scope, 3);
  await scope.locator("#expenses").fill("36");
  await scope.locator("#annual-contribution").fill("6");
}
async function readResults(page) {
  await page.locator("#planner-results-title").waitFor();
  await page.waitForFunction(() => document.activeElement?.id === "planner-results-title");
  return page.locator(".planner-results").innerText();
}

try {
  for (const width of [320, 375, 390, 1024]) for (const asset of ["cash", "investments"]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, isMobile: width < 500, hasTouch: width < 500 });
    try {
      const b = await ctx.newPage();
      await b.goto(inline.href);
      const form = b.locator(".core-input-inline");
      const title = await step(form, 1);
      assert.equal(await b.locator("dialog[open]").count(), 0);
      assert.equal(await button(b, "開始填寫").count(), 0);
      assert.ok(await b.evaluate(() => !document.activeElement?.matches("input,textarea,select")));
      assert.equal(await form.locator(firstAge).inputValue(), "");
      assert.equal(await form.locator(firstAge).getAttribute("placeholder"), "例：25");
      await button(form, "下一步").click();
      await b.waitForFunction(() => document.activeElement.id === "age");
      await form.locator(firstAge).fill("25");
      await form.locator(retirementAge).fill("24");
      await button(form, "下一步").click();
      assert.equal(await form.getByText("退休年齡不能小於目前年齡。", { exact: true }).count(), 1);
      await b.waitForFunction(() => document.activeElement.id === "retirement-age");

      if (width < 500) {
        // Compact visual viewport with focus present. This is not a physical keyboard test.
        await b.setViewportSize({ width, height: 360 });
        assert.ok(await b.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
        await button(form, "下一步").scrollIntoViewIfNeeded();
        const bounds = await button(form, "下一步").boundingBox();
        assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= 361);
        await b.setViewportSize({ width, height: 844 });
      }

      await fillPlan(form, asset);
      assert.ok(await form.isVisible(), "last valid field must not make the form disappear");
      const third = await step(form, 3);
      assert.ok(await third.evaluate(node => node.tagName === "H2"));
      await button(form, "上一步").click();
      const second = await step(form, 2);
      await b.waitForFunction((text) => document.activeElement?.textContent === text, await second.textContent());
      assert.equal(await form.locator("#" + asset).inputValue(), "25");
      await button(form, "下一步").click();
      assert.equal(await form.locator("#expenses").inputValue(), "36");
      if (width === 390 && asset === "cash") {
        await b.getByText("進階設定", { exact: true }).click();
        await b.getByText("稅務設定", { exact: true }).click();
        await b.locator("#capital-gains-tax-rate").fill("100");
        assert.ok(await button(form, "請先修正輸入設定").isDisabled());
        await b.locator("#capital-gains-tax-rate").fill("0");
      }
      await button(form, results).click();
      const inlineResult = await readResults(b);

      const a = await ctx.newPage();
      await a.goto(modal.href);
      assert.equal(await a.locator(firstAge + ":visible").count(), 0);
      await button(a, "開始填寫").click();
      const dialog = a.getByRole("dialog", { name: "核心輸入試算" });
      await step(dialog, 1);
      await fillPlan(dialog, asset);
      await button(dialog, results).click();
      assert.equal(await readResults(a), inlineResult);
      await a.close();

      await button(b.locator(".planner-results-header"), "調整規劃").click();
      await button(b.locator(".planner-input-actions"), results).waitFor();
      assert.equal(await form.count(), 0);
      await button(b, "編輯核心資料").click();
      await step(form, 1);
      assert.equal(await form.locator(firstAge).inputValue(), "25");
      await button(form, "收合").click();
      await b.waitForFunction(() => document.activeElement?.textContent.trim() === "編輯核心資料");
      if (width === 390 && asset === "cash") {
        // Warnings belong to the plan, not a specific visible input step.
        await button(b, "編輯核心資料").click();
        await form.locator(firstAge).fill("65");
        await form.locator(retirementAge).fill("65");
        await b.getByText("進階設定", { exact: true }).click();
        await b.getByText("進階假設", { exact: true }).click();
        const horizon = b.getByLabel("長期規劃到幾歲");
        await horizon.fill("80");
        const banner = b.locator(".planner-inputs > .validation-alert");
        const longevity = banner.getByText("退休後規劃期約 15 年，時間偏短。", { exact: true });
        await longevity.waitFor();
        await button(form, "收合").click();
        assert.equal(await form.count(), 0);
        assert.ok(await longevity.isVisible());
        await horizon.fill("121");
        await banner.getByText("長期規劃年齡不能超過 120 歲。", { exact: true }).waitFor();
        await step(form, 1);
        assert.equal(await button(b.locator(".planner-input-actions"), results).count(), 0);
        assert.equal(await b.locator(".validation-alert").count(), 1);
        await horizon.fill("80");
        await button(b.locator(".planner-input-actions"), "編輯核心資料").waitFor();
        console.log("PASS longevity warning survives collapse; advanced error is visible on step one");
      }
      await button(b, "編輯核心資料").click();
      await button(form, "下一步").click();
      await step(form, 2);
      await button(b, "重設").click();
      await button(b, "確認重設").click();
      await step(form, 1);
      assert.equal(await form.locator(firstAge).inputValue(), "");
      assert.ok(await title.isVisible());
      assert.equal(await b.locator("dialog[open]").count(), 0);
      console.log(`PASS ${width} / ${asset}: one less click, three steps, result parity, edit and reset`);
    } finally {
      await ctx.close();
    }
  }
} finally {
  await browser.close();
}
