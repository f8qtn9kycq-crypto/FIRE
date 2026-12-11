import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { initialInputs, normalizeInputs, parseInputsFromSearch } from "../src/utils/fireEngine.js";
import { getBlankShareUrl, getPrivatePlanPath } from "../src/utils/planUrl.js";
import {
  clearStoredValue,
  persistStoredValue,
  resolveInitialStorageState,
  shouldKeepPersistencePausedAfterChange,
  shouldSkipInitialPersistence,
} from "../src/utils/storagePersistence.js";

class MemoryStorage {
  constructor(entries = {}, { failWrites = false } = {}) {
    this.values = new Map(Object.entries(entries));
    this.failWrites = failWrites;
  }

  removeItem(key) {
    this.values.delete(key);
  }

  getItem(key) {
    return this.values.get(key) ?? null;
  }

  setItem(key, value) {
    if (this.failWrites) throw new Error("storage unavailable");
    this.values.set(key, String(value));
  }
}

const initialPlan = { age: 0, assets: 0, retAge: 65 };
const normalizePlan = (value) => ({ ...initialPlan, ...value });

function resolveState(storage, overrideValue, options = {}) {
  return resolveInitialStorageState({
    storage,
    key: "fire-inputs",
    initialValue: initialPlan,
    overrideValue,
    normalize: normalizePlan,
    persistOverride: false,
    ...options,
  });
}

test("a divergent shared plan stays isolated until the user explicitly saves it", () => {
  const savedPlanRaw = '{\n  "age": 45,\n  "assets": 1000,\n  "retAge": 65\n}';
  const storage = new MemoryStorage({ "fire-inputs": savedPlanRaw });
  const sharedPlan = { age: 50, assets: 2200, retAge: 67 };

  const initialState = resolveState(storage, sharedPlan, {
    requireExplicitOverridePersistence: true,
  });

  assert.deepEqual(initialState.value, sharedPlan);
  assert.equal(initialState.skipPersistence, true);
  assert.equal(initialState.isOverridePending, true);
  assert.equal(persistStoredValue(storage, "fire-inputs", initialState.value, true), false);
  assert.equal(storage.getItem("fire-inputs"), savedPlanRaw);

  const editedSharedPlan = { ...sharedPlan, assets: 2400 };
  const pausedAfterEdit = shouldKeepPersistencePausedAfterChange(
    initialState.skipPersistence,
    initialState.isOverridePending,
  );
  assert.equal(pausedAfterEdit, true);
  assert.equal(persistStoredValue(storage, "fire-inputs", editedSharedPlan, pausedAfterEdit), false);
  assert.equal(storage.getItem("fire-inputs"), savedPlanRaw);

  const reloadedSharedState = resolveState(storage, editedSharedPlan, {
    requireExplicitOverridePersistence: true,
  });
  assert.deepEqual(reloadedSharedState.value, editedSharedPlan);
  assert.equal(reloadedSharedState.isOverridePending, true);
  assert.equal(storage.getItem("fire-inputs"), savedPlanRaw);

  const baseUrlState = resolveState(storage, null);
  assert.deepEqual(baseUrlState.value, { age: 45, assets: 1000, retAge: 65 });

  assert.equal(persistStoredValue(storage, "fire-inputs", editedSharedPlan), true);
  assert.equal(storage.getItem("fire-inputs"), JSON.stringify(editedSharedPlan));

  const nextEdit = { ...editedSharedPlan, assets: 2600 };
  assert.equal(persistStoredValue(storage, "fire-inputs", nextEdit), true);
  assert.equal(storage.getItem("fire-inputs"), JSON.stringify(nextEdit));
});

