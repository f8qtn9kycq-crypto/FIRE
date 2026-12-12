import assert from "node:assert/strict";
import test from "node:test";
import { calculateResults, initialInputs, normalizeInputs } from "../src/utils/fireEngine.js";
import {
  PLAN_FILE_MAX_BYTES,
  PLAN_FILE_SCHEMA_VERSION,
  parsePlanFile,
  serializePlanFile,
} from "../src/utils/planFile.js";

const syntheticPlan = {
  ...initialInputs,
  age: 42,
  lifeExp: 95,
  cash: 123.45,
  investments: 456.78,
  income: 120,
  expenses: 60,
  annualContrib: 30,
  retAge: 65,
  retPre: 6.5,
  retPost: 4.5,
  swr: 3.25,
  inf: 2.75,
  incTax: 20,
  cgTax: 10,
};

function envelope(inputs = syntheticPlan, schemaVersion = PLAN_FILE_SCHEMA_VERSION) {
  return JSON.stringify({ schemaVersion, inputs });
}

function rejects(text, code) {
  assert.throws(() => parsePlanFile(text), (error) => error.code === code);
}

test("TWD 與 USD 合成方案完整往返，所有欄位及確定性計算結果保持一致", () => {
  for (const currencyCode of ["TWD", "USD"]) {
    const inputs = { ...syntheticPlan, currencyCode };
    const text = serializePlanFile(inputs);
    const restored = parsePlanFile(text);
    assert.deepEqual(restored, inputs);
    assert.ok(calculateResults(inputs));
    assert.deepEqual(calculateResults(restored), calculateResults(inputs));
    assert.deepEqual(JSON.parse(text), { schemaVersion: 1, inputs });
    assert.deepEqual(Object.keys(restored), Object.keys(initialInputs));
    assert.ok(new TextEncoder().encode(text).byteLength < PLAN_FILE_MAX_BYTES);
  }
});

test("空白方案可完整往返，仍不產生計算結果", () => {
  const restored = parsePlanFile(serializePlanFile(initialInputs));
  assert.deepEqual(restored, initialInputs);
  assert.equal(calculateResults(restored), null);
});

test("匯出只投影既有欄位，不帶入姓名、時間、來源或原型相關額外資料", () => {
  const inputs = {
    ...syntheticPlan,
    name: "合成姓名",
    timestamp: "合成時間",
    sourceUrl: "https://example.test/?cash=999",
    ["__proto__"]: { private: "合成資料" },
    constructor: { private: "合成資料" },
    prototype: { private: "合成資料" },
  };
  const text = serializePlanFile(inputs);
  assert.deepEqual(JSON.parse(text), { schemaVersion: 1, inputs: syntheticPlan });
  assert.equal(text.includes("合成"), false);
  assert.equal(text.includes("example.test"), false);
  assert.deepEqual(parsePlanFile(text), syntheticPlan);
});

test("匯出沿用既有正規化，匯入嚴格型別後也採用同一套年齡修正", () => {
  const raw = { ...syntheticPlan, age: 50, retAge: 40, lifeExp: 30 };
  const expected = normalizeInputs(raw);
  assert.equal(expected.retAge, 50);
  assert.equal(expected.lifeExp, initialInputs.lifeExp);
  assert.deepEqual(parsePlanFile(envelope(raw)), expected);
  assert.deepEqual(parsePlanFile(serializePlanFile(raw)), expected);
  assert.deepEqual(
    parsePlanFile(serializePlanFile({ ...syntheticPlan, cash: "123.45" })),
    syntheticPlan,
  );
  assert.deepEqual(parsePlanFile(serializePlanFile({})), initialInputs);
});

test("有限負數、零及極大值由既有引擎規則處理，檔案層不新增財務範圍", () => {
  for (const cash of [-10, 0, 1e300]) {
    const inputs = { ...syntheticPlan, cash, cgTax: 100 };
    assert.deepEqual(parsePlanFile(envelope(inputs)), normalizeInputs(inputs));
    assert.deepEqual(parsePlanFile(serializePlanFile(inputs)), normalizeInputs(inputs));
    assert.equal(calculateResults(inputs), null);
  }
});

