import MobileSummary from "./MobileSummary";
import RetirementContributionTrial from "./RetirementContributionTrial";

export default function PlannerResults({
  inp,
  res,
  story,
  tabs,
  activeTab,
  onTabChange,
  panels,
  onAdjustPlan,
  onApplyRetirementContribution,
  headingRef,
}) {
  return (
    <section className="planner-results" aria-labelledby="planner-results-title">
      <header className="planner-results-header">
        <h1 id="planner-results-title" ref={headingRef} tabIndex="-1">退休試算結果</h1>
        <div className="result-adjust">
          <button type="button" className="secondary-cta" onClick={onAdjustPlan}>調整規劃</button>
        </div>
      </header>

      <MobileSummary inp={inp} res={res} story={story} />
      {res && inp.retAge > inp.age && (
        <RetirementContributionTrial
          inputs={inp}
          baselinePortfolio={res.portAtRet}
          baselineAchievementRate={story.achievementRate}
          currency={res.currency}
          onApply={onApplyRetirementContribution}
        />
      )}

      <div className="tab-bar result-tab-bar" aria-label="退休試算詳細結果">
        {tabs.map(({ label, index }) => (
          <button
            key={label}
            type="button"
            className={`tab-button ${activeTab === index ? "is-active" : ""}`}
            aria-pressed={activeTab === index}
            onClick={() => onTabChange(index)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="result-detail-panel">{panels[activeTab]}</div>
    </section>
  );
}
