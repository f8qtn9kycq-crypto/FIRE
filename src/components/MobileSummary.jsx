import { fmt } from "../utils/formatters";
import EarliestRetirementStory from "./EarliestRetirementStory";

export default function MobileSummary({ inp, res, story }) {
  if (!res) {
    return (
      <section className="phase-summary-card neutral">
        <div className="phase-summary-kicker">退休試算</div>
        <h2>先填核心數字</h2>
        <p>完成年齡、資產、年支出與退休狀態後，就能看到 FIRE 達標狀態。</p>
      </section>
    );
  }

  const achievementRate = story.achievementRate;
  const statusText = res.fireReadyAtRet ? "已接近或達到 FIRE" : "尚未達標";

  return (
    <section className={`phase-summary-card ${story?.tone || "neutral"}`}>
      <h2>{story?.status || statusText}</h2>
      <EarliestRetirementStory result={res.earliestRetirementAge} />
      <p>依目前假設試算，不代表保證或退休建議。</p>

      <div className="phase-summary-rate">
        <span>{achievementRate}%</span>
        <strong>FIRE 目標完成度<br /><small>退休時資產與目標的比率</small></strong>
      </div>

      <div className="phase-summary-list">
        <div>
          <span>退休時資產</span>
          <strong>{fmt(res.portAtRet, res.currency)}</strong>
        </div>
        <div>
          <span>FIRE 目標</span>
          <strong>{fmt(res.fireTarget, res.currency)}</strong>
        </div>
        <div>
          <span>設定退休年齡</span>
          <strong>{inp.retAge <= inp.age ? "已退休模式" : `${inp.retAge} 歲退休`}</strong>
        </div>
      </div>

      {res.lifeExpectancyRisk?.riskLevel === "warning" && (
        <div className="phase-summary-warning">
          長期規劃年齡風險較高，建議到進階設定確認。
        </div>
      )}
    </section>
  );
}