test("拒絕損壞 JSON、空內容與非文字", () => {
  for (const text of ["", " ", "{", "null trailing", "NaN", "Infinity", undefined, null, 1, {}]) {
    rejects(text, "json");
  }
});

test("版本必須為數字 1", () => {
  for (const version of [0, 2, -1, 1.5, "1", null, true, {}, []]) {
    rejects(envelope(syntheticPlan, version), "version");
  }
});

test("根物件及 inputs 必須恰有所有已知欄位", () => {
  for (const value of [null, [], "文字", 1, true, {}]) {
    rejects(JSON.stringify(value), "fields");
    rejects(envelope(value), "fields");
  }
  rejects(JSON.stringify({ inputs: syntheticPlan }), "fields");
  rejects(JSON.stringify({ schemaVersion: 1 }), "fields");
  rejects(JSON.stringify({ schemaVersion: 1, inputs: syntheticPlan, name: "合成姓名" }), "fields");
  for (const field of Object.keys(initialInputs)) {
    const inputs = { ...syntheticPlan };
    delete inputs[field];
    rejects(envelope(inputs), "fields");
    rejects(envelope({ ...inputs, unknown: 1 }), "fields");
  }
  rejects(envelope({ ...syntheticPlan, extra: 1 }), "fields");
});

test("拒絕所有數值欄位的字串、空值及複合型別", () => {
  for (const field of Object.keys(initialInputs).filter((name) => name !== "currencyCode")) {
    for (const value of ["12", "", null, true, [], {}, Number.NaN, Infinity, -Infinity]) {
      rejects(envelope({ ...syntheticPlan, [field]: value }), "fields");
    }
    const overflowingNumber = envelope({ ...syntheticPlan, [field]: "overflow" })
      .replace('"overflow"', "1e309");
    rejects(overflowingNumber, "fields");
  }
});

test("幣別僅接受自身已知鍵，拒絕繼承屬性與不合法型別", () => {
  for (const currencyCode of ["EUR", "twd", " TWD", "", "constructor", "toString", "__proto__", null, 1, [], {}]) {
    rejects(envelope({ ...syntheticPlan, currencyCode }), "fields");
  }
});

test("根層與 inputs 的危險原型欄位一律拒絕且不污染原型", () => {
  for (const key of ["__proto__", "prototype", "constructor"]) {
    rejects(`{"${key}":{"polluted":true},"schemaVersion":1,"inputs":${JSON.stringify(syntheticPlan)}}`, "fields");
    const inputs = JSON.stringify(syntheticPlan).replace("{", `{"${key}":{"polluted":true},`);
    rejects(`{"schemaVersion":1,"inputs":${inputs}}`, "fields");
  }
  assert.equal(Object.prototype.polluted, undefined);
});

test("64 KiB 上限依 UTF-8 bytes 計算，超限於解析前拒絕", () => {
  assert.equal(PLAN_FILE_MAX_BYTES, 64 * 1024);
  const text = envelope();
  const exactLimit = text.padEnd(PLAN_FILE_MAX_BYTES, " ");
  assert.equal(new TextEncoder().encode(exactLimit).byteLength, PLAN_FILE_MAX_BYTES);
  assert.deepEqual(parsePlanFile(exactLimit), syntheticPlan);
  rejects(`${exactLimit} `, "size");
  const multiByte = `{"unknown":"${"漢".repeat(22_000)}"}`;
  assert.ok(multiByte.length < PLAN_FILE_MAX_BYTES);
  assert.ok(new TextEncoder().encode(multiByte).byteLength > PLAN_FILE_MAX_BYTES);
  rejects(multiByte, "size");
  rejects("{".repeat(PLAN_FILE_MAX_BYTES + 1), "size");
});
