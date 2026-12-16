import { useLayoutEffect, useMemo, useRef, useState } from "react";
import FAQ from "./components/FAQ";
import Inputs from "./components/Inputs";
import FormulaGuide from "./components/FormulaGuide";
import PlanActions from "./components/PlanActions";
import PlanTransfer from "./components/PlanTransfer";
import PlannerResults from "./components/PlannerResults";
import Projection from "./components/Projection";
import Risk from "./components/Risk";
import Tax from "./components/Tax";
import UtilityIcon from "./components/UtilityIcon";
import { useLocalStorage } from "./hooks/useLocalStorage";
import zhTW from "./i18n/zhTW";
import {
  calculateResults,
  convertMoneyInputsForCurrency,
  initialInputs,
  isReady,
  normalizeInputs,
  parseInputsFromSearch,
} from "./utils/fireEngine";
import { getPlannerViewAction, PLANNER_VIEWS, transitionPlannerView } from "./utils/plannerView";
import { buildPlanUrl, cleanPlanUrl } from "./utils/planUrl";
import { getPlanStory } from "./utils/decisionStory";

const PROGRESS_COMPARISONS = [
  ["A", "A 標頭"],
  ["B", "B 按鈕上方"],
  ["C", "C 流程列"],
  ["D", "D 步驟圓點"],
  ["E", "E 狀態文字"],
  ["F", "F 可回已完成步驟"],
  ["G", "G 按鈕說出下一步"],
];

