import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE);
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
const button=(p,name)=>p.getByRole('button',{name,exact:true});
async function run(port,width,asset,contribution) {
 const p=await b.newPage({viewport:{width,height:844}});
 try {
  await p.goto(`http://127.0.0.1:${port}/FIRE/?blank=1`);
  await p.locator('#age').fill('25'); await p.locator('#retirement-age').fill('65');
  await button(p,'下一步').click(); await p.locator('#'+asset).fill('25'); await button(p,'下一步').click();
  if(port===4791) {
   const expense=p.getByLabel('退休年生活費（萬元）');
   const annual=p.getByLabel('退休前年投入（萬元）');
   await expense.waitFor(); await annual.waitFor();
   assert.match(await expense.getAttribute('aria-describedby'),/expenses-hint/);
   assert.equal(await annual.getAttribute('aria-describedby'),'annual-contribution-hint');
   await button(p,'查看退休試算結果').click();
   await p.waitForFunction(()=>document.activeElement.id==='expenses');
   assert.match(await expense.getAttribute('aria-describedby'),/expenses-error expenses-hint/);
   await button(p,'上一步').click(); assert.equal(await p.locator('#'+asset).inputValue(),'25'); await button(p,'下一步').click();
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  await p.locator('#expenses').fill('36');
  if(contribution!==null) await p.locator('#annual-contribution').fill(contribution);
  await button(p,'查看退休試算結果').click();
  return await p.locator('.planner-results').innerText();
 } finally {await p.close();}
}
try {
 for(const w of [320,390,1024]) for(const [asset,v] of [['cash',null],['investments','0'],['cash','6']]) {
  const [a,c]=await Promise.all([run(4790,w,asset,v),run(4791,w,asset,v)]);
  assert.equal(c,a); console.log(w,asset,v,'PASS');
 }
} finally {await b.close();}
