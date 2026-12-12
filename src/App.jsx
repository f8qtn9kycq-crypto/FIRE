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

const RESET_DEMO_LABELS = { a: "A｜留在結果", b: "B｜回到規劃", c: "C｜直接開視窗" };
const RESET_DEMO_VALUES = Object.freeze({ ...initialInputs, age: 38, retAge: 61, cash: 64, investments: 812, expenses: 47, annualContrib: 0 });

export default function App() {
  const t = zhTW;
  const [resetDemo] = useState(() => {
    if (typeof window === "undefined") return null;
    const choice = new URLSearchParams(window.location.search).get("reset-demo");
    return Object.hasOwn(RESET_DEMO_LABELS, choice) ? choice : null;
  });
  const [tab, setTab] = useState(resetDemo ? 1 : 0);
  const [viewMode, setViewMode] = useState(resetDemo ? PLANNER_VIEWS.RESULT : PLANNER_VIEWS.INPUT);
  const [openCoreRequest, setOpenCoreRequest] = useState(0);
  const [activePage, setActivePage] = useState("calculator");
  const inputHeadingRef = useRef(null);
  const resultHeadingRef = useRef(null);
  const resetConfirmRef = useRef(null);
  const resetTriggerRef = useRef(null);
  const cancelResetRef = useRef(null);
  const urlInputs = useMemo(() => {
    if (typeof window === "undefined") return null;
    return resetDemo ? RESET_DEMO_VALUES : parseInputsFromSearch(window.location.search);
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
    requireExplicitOverridePersistence: !resetDemo && !urlIsBlank,
    ephemeral: Boolean(resetDemo),
  });

  const ready = useMemo(() => isReady(inp), [inp]);
  const res = useMemo(() => calculateResults(inp), [inp]);
  const story = useMemo(() => getPlanStory(res), [res]);
  const retirementLabel = resetDemo && !ready ? "尚未填寫核心資料" : inp.retAge <= inp.age ? "已退休模式" : `${inp.retAge || "未設定"}歲退休`;

  useLayoutEffect(() => {
    if (typeof window === "undefined") return;
    if (!resetDemo) window.history.replaceState(window.history.state, "", cleanPlanUrl(window.location));
  }, []);

  const resetInputs = () => {
    if (typeof window === "undefined") return;
    if (resetDemo) {
      resetConfirmRef.current?.showModal();
      cancelResetRef.current?.focus();
      return;
    }
    if (window.confirm("確定要清除目前的退休規劃資料嗎？清除後將回到空白試算。")) performReset();
  };

  const performReset = () => {
    clearStoredInputs();
    setSharedSaveError("");
    if (resetDemo) {
      if (resetDemo === "a") {
        setViewMode(PLANNER_VIEWS.RESULT);
        setTab(1);
        setOpenCoreRequest(0);
        focusViewHeading(resultHeadingRef);
      } else {
        setViewMode(PLANNER_VIEWS.INPUT);
        setTab(0);
        if (resetDemo === "c") setOpenCoreRequest(request => request + 1);
        else focusViewHeading(inputHeadingRef);
      }
      return;
    }
    window.history.replaceState(window.history.state, "", buildPlanUrl(window.location, true));
  };

  const setInput = (key, value) => {
    setSharedSaveError("");
    if (!resetDemo) window.history.replaceState(window.history.state, "", buildPlanUrl(window.location));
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
    setOpenCoreRequest(0);
    setViewMode(nextView);
    focusViewHeading(resultHeadingRef);
  };

  const adjustPlan = () => {
    setTab(0);
    setViewMode(PLANNER_VIEWS.INPUT);
    focusViewHeading(inputHeadingRef);
  };

  const emptyRecovery = resetDemo === "a" && !ready && viewMode === PLANNER_VIEWS.RESULT;
  const openFromEmptyResult = () => {
    setTab(0);
    setViewMode(PLANNER_VIEWS.INPUT);
    setOpenCoreRequest(request => request + 1);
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
            {resetDemo
              ? <button type="button" ref={resetTriggerRef} className="header-action-button" onClick={resetInputs}>重設</button>
              : <PlanActions onReset={resetInputs} />}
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

      {resetDemo && <dialog
        ref={resetConfirmRef}
        className="fire-message-dialog"
        aria-labelledby="fire-reset-message-title"
        onClose={() => {
          if (!resetConfirmRef.current?.returnValue) resetTriggerRef.current?.focus({ preventScroll: true });
          if (resetConfirmRef.current) resetConfirmRef.current.returnValue = "";
        }}
      >
        <h2 id="fire-reset-message-title">重設試算？</h2>
        <p>清除這次的示範數字，回到空白試算。</p>
        <div className="fire-message-actions">
          <button type="button" ref={cancelResetRef} className="secondary-cta" onClick={() => resetConfirmRef.current?.close()}>取消</button>
          <button type="button" className="primary-cta" onClick={() => {
            resetConfirmRef.current?.close("confirmed");
            performReset();
          }}>確認重設</button>
        </div>
      </dialog>}
      <main className="app-content">
        {resetDemo
          ? <p className="shared-plan-notice" role="note">重設 Demo {RESET_DEMO_LABELS[resetDemo]}・僅用合成資料，不讀寫本機方案。按重設體驗，重新整理可重試。</p>
          : <PlanTransfer inputs={inp} onImport={importPlan} />}
        {viewMode === PLANNER_VIEWS.INPUT ? (
          <Inputs
            inp={inp}
            setInput={setInput}
            ready={ready}
            res={res}
            onShowResults={showResults}
            headingRef={inputHeadingRef}
            openCoreRequest={openCoreRequest}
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
            emptyRecovery={emptyRecovery ? openFromEmptyResult : null}
          />
        )}
      </main>
      {!emptyRecovery && <div className={`sticky-summary ${ready && res ? "is-ready" : ""}`}>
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
      </div>}
    </div>
  );
}
