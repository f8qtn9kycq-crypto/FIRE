import assert from "node:assert/strict";
import test from "node:test";
import { parseInputsFromSearch } from "../src/utils/fireEngine.js";
import { buildPlanUrl, cleanPlanUrl } from "../src/utils/planUrl.js";

test("分享入口只保留目前來源與子路徑，不複製方案 query 或 hash", () => {
  const location = new URL("https://planner.example.test:8443/FIRE/?cash=1234&age=42#income=99");
  assert.equal(buildPlanUrl(location), "https://planner.example.test:8443/FIRE/");
  assert.equal(buildPlanUrl(location, true), "https://planner.example.test:8443/FIRE/?blank=1");
  assert.equal(cleanPlanUrl(location), "/FIRE/");
  assert.equal(location.search, "?cash=1234&age=42");
  assert.equal(location.hash, "#income=99");
});

test("未知、惡意或非法 query 與 hash 都不會回填或改變分享來源", () => {
  const payloads = [
    "?redirect=https://outside.example.test&cash=888#https://outside.example.test",
    "?age=NaN&cash=Infinity&income=-Infinity#cash=777",
    "?%E0%A4%A&investments=%ZZ#%00%0D%0A",
    "?next=//outside.example.test&blank=0#blank=1",
    "?__proto__=cash&constructor=123#javascript:alert(1)",
    "?data=%7B%22cash%22%3A999%7D#plan=encoded-financial-values",
  ];
  for (const payload of payloads) {
    const location = new URL(`https://planner.example.test/FIRE/${payload}`);
    assert.equal(cleanPlanUrl(location), "/FIRE/");
    assert.equal(buildPlanUrl(location), "https://planner.example.test/FIRE/");
  }
});

test("清理只保留有效 blank=1，判定與既有解析器一致", () => {
  const cases = [
    ["?blank=1&cash=123#age=42", "/?blank=1"],
    ["?blank=%31&unknown=123#secret", "/?blank=1"],
    ["?blank=1&blank=0", "/?blank=1"],
    ["?blank=0&blank=1", "/"],
    ["?blank=true", "/"],
    ["?blank=01", "/"],
    ["?blank=1%20", "/"],
    ["#blank=1", "/"],
  ];
  for (const [suffix, expected] of cases) {
    const location = new URL(`https://planner.example.test/${suffix}`);
    assert.equal(cleanPlanUrl(location), expected);
    assert.equal(buildPlanUrl(location), "https://planner.example.test/");
  }
});

test("雙斜線與編碼子路徑維持同來源且清理後可重複執行", () => {
  for (const pathname of ["/", "/FIRE", "/FIRE/", "/%E8%A8%88%E7%95%AB/", "//outside.example.test/FIRE/"]) {
    const location = new URL(`https://planner.example.test${pathname}?cash=123#income=45`);
    const shared = new URL(buildPlanUrl(location));
    const cleaned = new URL(cleanPlanUrl(location), location.origin);
    assert.equal(shared.origin, location.origin);
    assert.equal(cleaned.origin, location.origin);
    assert.equal(shared.pathname, location.pathname);
    assert.equal(cleaned.pathname, location.pathname);
    assert.equal(cleaned.search, "");
    assert.equal(cleaned.hash, "");
    assert.equal(cleanPlanUrl(cleaned), cleanPlanUrl(location));
  }
});

test("合成舊網址仍由原解析器載入記憶體，清理後網址不含財務欄位", () => {
  const location = new URL("https://planner.example.test/FIRE/?age=42&lifeExp=90&cash=123&investments=456&income=120&expenses=60&annualContrib=30&retAge=65&retPre=7&retPost=5&swr=3.5&inf=2.5&incTax=40&cgTax=0&currencyCode=TWD#cash=999");
  const inputs = parseInputsFromSearch(location.search);
  assert.equal(inputs.age, 42);
  assert.equal(inputs.cash, 123);
  assert.equal(inputs.investments, 456);
  assert.equal(inputs.income, 120);
  assert.equal(inputs.currencyCode, "TWD");
  const cleaned = new URL(cleanPlanUrl(location), location.origin);
  assert.equal(cleaned.href, "https://planner.example.test/FIRE/");
  assert.equal(parseInputsFromSearch(cleaned.search), null);
  assert.equal(inputs.cash, 123);
  assert.equal(buildPlanUrl(location), cleaned.href);
});
