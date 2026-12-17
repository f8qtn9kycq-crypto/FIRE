import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { serializePlanFile } from "../src/utils/planFile.js";
import { initialInputs } from "../src/utils/fireEngine.js";
const { chromium, webkit } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE);
const url = process.env.FIRE_QA_URL || "http://127.0.0.1:4988/FIRE/?blank=1";
const button = (page, name) => page.getByRole("button", { name, exact: true });
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch();
  try {
    for (const width of [320, 390, 1024]) {
      const context = await browser.newContext({ viewport: { width, height: 844 }, acceptDownloads: true });
      const p = await context.newPage();
      const errors = [];
      p.on("pageerror", error => errors.push(error.message));
      try {
        await p.addInitScript(() => {
          Object.defineProperty(navigator, "clipboard", {
            configurable: true,
            value: { writeText: async url => {
              if (window.__qaClipboardDenied) throw new Error("synthetic denial");
              window.__qaShare = url;
            } }
          });
        });
        await p.goto(url);
        const more = p.locator(".planner-tools > summary");
        const tools = p.getByRole("region", { name: "更多工具" });
        const advanced = p.locator(".advanced-panel > summary");
        const heading = p.getByRole("heading", { name: "退休規劃", exact: true });
        assert.equal(await button(p, "分享").count(), 0);
        assert.equal(await advanced.isVisible(), false);
        assert.equal(await more.getAttribute("aria-label"), "更多");
        assert.equal((await more.innerText()).trim(), "");
        assert.equal(await more.locator("svg").count(), 1);
        const before = await heading.boundingBox();
        await more.click();
        await tools.waitFor();
        assert.equal(Math.round((await heading.boundingBox()).y), Math.round(before.y), "tools must not shift the input form");
        assert((await more.boundingBox()).height >= 44 && (await more.boundingBox()).width >= 44);
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width);
        const rows = await tools.locator(".planner-secondary-tool").evaluateAll(nodes =>
          nodes.map(node => {
            const {fontSize,fontWeight,fontStyle,fontFamily,lineHeight,color,gap} = getComputedStyle(node);
            const {width,height} = node.querySelector("svg").getBoundingClientRect();
            return {fontSize,fontWeight,fontStyle,fontFamily,lineHeight,color,gap,width,height,rowHeight:node.getBoundingClientRect().height};
          }));
        assert.equal(rows.length,5);
        const {rowHeight:referenceHeight, ...reference} = rows[0];
        assert(referenceHeight>=44);
        for(const {rowHeight,...style} of rows){
          assert(rowHeight>=44);
          assert.deepEqual(style,reference,"all five menu rows share one typography and icon style");
        }
        const backup = tools.locator(".plan-transfer > summary");
        await backup.click();
        const file = tools.locator("#plan-file-input");
        await file.setInputFiles({ name: "broken.json", mimeType: "application/json", buffer: Buffer.from("{not json") });
        await tools.getByRole("alert").waitFor();
        assert.match(await tools.getByRole("alert").innerText(), /無法解析 JSON/);
        const blank = await p.evaluate(() => localStorage.getItem("fire-inputs"));
        const example = serializePlanFile({...initialInputs,age:27,retAge:65,cash:45,expenses:10});
        await file.setInputFiles({ name: "fictional.json", mimeType: "application/json", buffer: Buffer.from(example) });
        await p.getByRole("heading", { name: "確認要匯入的方案" }).waitFor();
        await button(p, "取消匯入").click();
        assert.equal(await p.evaluate(() => localStorage.getItem("fire-inputs")), blank);
        await p.keyboard.press("Escape");
        await tools.waitFor({ state: "hidden" });
        assert(await more.evaluate(e => e===document.activeElement));
        await p.locator("#age").fill("25");
        await p.locator("#retirement-age").fill("65");
        await button(p, "下一步").click();
        await p.locator("#cash").fill("30");
        await more.click();
        await button(p, "常見問題").click();
        await button(p, "回到計算機").click();
        assert.equal(await p.locator("#cash").inputValue(), "30");
        assert.match(await p.locator("[data-step-state=current]").innerText(), /2\/3/);
        assert.equal(await advanced.isVisible(), false);
        await button(p, "下一步").click();
        assert.equal(await advanced.isVisible(), false);
        await p.locator("#expenses").fill("12");
        await advanced.waitFor();
        assert.match(await advanced.innerText(),/進階設定（選填）.*不調整會使用預設假設。/s);
        assert.equal(await p.locator(".core-input-stepper li").count(),3);
        await advanced.click();
        assert(await p.getByText("通膨與提領", {exact:true}).isVisible());
        await advanced.click();
        const saved = await p.evaluate(() => localStorage.getItem("fire-inputs"));
        if (width===390 && engine.name()==="chromium" && process.env.FIRE_QA_SCREENSHOT_DIR) {
          await p.screenshot({path:process.env.FIRE_QA_SCREENSHOT_DIR+"/FIRE-填寫.png"});
        }
        await button(p, "查看退休試算結果").click();
        await p.getByRole("heading", { name:"退休試算結果",exact:true }).waitFor();
        assert.equal(await button(p,"分享").count(),0);
        if (width===390 && engine.name()==="chromium" && process.env.FIRE_QA_SCREENSHOT_DIR) {
          await p.screenshot({path:process.env.FIRE_QA_SCREENSHOT_DIR+"/FIRE-結果.png"});
        }
        await more.click();
        await tools.waitFor();

        assert.equal(await button(p,"分享").count(),1);
        await tools.getByRole("button",{name:"分享",exact:true}).click();
        await button(p,"複製試算連結").click();
        const copied=await p.evaluate(() => window.__qaShare);
        assert(copied && !new URL(copied).search && !new URL(copied).hash);
        assert.equal(copied, new URL(url).origin + new URL(url).pathname);
        await p.evaluate(() => {
          window.__qaClipboardDenied = true;
          window.prompt = (_message, value) => { window.__qaManualShare = value; return null; };
        });
        await button(p,"複製試算連結").click();
        assert.equal(await p.evaluate(()=>window.__qaManualShare), copied);
        await p.keyboard.press("Escape");
        assert(await button(p,"分享").evaluate(e=>e===document.activeElement));
        assert(await tools.isVisible());
        if (width===390 && engine.name()==="chromium" && process.env.FIRE_QA_SCREENSHOT_DIR) {
          await p.screenshot({path:process.env.FIRE_QA_SCREENSHOT_DIR+"/FIRE-更多.png"});
        }
        await tools.locator(".plan-transfer > summary").click();
        const download = p.waitForEvent("download");
        await button(p,"下載目前方案 JSON").click();
        assert.equal((await download).suggestedFilename(),"fire-plan-v1.json");
        await button(p,"重設試算").click();
        await p.getByRole("dialog",{name:"重設試算？"}).waitFor();
        await button(p,"取消").click();
        await p.getByRole("dialog",{name:"重設試算？"}).waitFor({state:"hidden"});
        assert(await button(p,"重設試算").evaluate(e=>e===document.activeElement));
        await p.keyboard.press("Escape");
        await tools.waitFor({state:"hidden"});
        assert.equal(await p.evaluate(()=>localStorage.getItem("fire-inputs")),saved);
        assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
        for(const tab of ["預測","風險","稅務"])await button(p,tab).click();
        await button(p,"調整規劃").click();
        await heading.waitFor();
        assert.equal(await p.evaluate(()=>localStorage.getItem("fire-inputs")),saved);
        await more.click();
        await button(p,"重設試算").click();
        await button(p,"確認重設").click();
        await button(p,"下一步").waitFor();
        assert.equal(await p.locator("#age").inputValue(),"");
        assert.equal(await p.evaluate(()=>localStorage.getItem("fire-inputs")),null);
        await p.evaluate(inputs => localStorage.setItem("fire-inputs", JSON.stringify(inputs)), {
          ...initialInputs, age:25, retAge:65, cash:40, expenses:10, lifeExp:72,
        });
        await p.goto(url.split("?")[0]);
        await advanced.waitFor(); // Already completed plan, not a new flow.
        assert.match(await advanced.innerText(),/不調整會沿用目前設定。/);
        await button(p,"查看退休試算結果").click();
        await p.getByRole("heading",{name:"退休試算結果",exact:true}).waitFor();
        assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem("fire-inputs")).lifeExp),72);
        await button(p,"調整規劃").click();
        await button(p,"編輯核心資料").click();
        await p.locator("#retirement-age").fill("75");
        assert.equal(await advanced.isVisible(), false);
        assert.equal(await p.locator("#age").inputValue(),"25");
        await button(p,"下一步").click();
        assert.equal(await advanced.isVisible(), false);
        await button(p,"下一步").click();
        await advanced.waitFor();
        assert(await button(p,"請先修正輸入設定").isDisabled());
        assert.match(await advanced.innerText(),/進階設定（需修正）/);
        await advanced.click();
        await p.getByText("進階假設",{exact:true}).click();
        await p.locator("#long-term-planning-age").fill("95");
        await button(p,"查看退休試算結果").click();
        await p.getByRole("heading", { name:"退休試算結果",exact:true }).waitFor();
        assert.deepEqual(errors,[]);
        console.log(engine.name(),width,"PASS tools, keyboard, invalid import, step restore, share, reset cancel, CTA, unchanged stored data");
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
