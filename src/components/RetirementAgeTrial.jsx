import { useDeferredValue, useMemo, useRef, useState } from "react";
import { getPlanStory } from "../utils/decisionStory";
import { calculateResults } from "../utils/fireEngine";
import { readRetirementAgeTrial } from "../utils/retirementAgeTrial";

export default function RetirementAgeTrial({ inputs, baselineRate, onApply }) {
  const triggerRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(null);
  const [notice, setNotice] = useState("");
  const raw = draft ?? String(inputs.retAge);
  const { age, error } = readRetirementAgeTrial(raw, inputs);
  const deferredAge = useDeferredValue(open && !error && age !== inputs.retAge ? age : null);
  const rate = useMemo(() => {
    if (deferredAge === null) return null;
    const candidate = readRetirementAgeTrial(deferredAge, inputs);
    if (candidate.error) return null;
    return getPlanStory(calculateResults(candidate.nextInputs)).achievementRate;
  }, [deferredAge, inputs]);
  const changed = !error && age !== inputs.retAge;
  const updating = changed && deferredAge !== age;
  const previewValue = updating ? "試算中…" : changed
    ? rate === null ? "無法試算" : `${rate}%`
    : `${baselineRate}%`;
  const step = (delta) => {
    if (error) return null;
    // Round only to the existing input's fractional precision for a ±1 step.
    const digits = raw.trim().split(".")[1]?.length ?? 0;
    const value = (age + delta).toFixed(Math.min(digits, 100));
    return readRetirementAgeTrial(value, inputs).error ? null : value;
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
    if (!changed || updating || rate === null) return;
    onApply(age);
    close(`已套用 ${age} 歲退休。`);
  };

  return (
    <section className="retirement-age-trial">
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
        <summary ref={triggerRef}>試另一個退休年齡</summary>
        {open && (
          <div className="retirement-age-trial-body">
            <label htmlFor="trial-retirement-age" className="core-input-visually-hidden">試算退休年齡（歲）</label>
            <div className="retirement-age-controls">
              <button type="button" aria-label="減少 1 歲" disabled={previous === null} onClick={() => setDraft(previous)}>−1</button>
              <div className="retirement-age-value">
                <input
                  id="trial-retirement-age" type="text" inputMode="decimal" autoComplete="off"
                  value={raw} onChange={event => setDraft(event.target.value)}
                  aria-invalid={Boolean(error)} aria-describedby={error ? "trial-age-error" : undefined}
                />
                <span aria-hidden="true">歲</span>
              </div>
              <button type="button" aria-label="增加 1 歲" disabled={next === null} onClick={() => setDraft(next)}>＋1</button>
            </div>
            {error ? <p id="trial-age-error" className="input-group-error" role="alert">{error}</p> : (
              <p className="retirement-age-result" role="status">
                <span>目標完成度</span>
                <strong>{previewValue}</strong>
                {changed && <small>（原 {baselineRate}%）</small>}
              </p>
            )}
            <div className="retirement-age-actions">
              <small className="retirement-age-pending" aria-live="polite">{changed || error ? "未套用" : ""}</small>
              <button type="button" className="secondary-cta" onClick={() => close()}>取消</button>
              <button type="button" className="primary-cta" aria-label="套用到目前方案" disabled={!changed || updating || rate === null} onClick={apply}>套用</button>
            </div>
          </div>
        )}
      </details>
      <p className="retirement-age-notice" role="status">{notice}</p>
    </section>
  );
}
