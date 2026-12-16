import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const button = (p, name) => p.getByRole("button", { name, exact: true });
async function check(port, width, amount, candidate) {
  const page = await browser.newPage({viewport:{width,height:width===320?640:844}});
  try {
    await page.goto(`http://127.0.0.1:${port}/FIRE/?blank=1`);
    for (const [id,val] of [["age","25"],["retirement-age","65"],["cash",amount],["expenses","36"]]) {
      await page.locator("#"+id).fill(val);
      if (id === "retirement-age" || id === "cash") await button(page,"下一步").click();
    }
    await button(page,"查看退休試算結果").click();
    await page.waitForFunction(()=>document.activeElement?.id==="planner-results-title");
    const tabs = await page.locator(".result-tab-bar").boundingBox();
    const data = await Promise.all([".phase-summary-card h2",".phase-summary-card h3",".phase-summary-rate span",".phase-summary-list strong"].map(sel => page.locator(sel).allTextContents()));
    if(candidate) {
      assert.equal(await button(page,"調整規劃").count(),1);
      assert.ok((await button(page,"調整規劃").boundingBox()).height>=44);
      await page.getByText("FIRE 目標完成度",{exact:false}).waitFor();
      await page.getByText("依目前假設試算，不代表保證或退休建議。",{exact:true}).waitFor();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(width===390) assert.ok(tabs.y+tabs.height<780,`tab bottom=${tabs.y+tabs.height}`);
      const about=page.locator(".earliest-retirement-story summary");
      await about.focus();
      await page.keyboard.press("Enter");
      assert.equal(await about.locator("..").getAttribute("open"),"");
      await page.keyboard.press("Enter");
      assert.equal(await about.locator("..").getAttribute("open"),null);
    }
    const projection = await page.locator(".result-detail-panel").innerText();
    for (const name of ["風險","稅務","預測"]) {
      await button(page,name).click();
      assert.equal(await button(page,name).getAttribute("aria-pressed"),"true");
    }
    await button(page,"調整規劃").first().focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(()=>document.activeElement?.id==="planner-inputs-title");
    await button(page,"編輯核心資料").click();
    assert.equal(await page.locator("#age").inputValue(),"25");
    return {data,projection,y:Math.round(tabs.y)};
  } finally { await page.close(); }
}
try {
  for (const width of [320,375,390,1024]) for(const amount of ["10","3000"]) {
    const [a,b]=await Promise.all([check(4790,width,amount,false),check(4791,width,amount,true)]);
    assert.deepEqual(b.data,a.data);
    assert.equal(b.projection,a.projection);
    assert.ok(b.y<a.y);
    console.log(`${width}px · ${b.data[0]} · tabs ${a.y}→${b.y} PASS`);
  }
} finally {await browser.close();}
