import { useEffect, useRef, useState } from "react";
import { CURRENCIES, fmt, formatMoneyInput, moneyWanToTwd, parseMoneyInput } from "../utils/formatters";
import { getAssumptionPresets } from "../utils/assumptionGuidance";
import { DEFAULT_PLAN_END_AGE, getInputCompletion, getValidationAlert, validateInputsForDisplay } from "../utils/fireEngine";
import AssumptionGuide from "./AssumptionGuide";
import UtilityIcon from "./UtilityIcon";
import { Divider, NumInput, Slider } from "./SummaryCards";

const CORE_INPUT_STEPS = [
  { label: "年齡", fields: ["age", "retAge"] },
  { label: "目前資產", fields: ["assets"] },
  { label: "退休現金流", fields: ["expenses"] },
];

const SHORT_STEP_NAMES = ["年齡", "資產", "現金流"];
const NEXT_STEP_ACTIONS = ["下一步：填資產", "下一步：填現金流"];

const PRESETS = {
  retPre: getAssumptionPresets("retPre"),
  retPost: getAssumptionPresets("retPost"),
  swr: [
    { label: "保守", value: 3 },
    { label: "平衡", value: 3.5 },
    { label: "積極", value: 4 },
  ],
  inf: getAssumptionPresets("inf"),
};

function CoreInputProgress({ inp }) {
  const items = [
    { label: "目前年齡", done: inp.age > 0 },
    { label: "退休年齡", done: inp.retAge > 0 },
    { label: "現金或投資總額", done: inp.cash > 0 || inp.investments > 0 },
    { label: "退休生活費", done: inp.expenses > 0 },
  ];
  const completed = items.filter((item) => item.done).length;
  const next = items.find((item) => !item.done);
  const isComplete = completed === items.length;

  return (
    <section className="input-progress" aria-live="polite" aria-label="核心資料完成進度">
      <div className="input-progress-header">
        <strong>核心資料 {completed}/{items.length} 完成</strong>
        <span>{isComplete ? "可以開始試算" : `下一步：${next.label}`}</span>
      </div>
      <div className="input-progress-track" aria-hidden="true">
        <div className="input-progress-fill" style={{ width: `${(completed / items.length) * 100}%` }} />
      </div>
      <div className="input-progress-chips">
        {items.filter((item) => item.done || item === next).map((item) => (
          <span key={item.label} className={item.done ? "is-complete" : "is-next"}>
            {item.done ? "完成" : "下一步"}：{item.label}
          </span>
        ))}
      </div>
    </section>
  );
}

