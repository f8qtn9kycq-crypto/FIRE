// DEMO ONLY: run against an isolated localhost preview, with externally installed Playwright.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = new URL(process.env.FIRE_PREVIEW_URL || "http://127.0.0.1:4791/FIRE/");
if (base.hostname !== "127.0.0.1") throw new Error("Use an isolated local demo.");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const labels = ["年齡", "目前資產", "退休現金流"];
const short = ["年齡", "資產", "現金流"];
async function step(dialog, page, variant, number) {
  const n = number - 1;
  const heading = ["C", "D", "E", "F"].includes(variant)
    ? dialog.locator("ol [aria-current=step]")
    : dialog.getByRole("heading", { name: new RegExp(labels[n] + " 第 " + number + " 步，共 3 步") });
  await heading.waitFor();
  await page.waitForFunction(() => document.activeElement.matches('dialog h3, dialog li[aria-current=step]'));
  assert.ok((await heading.textContent()).includes("第 " + number + " 步，共 3 步"));
  const active = await heading.evaluate((el) => ({focused: el === document.activeElement, font: parseFloat(getComputedStyle(el).fontSize)}));
  assert.equal(active.focused, true);
  if (variant === "D") {
    assert.ok(await dialog.locator(".core-progress-demo-node-title").evaluate(el => parseFloat(getComputedStyle(el).fontSize)) > 18);
  } else if (variant === "E" || variant === "F") {
    assert.ok(await heading.locator("strong").evaluate(el => parseFloat(getComputedStyle(el).fontSize)) > 18);
  } else assert.ok(active.font > 18);
  assert.equal(await dialog.locator("input:visible").count(), 2);
  assert.equal(await dialog.getByRole("group", { name: labels[n], exact: true }).count(), 1);
  if (variant === "C") {
    assert.equal(await dialog.locator("h3").count(), 0);
    assert.equal(await dialog.locator(".core-progress-demo-strip li").count(), 3);
    assert.ok((await heading.textContent()).startsWith(short[n]));
    assert.equal(await dialog.locator(".core-input-guide-progress, .core-progress-demo-footer-progress").count(), 0);
  } else if (variant === "A") {
    assert.equal(await dialog.locator("header .core-input-guide-progress").textContent(), number + "/3");
    assert.equal(await dialog.locator(".core-progress-demo-footer-progress, .core-progress-demo-strip").count(), 0);
  } else if (variant === "D") {
    const nodes = dialog.locator(".core-progress-demo-nodes");
    assert.equal(await nodes.locator('[data-step-state="complete"]').count(), n);
    assert.equal(await nodes.locator('[data-step-state="upcoming"]').count(), 2 - n);
    assert.equal(await nodes.locator("button").count(), 0);
    assert.equal(await nodes.locator('[aria-current="step"] > [aria-hidden]').textContent(), String(number));
    if (n) assert.equal(await nodes.locator('[data-step-state="complete"]').first().locator("[aria-hidden]").textContent(), "✓");
    assert.equal(await dialog.locator(".core-progress-demo-node-title").textContent(), labels[n]);
  } else if (variant === "E" || variant === "F") {
    const strip = dialog.locator(".core-progress-demo-status");
    assert.equal(await strip.locator("button").count(), variant === "F" ? n : 0);
    assert.equal(await strip.locator('[data-step-state="upcoming"] button').count(), 0);
    assert.equal(await strip.locator('[aria-current="step"] strong').textContent(), short[n]);
    if (variant === "E") {
      assert.equal((await strip.locator('[data-step-state="current"] small').textContent()).trim(), "目前");
      if (n) assert.equal((await strip.locator('[data-step-state="complete"] small').first().textContent()).trim(), "已完成");
      if (n < 2) assert.equal((await strip.locator('[data-step-state="upcoming"] small').first().textContent()).trim(), "接下來");
    }
  } else if (variant === "G") {
    assert.equal(await dialog.locator(".core-input-guide-progress, .core-progress-demo-footer-progress, ol").count(), 0);
    const label = ["下一步：填資產", "下一步：填現金流", "查看試算結果"][n];
    assert.ok(await dialog.getByRole("button", { name: label, exact: true }).isVisible());
  } else {
    const footer = dialog.locator("footer .core-progress-demo-footer-progress");
    assert.equal((await footer.textContent()).trim(), number + "/3");
    assert.equal(await footer.locator('[data-step-state="complete"]').count(), n);
    assert.equal(await footer.locator('[data-step-state="current"]').count(), 1);
    assert.equal(await footer.locator('[data-step-state="current"]').evaluate(el => getComputedStyle(el).outlineStyle), "dashed");
    assert.equal(await footer.locator("button, a, [tabindex]").count(), 0);
    assert.equal(await dialog.locator(".core-input-guide-progress, .core-progress-demo-strip").count(), 0);
  }
  assert.equal(await dialog.locator(".core-input-dialog-body").evaluate(el => el.scrollWidth <= el.clientWidth), true);
}
try {
  for (const width of [320, 375, 390]) {
    let expected;
    for (const variant of ["A","B","C","D","E","F","G"]) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true });
      const page = await context.newPage();
      const url = new URL(base);
      url.search = new URLSearchParams({ progressDemo: variant, blank: "1" }).toString();
      await page.goto(url.href);
      await page.waitForFunction(() => !new URL(location.href).searchParams.has("progressDemo"));
      assert.equal(new URL(page.url()).searchParams.get("blank"), "1");
      const trigger = page.getByRole("button", { name: "核心輸入試算", exact: true });
      await trigger.click();
      const dialog = page.getByRole("dialog", { name: "核心輸入試算" });
      assert.equal(await dialog.getAttribute("data-progress-demo"), variant);
      await step(dialog, page, variant, 1);
      const next = dialog.getByRole("button", { name: /^下一步(?:：填.*)?$/ });
      await next.click(); await page.waitForFunction(() => document.activeElement?.id === "age");
      await dialog.locator("#age").fill("42");
      await dialog.locator("#retirement-age").fill("54");
      await next.click(); await step(dialog, page, variant, 2);
      await dialog.locator("#cash").fill("16");
      await next.click(); await step(dialog, page, variant, 3);
      if (variant === "F") {
        await dialog.getByRole("button", { name: "返回年齡（已完成）" }).press("Enter");
        await step(dialog, page, variant, 1);
        await dialog.locator("#retirement-age").fill("30");
        await next.click(); await page.waitForFunction(() => document.activeElement?.id === "retirement-age");
        assert.equal(await dialog.locator('[aria-current="step"] strong').textContent(), "年齡");
        assert.equal(await dialog.locator(".core-progress-demo-status button").count(), 0);
        await dialog.locator("#retirement-age").fill("54");
        await next.click(); await step(dialog, page, variant, 2);
        await next.click(); await step(dialog, page, variant, 3);
      }
      await dialog.getByRole("button", { name: "上一步", exact: true }).click();
      await step(dialog, page, variant, 2);
      assert.equal(await dialog.locator("#cash").inputValue(), "16");
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      await page.waitForFunction(() => document.activeElement?.textContent.trim() === "核心輸入試算");
      await trigger.click(); await step(dialog, page, variant, 1);
      assert.equal(await dialog.locator("#age").inputValue(), "42");
      await next.click(); await step(dialog, page, variant, 2);
      await next.click(); await step(dialog, page, variant, 3);
      await dialog.locator("#expenses").fill("17");
      await dialog.locator("#annual-contribution").fill("0");
      await page.setViewportSize({ width, height: 360 });
      const footer = await dialog.locator("footer").boundingBox();
      assert.ok(footer.y >= 0 && footer.y + footer.height <= 360);
      for (const key of ["Tab", "Tab", "Shift+Tab", "Shift+Tab"]) {
        await page.keyboard.press(key);
        assert.equal(await page.evaluate(() => document.activeElement === document.body || document.activeElement.closest("dialog")?.open), true);
      }
      await dialog.getByRole("button", { name: /^查看(?:退休)?試算結果$/ }).click();
      await page.locator("#planner-results-title").waitFor();
      const result = await page.locator(".planner-results").innerText();
      expected ??= result;
      assert.equal(result, expected);
      await page.setViewportSize({ width, height: 844 });
      await page.locator(".planner-results-header").getByRole("button", { name: "調整規劃" }).click();
      await page.waitForFunction(() => document.activeElement?.id === "planner-inputs-title");
      await trigger.click(); await step(dialog, page, variant, 1);
      await page.keyboard.press("Escape"); await dialog.waitFor({ state: "hidden" });
      const newVariant = { A: "B", B: "C", C: "D", D: "E", E: "F", F: "G", G: "A" }[variant];
      await page.getByRole("button", { name: new RegExp("^" + newVariant + " ") }).click();
      await trigger.click(); await step(dialog, page, newVariant, 1);
      assert.equal(await dialog.getAttribute("data-progress-demo"), newVariant);
      assert.equal(await dialog.locator("#age").inputValue(), "42");
      console.log("PASS", width, variant, "all steps / selection / keyboard / parity");
      await context.close();
    }
  }
} finally {
  await browser.close();
}
