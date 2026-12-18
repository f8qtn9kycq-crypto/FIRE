import { useRef, useState } from "react";
import { formatContributionDifference, readContributionTrial } from "../utils/retirementContributionTrial";

export default function RetirementContributionTrial({ inputs, baselinePortfolio, baselineAchievementRate, currency, onApply }) {
  const triggerRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(null);
  const [notice, setNotice] = useState("");
  const raw = draft ?? inputs.annualContrib;
  const unit = currency.code === "USD" ? "萬美元" : "萬元";
  const { amount, error, deltaWan, achievementRate } = open ? readContributionTrial(raw, inputs, baselinePortfolio) : {};
  const changed = open && !error && amount !== inputs.annualContrib;
  const showRateChange = changed && Number.isFinite(baselineAchievementRate) && Number.isFinite(achievementRate);

  const step = (delta) => {
    if (!open || error) return null;
    // A fixed whole-unit step keeps any existing fractional part.
    const digits = String(raw).trim().split(".")[1]?.length ?? 0;
    const value = (amount + delta).toFixed(Math.min(digits, 100));
    return readContributionTrial(value, inputs, baselinePortfolio).error ? null : value;
  };
  const previous = step(-1);
  const next = step(1);
  const close = (message = "") => {
    setOpen(false);
    setDraft(null);
    setNotice(message);
    triggerRef.current?.focus({ preventScroll: true });
  };
  const apply = () => {
    if (!changed) return;
    onApply(amount);
    close("已套用退休前每年投入。");
  };

  return (
    <section className="retirement-contribution-trial">
      <details open={open} onToggle={(event) => {
        const isOpen = event.currentTarget.open;
        setOpen(isOpen);
        if (isOpen) setNotice("");
        else setDraft(null);
      }} onKeyDown={event => {
        if (!open || event.key !== "Escape") return;
        event.preventDefault();
        close();
      }}>
        <summary ref={triggerRef}>試調退休前每年投入</summary>
        {open && (
          <div className="retirement-contribution-trial-body">
            <label htmlFor="trial-annual-contribution" className="core-input-visually-hidden">退休前每年投入（{unit}）</label>
            <div className="retirement-contribution-controls">
              <button type="button" aria-label={`減少 1 ${unit}`} disabled={previous === null} onClick={() => setDraft(previous)}>−1</button>
              <div className="retirement-contribution-value">
                <input
                  id="trial-annual-contribution" type="text" inputMode="decimal" autoComplete="off"
                  value={raw} onChange={event => setDraft(event.target.value)}
                  aria-invalid={Boolean(error)} aria-describedby={error ? "trial-contribution-error" : undefined}
                />
                <span aria-hidden="true">{unit}</span>
              </div>
              <button type="button" aria-label={`增加 1 ${unit}`} disabled={next === null} onClick={() => setDraft(next)}>＋1</button>
            </div>
            {error ? <p id="trial-contribution-error" className="input-group-error" role="alert">{error}</p> : (
              <div className="retirement-contribution-result" role="status">
                {changed && <p className="retirement-contribution-difference">{formatContributionDifference(deltaWan, unit)}</p>}
                {showRateChange && (
                  <p className="retirement-contribution-achievement">
                    FIRE 達成率：原方案 {baselineAchievementRate}% → 試算 {achievementRate}%
                  </p>
                )}
              </div>
            )}
            <div className="retirement-contribution-actions">
              <small className="retirement-contribution-pending">{changed ? "未套用" : ""}</small>
              <button type="button" className="secondary-cta" onClick={() => close()}>取消</button>
              <button type="button" className="primary-cta" aria-label="套用到目前方案" disabled={!changed} onClick={apply}>套用</button>
            </div>
          </div>
        )}
      </details>
      <p className="retirement-contribution-notice" role="status">{notice}</p>
    </section>
  );
}