test("a shared URL matching the saved plan preserves raw storage and resumes on edit", () => {
  const savedPlanRaw = '{ "age": 45, "assets": 1000, "retAge": 65 }';
  const savedPlan = { age: 45, assets: 1000, retAge: 65 };
  const storage = new MemoryStorage({ "fire-inputs": savedPlanRaw });

  const state = resolveState(storage, savedPlan, {
    requireExplicitOverridePersistence: true,
  });

  assert.equal(state.skipPersistence, true);
  assert.equal(state.overrideMatchesStoredValue, true);
  assert.equal(state.isOverridePending, false);
  assert.equal(storage.getItem("fire-inputs"), savedPlanRaw);

  const pausedAfterEdit = shouldKeepPersistencePausedAfterChange(
    state.skipPersistence,
    state.isOverridePending,
  );
  assert.equal(pausedAfterEdit, false);
  assert.equal(
    persistStoredValue(storage, "fire-inputs", { ...savedPlan, assets: 1100 }, pausedAfterEdit),
    true,
  );
});

test("blank URL skips its initial write and resumes persistence on the first edit", () => {
  const savedPlanRaw = '{"age":45,"assets":1000,"retAge":65}';
  const storage = new MemoryStorage({ "fire-inputs": savedPlanRaw });
  const blankState = resolveState(storage, initialPlan);

  assert.equal(blankState.skipPersistence, true);
  assert.equal(blankState.isOverridePending, false);
  assert.equal(storage.getItem("fire-inputs"), savedPlanRaw);

  const pausedAfterEdit = shouldKeepPersistencePausedAfterChange(
    blankState.skipPersistence,
    blankState.isOverridePending,
  );
  assert.equal(pausedAfterEdit, false);
  assert.equal(
    persistStoredValue(storage, "fire-inputs", { ...initialPlan, age: 40 }, pausedAfterEdit),
    true,
  );
  assert.equal(storage.getItem("fire-inputs"), '{"age":40,"assets":0,"retAge":65}');
});

test("a shared plan without prior storage remains isolated until explicit save", () => {
  const storage = new MemoryStorage();
  const sharedPlan = { age: 52, assets: 1800, retAge: 66 };
  const state = resolveState(storage, sharedPlan, {
    requireExplicitOverridePersistence: true,
  });

  assert.equal(state.hasStoredValue, false);
  assert.equal(state.isOverridePending, true);
  assert.equal(persistStoredValue(storage, "fire-inputs", sharedPlan, state.skipPersistence), false);
  assert.equal(storage.getItem("fire-inputs"), null);

  assert.equal(persistStoredValue(storage, "fire-inputs", sharedPlan), true);
  assert.equal(storage.getItem("fire-inputs"), JSON.stringify(sharedPlan));
});

test("malformed saved data falls back safely without being overwritten by a shared plan", () => {
  const malformedPlan = "{not-json";
  const storage = new MemoryStorage({ "fire-inputs": malformedPlan });
  const sharedPlan = { age: 50, assets: 2200, retAge: 67 };

  const baseUrlState = resolveState(storage, null);
  assert.deepEqual(baseUrlState.value, initialPlan);

  const sharedState = resolveState(storage, sharedPlan, {
    requireExplicitOverridePersistence: true,
  });
  assert.equal(sharedState.hasStoredValue, true);
  assert.equal(sharedState.isOverridePending, true);
  assert.equal(persistStoredValue(storage, "fire-inputs", sharedPlan, true), false);
  assert.equal(storage.getItem("fire-inputs"), malformedPlan);
});

test("failed explicit writes leave the previous plan unchanged", () => {
  const savedPlanRaw = '{"age":45,"assets":1000,"retAge":65}';
  const storage = new MemoryStorage(
    { "fire-inputs": savedPlanRaw },
    { failWrites: true },
  );

  assert.throws(
    () => persistStoredValue(storage, "fire-inputs", { age: 50, assets: 2200, retAge: 67 }),
    /storage unavailable/,
  );
  assert.equal(storage.getItem("fire-inputs"), savedPlanRaw);
});

