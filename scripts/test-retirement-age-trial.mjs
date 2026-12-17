import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { calculateResults, initialInputs } from "../src/utils/fireEngine.js";
import { getPlanStory } from "../src/utils/decisionStory.js";
const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const url = process.env.FIRE_QA_URL || "http://127.0.0.1:4988/FIRE/";
const base = { ...initialInputs, age:25, retAge:65, cash:80, expenses:15 };
const expected = age => getPlanStory(calculateResults({ ...base, retAge:age })).achievementRate + "%";
for(const engine of [pw.chromium,pw.webkit]){
  const browser = await engine.launch();
  try {
    for(const width of [320,390,412,1024]){
      const context = await browser.newContext({ viewport:{width,height:844} });
      try{
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", e => errors.push(e.message));
        const button = name => page.getByRole("button",{name,exact:true});
        await page.addInitScript(base => {
          if (!sessionStorage.getItem("synthetic-seed-ready")) {
            localStorage.setItem("fire-inputs", JSON.stringify(base));
            sessionStorage.setItem("synthetic-seed-ready", "1");
          }
        }, base);
        await page.goto(url);
        await button("查看退休試算結果").click();
        const trial = page.locator(".retirement-age-trial");
        const trigger = trial.locator("summary");
        const age = page.getByLabel("試算退休年齡（歲）");
        const compared = trial.locator(".retirement-age-result strong").last();
        const apply = button("套用到目前方案");
        const stored = () => page.evaluate(()=>JSON.parse(localStorage.getItem("fire-inputs")));
        const compare = async n => {
          await page.waitForFunction(expected => document.querySelector(".retirement-age-result strong") &&
            [...document.querySelectorAll(".retirement-age-result strong")].at(-1)?.textContent===expected, expected(n));
          assert.equal(await compared.textContent(),expected(n));
        };
        assert.equal(await age.count(),0);
        const href = page.url();
        await trigger.focus();
        await page.keyboard.press("Enter");
        await age.waitFor();
        assert.equal(await age.inputValue(),"65");
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
        assert.equal(await apply.isDisabled(), true);
        assert((await button("增加 1 歲").boundingBox()).height>=44);
        await button("增加 1 歲").click();
        await compare(66);
        assert.equal(await trial.locator(".retirement-age-pending").textContent(),"未套用");
        assert.match(await trial.locator(".retirement-age-result").innerText(),/目標完成度/);
        assert.match(await trial.locator(".retirement-age-result").innerText(),/原/);
        await button("減少 1 歲").click();
        assert.equal(await age.inputValue(),"65");
        await age.fill("55");
        await compare(55);
        assert.equal(await age.inputValue(),"55");
        await age.fill("65.25");
        await compare(65.25);
        assert.equal(await page.locator(".phase-summary-rate span").textContent(),expected(65));
        assert.deepEqual(await stored(),base);
        assert.equal(page.url(),href);
        for(const value of ["","24","95"]){
          await age.fill(value);
          assert.equal(await age.getAttribute("aria-invalid"),"true");
          assert.equal(await apply.isDisabled(),true);
        }
        await age.fill("67");
        await age.press("Escape");
        await age.waitFor({state:"hidden"});
        assert(await trigger.evaluate(el=>el===document.activeElement));
        assert.deepEqual(await stored(),base);
        await trigger.click();
        await age.waitFor();
        assert.equal(await age.inputValue(),"65");
        await age.fill("67");
        await button("取消").click();
        assert.deepEqual(await stored(),base);
        await trigger.click();
        await age.fill("65.25");
        await compare(65.25);
        await apply.click();
        await page.waitForFunction(()=>JSON.parse(localStorage.getItem("fire-inputs")).retAge===65.25);
        assert.deepEqual(await stored(),{...base,retAge:65.25});
        assert.equal(await page.locator(".phase-summary-rate span").textContent(),expected(65.25));
        assert.equal(page.url(),href);
        assert.deepEqual(errors,[]);
        // A temporary imported/shared scenario requires the existing explicit save.
        await page.goto(new URL("?age=29&retAge=64&cash=90&expenses=17",url).href);
        await button("查看退休試算結果").click();
        const raw = await stored();
        assert.equal(await page.locator(".shared-plan-notice").isVisible(),true);
        await trigger.click();
        await age.fill("62");
        await apply.click();
        assert.deepEqual(await stored(),raw);
        assert.equal(await page.locator(".shared-plan-notice").isVisible(),true);
        assert.equal(new URL(page.url()).search,"");
        console.log(engine.name(),width,"PASS exact input, isolated preview, keyboard cancel, expected engine output, explicit apply, shared-plan boundary");
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
