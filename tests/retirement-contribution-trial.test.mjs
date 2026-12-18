import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateResults, initialInputs } from "../src/utils/fireEngine.js";
import { getPlanStory } from "../src/utils/decisionStory.js";
import { formatContributionDifference, readContributionTrial } from "../src/utils/retirementContributionTrial.js";

const base = { ...initialInputs, age:25, retAge:65, cash:80, expenses:15, annualContrib:6 };

for (const currencyCode of ["TWD", "USD"]) {
  test(`contribution preview matches the retirement portfolio engine and preserves all other inputs (${currencyCode})`, () => {
    const plan = { ...base, currencyCode };
    const baseline = calculateResults(plan);
    for (const value of [0, 6, 6.25, 7, 9999999]) {
      const check = readContributionTrial(String(value), plan, baseline.portAtRet);
      assert.equal(check.error, undefined);
      assert.equal(check.amount, value);
      const scenario = { ...plan, annualContrib: value };
      assert.deepEqual(check.nextInputs, scenario);
      const candidate = calculateResults(scenario);
      const expected = (candidate.portAtRet - baseline.portAtRet) * baseline.currency.rate / 10_000;
      assert.equal(check.deltaWan, expected);
      assert.equal(check.achievementRate, getPlanStory(candidate).achievementRate);
    }
    assert.equal(plan.annualContrib, 6);
  });
}

test("invalid or unavailable contribution trials cannot be applied silently", () => {
  const baseline = calculateResults(base).portAtRet;
  for (const value of ["", " ", "1e9", "-1", "2text", "1e999", "10000000", NaN, Infinity]) {
    assert.ok(readContributionTrial(value, base, baseline).error, String(value));
  }
  assert.ok(readContributionTrial("7", { ...base, retAge: base.age }, baseline).error);
  assert.ok(readContributionTrial("7", base, Infinity).error);
  assert.equal(readContributionTrial(".25", base, baseline).amount, 0.25);
});

test("the comparison preserves direction, currency, and nonzero differences below display precision", () => {
  assert.match(formatContributionDifference(0, "萬元"), /相同（0 萬元）/);
  assert.match(formatContributionDifference(0.001, "萬元"), /多不到 0.01 萬元/);
  assert.match(formatContributionDifference(-15.25, "萬美元"), /少 15.25 萬美元/);
  assert.match(formatContributionDifference(30, "萬元"), /多 30 萬元/);
});

test("FIRE comparison can reach zero, stay equal after rounding, or exceed 100 percent", () => {
  const plan = { ...base, cash: 1 };
  const baseline = calculateResults(plan);
  const baselineRate = getPlanStory(baseline).achievementRate;
  const check = value => readContributionTrial(value, plan, baseline.portAtRet);
  assert.equal(check(0).achievementRate, 0);
  assert.ok(check(5).achievementRate < 100);
  assert.ok(check(7).achievementRate > 100);
  assert.equal(check(6.0001).achievementRate, baselineRate);
  assert.notEqual(check(6.0001).deltaWan, 0);
  assert.equal(check("abc").achievementRate, undefined);
});