test("initial persistence and reset policies keep their existing boundaries", () => {
  assert.equal(shouldSkipInitialPersistence(true, false), true);
  assert.equal(shouldSkipInitialPersistence(true, true), false);
  assert.equal(shouldSkipInitialPersistence(false, false), false);

  const storage = new MemoryStorage({ "fire-inputs": '{"age":40}' });
  clearStoredValue(storage, "fire-inputs");
  assert.equal(storage.getItem("fire-inputs"), null);
});

test("分享連結只包含空白標記，忽略既有 query、hash 與目前輸入", () => {
  for (const pathname of ["/", "/FIRE/"]) {
    const location = new URL(`https://example.com${pathname}?age=48&cash=1200&investments=3000&income=120&expenses=80#private`);
    const sharedUrl = new URL(getBlankShareUrl(location));
    assert.equal(sharedUrl.href, `https://example.com${pathname}?blank=1`);
    assert.deepEqual([...sharedUrl.searchParams], [["blank", "1"]]);
    assert.equal(sharedUrl.hash, "");
  }
});

test("舊 query 仍可載入，但網址更新只保留路徑或空白標記", () => {
  const location = new URL("https://example.com/FIRE/?age=48&cash=1200&investments=3000&income=120&expenses=80");
  const plan = parseInputsFromSearch(location.search);
  assert.equal(plan.age, 48);
  assert.equal(plan.cash, 1200);
  assert.equal(plan.investments, 3000);
  assert.equal(plan.income, 120);
  assert.equal(plan.expenses, 80);
  assert.equal(getPrivatePlanPath(location.pathname), "/FIRE/");
  assert.equal(getPrivatePlanPath(location.pathname, true), "/FIRE/?blank=1");

  const appSource = readFileSync(new URL("../src/App.jsx", import.meta.url), "utf8");
  assert.match(appSource, /parseInputsFromSearch\(window\.location\.search\)/);
  assert.match(appSource, /const nextUrl = getPrivatePlanPath\(window\.location\.pathname, isResetState\)/);
  assert.match(appSource, /window\.history\.replaceState\(\{\}, "", nextUrl\)/);
  assert.doesNotMatch(appSource, /serializeInputsToSearch|searchParams\.set|params\.set/);
});

test("分享面板沒有目前輸入選項，剪貼簿與備援複製都只使用空白連結", () => {
  const source = readFileSync(new URL("../src/components/PlanActions.jsx", import.meta.url), "utf8");
  assert.doesNotMatch(source, /分享目前輸入|目前輸入連結|window\.location\.href|copyShareUrl\("current"\)/);
  assert.match(source, /getBlankShareUrl\(window\.location\)/);
  assert.match(source, /navigator\.clipboard\.writeText\(url\)/);
  assert.match(source, /window\.prompt\("請複製這個試算連結", url\)/);
  assert.match(source, /onClick=\{copyShareUrl\}/);
});

test("blank=1 優先顯示空白輸入，不帶入或覆寫接收者既有儲存", () => {
  const savedPlanRaw = JSON.stringify({ ...initialInputs, age: 48, cash: 1200, investments: 3000, income: 120, expenses: 80 });
  const storage = new MemoryStorage({ "fire-inputs": savedPlanRaw });
  const overrideValue = parseInputsFromSearch("?blank=1&age=60&cash=9000");
  const state = resolveInitialStorageState({
    storage,
    key: "fire-inputs",
    initialValue: initialInputs,
    overrideValue,
    normalize: normalizeInputs,
    persistOverride: false,
    requireExplicitOverridePersistence: false,
  });
  assert.deepEqual(state.value, normalizeInputs(initialInputs));
  assert.equal(state.skipPersistence, true);
  assert.equal(state.isOverridePending, false);
  assert.equal(persistStoredValue(storage, "fire-inputs", state.value, state.skipPersistence), false);
  assert.equal(storage.getItem("fire-inputs"), savedPlanRaw);
});
