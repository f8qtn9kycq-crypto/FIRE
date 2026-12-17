import { validateInputsForDisplay } from "./fireEngine.js";

export function readRetirementAgeTrial(raw, inputs) {
  const value = typeof raw === "string" ? raw.trim() : raw;
  if (typeof value !== "number" && !/^(?:\d+\.?\d*|\.\d+)$/.test(value)) {
    return { error: "請輸入退休年齡。" };
  }
  const age = Number(value);
  if (!Number.isFinite(age) || age <= 0) return { error: "請輸入有效的退休年齡。" };

  const nextInputs = { ...inputs, retAge: age };
  const { boundaryErrors } = validateInputsForDisplay(nextInputs);
  if (boundaryErrors.length) return { error: boundaryErrors[0].message };
  return { age, nextInputs };
}