export default function App() {
  const t = zhTW;
  const [progressDemo, setProgressDemo] = useState(() => {
    const requested = new URLSearchParams(window.location.search).get("progressDemo");
    return PROGRESS_COMPARISONS.some(([option]) => option === requested) ? requested : "B";
  });
  const [tab, setTab] = useState(0);
  const [viewMode, setViewMode] = useState(PLANNER_VIEWS.INPUT);
  const [activePage, setActivePage] = useState("calculator");
  const inputHeadingRef = useRef(null);
  const resultHeadingRef = useRef(null);
  const resetDialogRef = useRef(null);
  const resetTriggerRef = useRef(null);
  const cancelResetRef = useRef(null);
  const urlInputs = useMemo(() => {
    if (typeof window === "undefined") return null;
    return parseInputsFromSearch(window.location.search);
  }, []);
  const urlIsBlank = useMemo(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).get("blank") === "1";
  }, []);
  const [sharedSaveError, setSharedSaveError] = useState("");
  const [
    inp,
    setInp,
    clearStoredInputs,
    persistCurrentInputs,
    isSharedPlanPending,
    replacePersistedInputs,
  ] = useLocalStorage("fire-inputs", initialInputs, {
    overrideValue: urlInputs,
    normalize: normalizeInputs,
    persistOverride: false,
    requireExplicitOverridePersistence: !urlIsBlank,
  });

  const ready = useMemo(() => isReady(inp), [inp]);
  const res = useMemo(() => calculateResults(inp), [inp]);
  const story = useMemo(() => getPlanStory(res), [res]);
  const retirementLabel = inp.retAge <= inp.age ? "已退休模式" : `${inp.retAge || "未設定"}歲退休`;

  useLayoutEffect(() => {
    if (typeof window === "undefined") return;
    window.history.replaceState(window.history.state, "", cleanPlanUrl(window.location));
  }, []);

  const openResetDialog = (event) => {
    const dialog = resetDialogRef.current;
    if (!dialog || dialog.open) return;
    resetTriggerRef.current = event.currentTarget;
    dialog.returnValue = "";
    dialog.showModal();
    cancelResetRef.current?.focus();
  };

  const handleResetClose = () => {
    const confirmed = resetDialogRef.current?.returnValue === "confirmed";
    if (!confirmed) {
      resetTriggerRef.current?.focus({ preventScroll: true });
      return;
    }

    clearStoredInputs();
    setSharedSaveError("");
    window.history.replaceState(window.history.state, "", buildPlanUrl(window.location, true));
    adjustPlan();
  };

  const setInput = (key, value) => {
    setSharedSaveError("");
    window.history.replaceState(window.history.state, "", buildPlanUrl(window.location));
    if (typeof key === "object") {
      setInp((prev) => ({ ...prev, ...key }));
      return;
    }

    if (key === "currencyCode") {
      setInp((prev) => convertMoneyInputsForCurrency(prev, value));
      return;
    }

    setInp((prev) => ({ ...prev, [key]: value }));
  };

  const saveSharedPlan = () => {
    if (typeof window === "undefined") return;
    const confirmed = window.confirm(
      t.sharedPlan.saveConfirm,
    );
    if (!confirmed) return;

    if (!persistCurrentInputs()) {
      setSharedSaveError(t.sharedPlan.saveError);
      return;
    }

    setSharedSaveError("");
  };

  const importPlan = (inputs) => {
    if (!replacePersistedInputs(inputs)) return false;
    window.history.replaceState(window.history.state, "", buildPlanUrl(window.location));
    setSharedSaveError("");
    setViewMode(PLANNER_VIEWS.INPUT);
    setTab(0);
    return true;
  };

  const focusViewHeading = (ref) => {
    window.requestAnimationFrame(() => {
      ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      ref.current?.focus({ preventScroll: true });
    });
  };

  const showResults = () => {
    const nextView = transitionPlannerView(viewMode, ready && Boolean(res));
    if (nextView !== PLANNER_VIEWS.RESULT) return;
    setTab(1);
    setViewMode(nextView);
    focusViewHeading(resultHeadingRef);
  };

  const adjustPlan = () => {
    setTab(0);
    setViewMode(PLANNER_VIEWS.INPUT);
    focusViewHeading(inputHeadingRef);
  };

  const panels = [
    null,
    <Projection inp={inp} ready={ready} res={res} emptyText={t.empty} />,
    <Risk inp={inp} ready={ready} res={res} emptyText={t.empty} />,
    <Tax inp={inp} ready={ready} res={res} emptyText={t.empty} />,
  ];
  const resultTabs = t.tabs.slice(1).map((label, offset) => ({ label, index: offset + 1 }));
  const stickyAction = getPlannerViewAction(viewMode);

  if (activePage === "guide") {
    return <FormulaGuide onBack={() => setActivePage("calculator")} />;
  }

  if (activePage === "faq") {
    return <FAQ onBack={() => setActivePage("calculator")} />;
  }

  return (
    <div className="app-shell">
      <div className="app-header">
        <div className="app-header-main">
          <div className="app-title-block">
            <div style={{ fontSize: 11, color: "#C8A96E", textTransform: "uppercase", marginBottom: 3 }}>{t.headerKicker}</div>
            <div className="app-title">{t.title}</div>
          </div>
          <div className="header-actions">
            <PlanActions onReset={openResetDialog} />
            <button type="button" className="header-action-button" aria-label="常見問題" title="常見問題" onClick={() => setActivePage("faq")}>
              <span className="header-action-icon" aria-hidden="true">
                <UtilityIcon name="help" />
              </span>
              <span className="header-action-label">FAQ</span>
            </button>
            <button type="button" className="header-action-button" aria-label="計算公式" title="計算公式" onClick={() => setActivePage("guide")}>
              <span className="header-action-icon" aria-hidden="true">
                <UtilityIcon name="formula" />
              </span>
              <span className="header-action-label">公式</span>
            </button>
          </div>
        </div>
        <div style={{ fontSize: 12, color: "#8F8A80", marginTop: 4 }}>{t.subtitle}</div>
      </div>

      {isSharedPlanPending && (
        <section className="shared-plan-notice" aria-labelledby="shared-plan-title">
          <div>
            <strong id="shared-plan-title">{t.sharedPlan.title}</strong>
            <p>{t.sharedPlan.description}</p>
            {sharedSaveError && <p className="shared-plan-error" role="alert">{sharedSaveError}</p>}
          </div>
          <button type="button" onClick={saveSharedPlan}>{t.sharedPlan.saveButton}</button>
        </section>
      )}

      <dialog
        ref={resetDialogRef}
        className="fire-message-dialog"
        aria-labelledby="reset-title"
        aria-describedby="reset-description"
        onClose={handleResetClose}
      >
        <h2 id="reset-title">重設試算？</h2>
        <p id="reset-description">清除目前的退休規劃資料，回到空白試算。</p>
        <div className="fire-message-actions">
          <button type="button" ref={cancelResetRef} className="secondary-cta" onClick={() => resetDialogRef.current?.close()}>取消</button>
          <button type="button" className="primary-cta" onClick={() => resetDialogRef.current?.close("confirmed")}>確認重設</button>
        </div>
      </dialog>
      <main className="app-content">
        <section className="core-progress-demo-picker" aria-label="比較進度位置">
          <p><strong>進度版型比較</strong>（預覽專用，請使用合成資料）</p>
          <div>
            {PROGRESS_COMPARISONS.map(([option, label]) => (
              <button key={option} type="button" aria-pressed={progressDemo === option} onClick={() => setProgressDemo(option)}>{label}</button>
            ))}
          </div>
        </section>
        <PlanTransfer inputs={inp} onImport={importPlan} />
        {viewMode === PLANNER_VIEWS.INPUT ? (
          <Inputs
            progressDemo={progressDemo}
            inp={inp}
            setInput={setInput}
            ready={ready}
            res={res}
            onShowResults={showResults}
            headingRef={inputHeadingRef}
          />
        ) : (
          <PlannerResults
            inp={inp}
            res={res}
            story={story}
            tabs={resultTabs}
            activeTab={tab}
            onTabChange={setTab}
            panels={panels}
            onAdjustPlan={adjustPlan}
            headingRef={resultHeadingRef}
          />
        )}
      </main>
      <div className={`sticky-summary ${ready && res ? "is-ready" : ""}`}>
        <div>
          <div className={`sticky-status ${story.tone}`}>{story.tone === "neutral" ? retirementLabel : story.status}</div>
          <div className="sticky-metrics">
            {story.achievementRate === null ? "填完核心數字即可試算" : `退休時達標率：${story.achievementRate}% · ${retirementLabel}`}
          </div>
        </div>
        <button
          type="button"
          onClick={viewMode === PLANNER_VIEWS.RESULT ? adjustPlan : showResults}
          disabled={viewMode === PLANNER_VIEWS.INPUT && (!ready || !res)}
        >
          {stickyAction.label}
        </button>
      </div>
    </div>
  );
}
