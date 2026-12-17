import { test } from "node:test";
import assert from "node:assert/strict";
import { initialInputs } from "../src/utils/fireEngine.js";
import { readRetirementAgeTrial } from "../src/utils/retirementAgeTrial.js";

const base = Object.freeze({ ...initialInputs, age: 25, retAge: 65, lifeExp: 95, cash: 80, expenses: 15 });
test("exact age creates a copy with different retirement age only", () => {
  const { age, nextInputs } = readRetirementAgeTrial("65.25", base);
  assert.equal(age, 65.25);
  assert.deepEqual(nextInputs, { ...base, retAge: 65.25 });
  assert.equal(base.retAge, 65);
});
test("blank and invalid bounds fail closed without rounding or clamping", () => {
  for (const value of ["", " ", "0", "24", "95", "120", "Infinity", "65e0", "65後"]) {
    assert.ok(readRetirementAgeTrial(value, base).error, value);
  }
  for (const value of ["25", "94.99"]) {
    assert.equal(readRetirementAgeTrial(value, base).age, Number(value));
  }
  assert.match(readRetirementAgeTrial("75", { ...base, lifeExp: 70 }).error, /長期規劃年齡/);
});
