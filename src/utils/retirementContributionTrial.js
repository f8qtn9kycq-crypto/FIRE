import { getPlanStory } from "./decisionStory.js";
import { validateMoneyInput } from "./formatters.js";
import { calculateRetirementReadiness } from "./retirementReadiness.js";

export function readContributionTrial(raw, inputs, baselinePortfolio) {
  const text = String(raw).trim();
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text) && typeof raw !== "number") {
    return { error: "請輸入有效金額，最低為 0。" };
  }
  const amount = Number(text);
  const validation = validateMoneyInput(amount);
  if (!validation.isValid) return { error: validation.reason };
  if (!(inputs.retAge > inputs.age) || !Number.isFinite(baselinePortfolio)) {
    return { error: "目前沒有退休前投入期間。" };
  }

  const nextInputs = { ...inputs, annualContrib: amount };
  const candidate = calculateRetirementReadiness(nextInputs);
  if (!candidate || !Number.isFinite(candidate.portAtRet)) return { error: "無法試算這個金額。" };
  const deltaWan = (candidate.portAtRet - baselinePortfolio) * candidate.currency.rate / 10_000;
  if (!Number.isFinite(deltaWan)) return { error: "無法試算這個金額。" };
  const { achievementRate } = getPlanStory({
    assessmentPortfolio: candidate.portAtRet,
    fireTarget: candidate.fireTarget,
  });
  return { amount, nextInputs, deltaWan, achievementRate };
}

export function formatContributionDifference(deltaWan, unit) {
  if (deltaWan === 0) return `退休時預估資產與原方案相同（0 ${unit}）`;
  const magnitude = Math.abs(deltaWan);
  const direction = deltaWan > 0 ? "多" : "少";
  if (magnitude < 0.01) return `退休時預估資產比原方案${direction}不到 0.01 ${unit}`;
  const display = magnitude.toLocaleString("zh-TW", { maximumFractionDigits: 2 });
  return `退休時預估資產比原方案${direction} ${display} ${unit}`;
}