export default function Inputs({ inp, setInput, ready, res, onShowResults, headingRef, progressDemo }) {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [taxSettingsOpen, setTaxSettingsOpen] = useState(false);
  const [guideStep, setGuideStep] = useState(0);
  const [guideAttempted, setGuideAttempted] = useState(false);
  const guideStepTitleRef = useRef(null);
  const coreBodyRef = useRef(null);
  const isFinalStep = guideStep === CORE_INPUT_STEPS.length - 1;
  const stepState = (index) => index === guideStep ? "current" : index < guideStep ? "complete" : "upcoming";
  const showFieldErrors = guideAttempted;
  const inputRefs = useRef({});
  const coreDialogRef = useRef(null);
  const coreTriggerRef = useRef(null);
  const openCoreInputs = () => {
    if (!coreDialogRef.current?.open) {
      coreDialogRef.current?.showModal();
      guideStepTitleRef.current?.focus({ preventScroll: true });
    }
  };
  const currency = res?.currency || CURRENCIES[inp.currencyCode] || CURRENCIES.TWD;
  const moneyPrefix = currency.symbol || currency.code;
  const completion = getInputCompletion(inp);
  const completionByKey = Object.fromEntries(completion.fields.map((field) => [field.key, field]));
  const ageMissing = !completionByKey.age.isComplete;
  const retAgeMissing = !completionByKey.retAge.isComplete;
  const assetsMissing = !completionByKey.assets.isComplete;
  const expensesMissing = !completionByKey.expenses.isComplete;
  const validation = validateInputsForDisplay(inp);
  const validationAlert = getValidationAlert(inp);
  const hasTouchedPlanningAge = inp.age > 0 || inp.retAge > 0 || inp.lifeExp !== DEFAULT_PLAN_END_AGE;
  const cgTaxError = validation.boundaryErrors.find((error) => error.field === "cgTax")?.message || "";
  const shouldShowValidation =
    (hasTouchedPlanningAge || Boolean(cgTaxError)) && validationAlert.alertType !== "success";
  const hasBlockingValidation = validation.hasErrors && (hasTouchedPlanningAge || Boolean(cgTaxError));

  useEffect(() => {
    if (!cgTaxError) return;
    setAdvancedOpen(true);
    setTaxSettingsOpen(true);
  }, [cgTaxError]);

  const setInputRef = (key) => (node) => {
    inputRefs.current[key] = node;
  };
  const focusCoreField = (key) => {
    const input = key && inputRefs.current[key];
    if (!input) return;

    input.scrollIntoView({ behavior: "smooth", block: "center" });
    window.requestAnimationFrame(() => input.focus());
  };

  useEffect(() => {
    if (!coreDialogRef.current?.open) return;
    if (coreBodyRef.current) coreBodyRef.current.scrollTop = 0;
    guideStepTitleRef.current?.focus({ preventScroll: true });
  }, [guideStep]);

  const goToGuideStep = (step) => {
    setGuideAttempted(false);
    setGuideStep(step);
  };
  const currentFields = CORE_INPUT_STEPS[guideStep]?.fields ?? [];
  const guideBoundaryErrors = validation.boundaryErrors.filter((error) => currentFields.includes(error.field));
  if (guideStep === 0 && inp.retAge > 0 && (inp.lifeExp || DEFAULT_PLAN_END_AGE) <= inp.retAge) {
    // Reuse the existing cross-field error, with focus on the editable field in this step.
    const horizonError = validation.boundaryErrors.find((error) => error.field === "lifeExp");
    if (horizonError) guideBoundaryErrors.push({ ...horizonError, field: "retAge" });
  }
  const ageError = showFieldErrors
    ? (ageMissing ? "請填寫目前年齡" : guideBoundaryErrors.find((error) => error.field === "age")?.message ?? "")
    : "";
  const retirementAgeError = showFieldErrors
    ? (retAgeMissing ? "請填寫退休年齡" : guideBoundaryErrors.find((error) => error.field === "retAge")?.message ?? "")
    : "";
  const continueGuide = () => {
    const missing = currentFields.map((key) => completionByKey[key]).find((field) => !field.isComplete);
    if (missing || guideBoundaryErrors.length) {
      setGuideAttempted(true);
      focusCoreField(missing?.focusKey ?? guideBoundaryErrors[0].field);
      return;
    }
    if (!isFinalStep) {
      goToGuideStep(guideStep + 1);
    } else if (ready && res && !hasBlockingValidation) {
      coreDialogRef.current?.close();
      onShowResults();
    } else if (completion.firstMissing) {
      goToGuideStep(CORE_INPUT_STEPS.findIndex((step) => step.fields.includes(completion.firstMissing.key)));
    }
  };

  return (
    <section className="planner-inputs" aria-labelledby="planner-inputs-title">
      <div className="planner-inputs-header">
        <div className="planner-results-kicker">步驟 1</div>
        <h1 id="planner-inputs-title" ref={headingRef} tabIndex="-1">填寫退休規劃資料</h1>
        <p>先完成核心資料；進階設定可依需要調整。</p>
      </div>
      <CoreInputProgress inp={inp} />

      {shouldShowValidation && (
        <div className={`validation-alert ${validationAlert.alertType}`}>
          <strong>{validationAlert.statusText}</strong>
          <ul>
            {validationAlert.details.map((detail) => (
              <li key={detail}>{detail}</li>
            ))}
          </ul>
        </div>
      )}

      <Divider />
      <button type="button" ref={coreTriggerRef} className="primary-cta" onClick={openCoreInputs}>
        核心輸入試算
      </button>

      <dialog
        ref={coreDialogRef}
        className={`core-input-dialog core-progress-demo core-progress-demo-${progressDemo.toLowerCase()}`}
        data-progress-demo={progressDemo}
        aria-labelledby="core-input-dialog-title"
        onClose={() => {
          goToGuideStep(0);
          coreTriggerRef.current?.focus({ preventScroll: true });
        }}
      >
        <header className="core-input-dialog-header">
          <h2 id="core-input-dialog-title">核心輸入試算</h2>
          <div className="core-progress-demo-header-actions">
            {progressDemo === "A" && <span className="core-input-guide-progress" aria-hidden="true">{guideStep + 1}/{CORE_INPUT_STEPS.length}</span>}
            <button type="button" className="core-input-close" aria-label="關閉" onClick={() => coreDialogRef.current?.close()}>
              <UtilityIcon name="closeBare" />
            </button>
          </div>
        </header>
        <div className="core-input-dialog-body" ref={coreBodyRef}>
          {progressDemo === "C" ? (
            <ol className="core-progress-demo-strip" aria-label="填寫步驟">
              {SHORT_STEP_NAMES.map((label, index) => (
                <li key={label} ref={guideStep === index ? guideStepTitleRef : null} tabIndex={guideStep === index ? -1 : undefined} aria-current={guideStep === index ? "step" : undefined}>
                  {label}{guideStep === index && <span className="core-input-visually-hidden"> 第 {guideStep + 1} 步，共 {CORE_INPUT_STEPS.length} 步</span>}
                </li>
              ))}
            </ol>
          ) : progressDemo === "D" ? (
            <>
              <ol className="core-progress-demo-nodes" aria-label="填寫步驟">
                {SHORT_STEP_NAMES.map((label, index) => (
                  <li key={label} ref={guideStep === index ? guideStepTitleRef : null} tabIndex={guideStep === index ? -1 : undefined} aria-current={guideStep === index ? "step" : undefined} data-step-state={stepState(index)}>
                    <span aria-hidden="true">{index < guideStep ? "✓" : index + 1}</span>
                    <span className="core-input-visually-hidden">{label}，{index < guideStep ? "已完成" : index > guideStep ? "接下來" : `第 ${guideStep + 1} 步，共 ${CORE_INPUT_STEPS.length} 步`}</span>
                  </li>
                ))}
              </ol>
              <div className="core-progress-demo-node-title" aria-hidden="true">{CORE_INPUT_STEPS[guideStep].label}</div>
            </>
          ) : progressDemo === "E" || progressDemo === "F" ? (
            <ol className="core-progress-demo-status" aria-label="填寫步驟">
              {SHORT_STEP_NAMES.map((label, index) => {
                const state = stepState(index);
                const statusLabel = state === "complete" ? "已完成" : state === "current" ? "目前" : "接下來";
                return (
                  <li key={label} ref={guideStep === index ? guideStepTitleRef : null} tabIndex={guideStep === index ? -1 : undefined} aria-current={guideStep === index ? "step" : undefined} data-step-state={state}>
                    {progressDemo === "F" && state === "complete" ? (
                      <button type="button" onClick={() => goToGuideStep(index)} aria-label={`返回${label}（已完成）`}>
                        <span aria-hidden="true">✓</span> {label}
                      </button>
                    ) : (
                      <><small className={progressDemo === "F" ? "core-input-visually-hidden" : undefined}>{statusLabel} </small><strong>{label}</strong></>
                    )}
                    {state === "current" && <span className="core-input-visually-hidden"> 第 {guideStep + 1} 步，共 {CORE_INPUT_STEPS.length} 步</span>}
                  </li>
                );
              })}
            </ol>
          ) : (
            <div className="core-input-guide-bar">
              <h3 ref={guideStepTitleRef} tabIndex="-1">
                <span>{CORE_INPUT_STEPS[guideStep].label}</span>
                <span className="core-input-visually-hidden"> 第 {guideStep + 1} 步，共 {CORE_INPUT_STEPS.length} 步</span>
              </h3>
            </div>
          )}
          <fieldset className="core-input-group" hidden={guideStep !== 0}>
            <legend className="core-input-visually-hidden">年齡</legend>
            <div className="age-grid">
              <NumInput
                id="age"
                inputRef={setInputRef("age")}
                label="目前年齡（歲）"
                value={inp.age}
                onChange={(v) => setInput("age", v)}
                placeholder="例：45"
                isMissing={Boolean(ageError)}
                errorText={ageError}
              />
              <NumInput
                id="retirement-age"
                inputRef={setInputRef("retAge")}
                label="退休年齡（歲）"
                value={inp.retAge}
                onChange={(v) => setInput("retAge", v)}
                placeholder="例：55"
                isMissing={Boolean(retirementAgeError)}
                errorText={retirementAgeError}
              />
            </div>
          </fieldset>
          <fieldset className="core-input-group" hidden={guideStep !== 1}>
            <legend className="core-input-visually-hidden">目前資產</legend>
            <p className="input-helper">現金或投資至少填一項。</p>
            <div className="money-grid">
              <NumInput id="cash" inputRef={setInputRef("cash")} label="現金儲蓄（萬元）" isWan prefix={moneyPrefix} value={inp.cash} onChange={(v) => setInput("cash", v)} placeholder="例：500" formatValue={formatMoneyInput} parseValue={parseMoneyInput} isMissing={showFieldErrors && assetsMissing} />
              <NumInput id="investments" label="投資總額（萬元）" isWan prefix={moneyPrefix} value={inp.investments} onChange={(v) => setInput("investments", v)} placeholder="例：2500" formatValue={formatMoneyInput} parseValue={parseMoneyInput} isMissing={showFieldErrors && assetsMissing} />
            </div>
            {showFieldErrors && assetsMissing && (
              <div className="input-error input-group-error" role="alert">請至少填寫現金儲蓄或投資總額其中一項</div>
            )}
            {(inp.cash > 0 || inp.investments > 0) && (
              <div className="input-helper">
                合計：{fmt(moneyWanToTwd(inp.cash, currency) + moneyWanToTwd(inp.investments, currency), currency)}
              </div>
            )}
          </fieldset>
          <fieldset className="core-input-group" hidden={guideStep !== 2}>
            <legend className="core-input-visually-hidden">退休現金流</legend>
            <div className="core-input-cashflow-grid">
              <div>
                <NumInput id="expenses" inputRef={setInputRef("expenses")} label="退休生活費（年，現值，萬元）" isWan prefix={moneyPrefix} value={inp.expenses} onChange={(v) => setInput("expenses", v)} placeholder="例：100" formatValue={formatMoneyInput} parseValue={parseMoneyInput} isMissing={showFieldErrors && expensesMissing} errorText={showFieldErrors && expensesMissing ? "請填寫退休後每年生活費" : ""} />
                {inp.expenses > 0 && (
                  <div className="input-helper">
                    以今日物價計算；試算會依每年 {inp.inf}% 通膨自動推估退休時生活費。
                  </div>
                )}
              </div>
              <div>
                <NumInput id="annual-contribution" label="退休前每年投入金額（萬元）" isWan prefix={moneyPrefix} value={inp.annualContrib} onChange={(v) => setInput("annualContrib", v)} placeholder="可填 0" formatValue={formatMoneyInput} parseValue={parseMoneyInput} />
                <div className="input-helper">可先填 0；有定期投入時，試算會加入退休前資產。</div>
              </div>
            </div>
          </fieldset>
          {shouldShowValidation && isFinalStep && (
            <div className={`validation-alert ${validationAlert.alertType}`}>
              <strong>{validationAlert.statusText}</strong>
              <ul>{validationAlert.details.map(detail => <li key={detail}>{detail}</li>)}</ul>
            </div>
          )}
        </div>
        <footer className="core-input-dialog-footer is-guided">
          {progressDemo === "B" && (
            <div className="core-progress-demo-footer-progress" aria-hidden="true">
              <div>{CORE_INPUT_STEPS.map((step, index) => <span key={step.label} data-step-state={stepState(index)} />)}</div>
              <span>{guideStep + 1}/{CORE_INPUT_STEPS.length}</span>
            </div>
          )}
          {guideStep > 0 && (
            <button type="button" className="core-input-guide-link" onClick={() => goToGuideStep(guideStep - 1)}>上一步</button>
          )}
          <button type="button" className="primary-cta" disabled={isFinalStep && hasBlockingValidation} onClick={continueGuide}>
            {!isFinalStep ? (progressDemo === "G" ? NEXT_STEP_ACTIONS[guideStep] : "下一步") : hasBlockingValidation ? "請先修正輸入設定" : progressDemo === "G" ? "查看試算結果" : "查看退休試算結果"}
          </button>
        </footer>
      </dialog>

      <details className="advanced-panel" open={advancedOpen} onToggle={(e) => setAdvancedOpen(e.currentTarget.open)}>
        <summary>進階設定</summary>
        <div className="advanced-body">
          <details className="setting-panel">
            <summary>通膨與提領</summary>
            <Slider label="安全提領率" value={inp.swr} min={2} max={6} step={0.25} presets={PRESETS.swr} onChange={(v) => setInput("swr", v)} />
            <Slider label="通貨膨脹率" value={inp.inf} min={0} max={8} step={0.25} presets={PRESETS.inf} onChange={(v) => setInput("inf", v)} />
            <AssumptionGuide assumptionKey="inf" value={inp.inf} />
          </details>

          <details className="setting-panel">
            <summary>進階假設</summary>
            <NumInput label="長期規劃到幾歲" value={inp.lifeExp} onChange={(v) => setInput("lifeExp", v)} placeholder="例：95" />
            <div className="input-helper">
              {inp.retAge > 0 && inp.lifeExp > inp.retAge
                ? `退休後規劃約 ${inp.lifeExp - inp.retAge} 年；若想保守，可測試 95-100 歲。`
                : "預設以 95 歲作為長期規劃年齡。"}
            </div>
            <Slider label="退休前年報酬率" value={inp.retPre} min={2} max={15} step={0.5} presets={PRESETS.retPre} onChange={(v) => setInput("retPre", v)} />
            <AssumptionGuide assumptionKey="retPre" value={inp.retPre} />
            <Slider label="退休後年報酬率" value={inp.retPost} min={1} max={12} step={0.5} presets={PRESETS.retPost} onChange={(v) => setInput("retPost", v)} />
            <AssumptionGuide assumptionKey="retPost" value={inp.retPost} />
          </details>

          <details
            className="setting-panel"
            open={taxSettingsOpen}
            onToggle={(event) => setTaxSettingsOpen(event.currentTarget.open)}
          >
            <summary>稅務設定</summary>
            <div className="field-block">
              <label>輸入 / 顯示幣別</label>
              <select
                value={inp.currencyCode}
                onChange={(e) => setInput("currencyCode", e.target.value)}
                className="large-select"
              >
                {Object.keys(CURRENCIES).map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>
            <NumInput
              id="capital-gains-tax-rate"
              label="資本利得稅率 %"
              value={inp.cgTax}
              onChange={(v) => setInput("cgTax", v)}
              placeholder="例：20"
              isMissing={Boolean(cgTaxError)}
              errorText={cgTaxError}
            />
            <div className="input-helper">可輸入 0%（含）至 100%（不含）。</div>
          </details>

          <details className="setting-panel">
            <summary>Monte Carlo 與壓力測試</summary>
            <div className="setting-note">
              目前模擬與熊市壓力測試會自動依你的核心數字更新，詳細結果放在「風險」與「預測」頁。
            </div>
          </details>
        </div>
      </details>
    </section>
  );
}
