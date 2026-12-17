import PlanActions from "./PlanActions";
import PlanTransfer from "./PlanTransfer";
import UtilityIcon from "./UtilityIcon";

export default function PlannerTools({ open, onOpenChange, triggerRef, inputs, onImport, onReference, onReset }) {
  const closeTools = () => {
    onOpenChange(false);
    triggerRef.current?.focus({ preventScroll: true });
  };

  return (
    <details
      className="planner-tools"
      open={open}
      onToggle={(event) => onOpenChange(event.currentTarget.open)}
      onKeyDown={(event) => {
        if (open && event.key === "Escape" && !event.defaultPrevented) {
          event.preventDefault();
          closeTools();
        }
      }}
    >
      <summary className="planner-secondary-tool planner-tools-trigger" aria-label="更多" ref={triggerRef}>
        <UtilityIcon name="more" />
      </summary>
      {open && (
        <section className="planner-tools-panel" aria-label="更多工具">
          <PlanActions />
          <PlanTransfer inputs={inputs} onImport={onImport} />
          <button type="button" className="planner-secondary-tool" onClick={() => onReference("faq")}>
            <UtilityIcon name="help" /><span>常見問題</span>
          </button>
          <button type="button" className="planner-secondary-tool" onClick={() => onReference("guide")}>
            <UtilityIcon name="formula" /><span>計算公式</span>
          </button>
          <div className="planner-tools-danger">
            <button type="button" className="planner-secondary-tool" onClick={onReset}>
              <UtilityIcon name="reset" /><span>重設試算</span>
            </button>
          </div>
        </section>
      )}
    </details>
  );
}
