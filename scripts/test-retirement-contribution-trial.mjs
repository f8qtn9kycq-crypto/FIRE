import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { calculateResults, initialInputs } from "../src/utils/fireEngine.js";
import { getPlanStory } from "../src/utils/decisionStory.js";
import { formatContributionDifference } from "../src/utils/retirementContributionTrial.js";
const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const url = process.env.FIRE_QA_URL || "http://127.0.0.1:4988/FIRE/";
const base = { ...initialInputs, age:25, retAge:65, cash:1, expenses:15, annualContrib:6 };

async function seed(page, plan) {
  await page.addInitScript(data => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async text => { window.__qaShare = text; } },
    });
    if (!sessionStorage.getItem("synthetic-seed-ready")) {
      localStorage.setItem("fire-inputs", JSON.stringify(data));
      sessionStorage.setItem("synthetic-seed-ready", "1");
    }
  }, plan);
  await page.goto(url);
  await page.getByRole("button", { name:"查看退休試算結果", exact:true }).click();
}

for (const engine of [pw.chromium, pw.webkit]) {
  const browser = await engine.launch();
  try {
    for (const width of [320, 375, 390]) {
      const context = await browser.newContext({ viewport: { width, height: 844 } });
      try {
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", error => errors.push(error.message));
        const plan = width === 390 ? { ...base, currencyCode:"USD", cgTax:20 } : base;
        const unit = plan.currencyCode === "USD" ? "萬美元" : "萬元";
        await seed(page, plan);
        const button = name => page.getByRole("button", { name, exact:true });
        const trial = page.locator(".retirement-contribution-trial");
        const trigger = trial.locator("summary");
        const value = page.getByLabel(`退休前每年投入（${unit}）`);
        const apply = button("套用到目前方案");
        const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem("fire-inputs")));
        const snapshot = await stored(), href = page.url();
        const baseline = calculateResults(plan);
        const baselineRate = getPlanStory(baseline).achievementRate;
        const comparison = trial.locator(".retirement-contribution-result");
        const achievement = comparison.locator(".retirement-contribution-achievement");
        const topRate = page.getByText("FIRE 目標完成度", { exact:false }).locator("..").locator("span").first();
        const compare = async amount => {
          const candidate = calculateResults({ ...plan, annualContrib:amount });
          const delta = (candidate.portAtRet - baseline.portAtRet) * baseline.currency.rate / 10_000;
          const candidateRate = getPlanStory(candidate).achievementRate;
          assert.equal(await comparison.locator(".retirement-contribution-difference").textContent(), formatContributionDifference(delta, unit));
          assert.equal(await achievement.textContent(), `FIRE 達成率：原方案 ${baselineRate}% → 試算 ${candidateRate}%`);
          assert.equal(await topRate.textContent(), `${baselineRate}%`);
          assert.equal(await comparison.getAttribute("role"), "status");
          assert.equal(await comparison.locator("[role=status], [aria-live]").count(), 0);
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
          assert.equal(await trial.locator(".retirement-contribution-pending").textContent(), "未套用");
        };
        const unchanged = async () => {
          assert.deepEqual(await stored(), snapshot);
          assert.equal(page.url(), href);
        };

        assert.equal(await page.getByText("試另一個退休年齡", {exact:true}).count(), 0);
        assert.equal(await value.count(), 0);
        await trigger.focus();
        await page.keyboard.press("Enter");
        await value.waitFor();
        assert.equal(await value.inputValue(), "6");
        assert.equal(await trial.locator(".retirement-contribution-result").textContent(), "");
        assert.equal(await apply.isDisabled(), true);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
        assert((await button(`增加 1 ${unit}`).boundingBox()).height >= 44);
        await button(`增加 1 ${unit}`).click();
        await compare(7);
        await value.fill("5");
        await compare(5);
        await value.fill("6.0001");
        await compare(6.0001);
        await value.fill("6");
        assert.equal(await achievement.count(), 0);
        await value.fill("6.25");
        await button(`增加 1 ${unit}`).click();
        assert.equal(await value.inputValue(), "7.25");
        await button(`減少 1 ${unit}`).click();
        await compare(6.25);
        await value.fill("-1");
        assert.match(await trial.getByRole("alert").innerText(), /最低為 0/);
        assert.equal(await achievement.count(), 0);
        await value.fill("");
        assert.equal(await achievement.count(), 0);
        await value.fill("abc");
        assert.equal(await achievement.count(), 0);
        assert.equal(await apply.isDisabled(), true);
        await unchanged();
        await value.press("Escape");
        await value.waitFor({state:"detached"});
        assert.equal(await trigger.evaluate(el => el === document.activeElement), true);
        await trigger.click();
        await value.fill("0");
        await compare(0);
        assert.equal(await button(`減少 1 ${unit}`).isDisabled(), true);
        await trigger.click();
        await trigger.click();
        assert.equal(await value.inputValue(), "6");
        await value.fill("0");
        await button("取消").click();
        await unchanged();
        await trigger.click();
        await value.fill("6.25");
        await compare(6.25);
        await apply.click();
        await value.waitFor({state:"detached"});
        assert.equal(await trigger.evaluate(el => el === document.activeElement), true);
        assert.deepEqual(await stored(), { ...snapshot, annualContrib:6.25 });
        assert.equal(await topRate.textContent(), `${getPlanStory(calculateResults({ ...plan, annualContrib:6.25 })).achievementRate}%`);
        assert.equal(await achievement.count(), 0);
        assert.equal(page.url(), href);
        await page.locator(".planner-tools > summary").click();
        await button("分享").click();
        await button("複製試算連結").click();
        assert.equal(await page.evaluate(() => window.__qaShare), href);
        assert.deepEqual(await stored(), { ...snapshot, annualContrib:6.25 });
        await page.reload();
        assert.deepEqual(await stored(), { ...snapshot, annualContrib:6.25 });
        assert.deepEqual(errors, []);
        console.log(`PASS ${engine.name()} ${width}px ${plan.currencyCode}`);
      } finally {
        await context.close();
      }
    }
    const immediate = await browser.newContext({ viewport:{width:320,height:844} });
    try {
      const page = await immediate.newPage();
      await seed(page,{ ...base, retAge:base.age });
      assert.equal(await page.locator(".retirement-contribution-trial").count(),0);
      console.log(`PASS ${engine.name()} immediate retirement`);
    } finally {
      await immediate.close();
    }
  } finally {
    await browser.close();
  }
}
