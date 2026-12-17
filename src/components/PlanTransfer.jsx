import { useEffect, useRef, useState } from "react";
import zhTW from "../i18n/zhTW";
import UtilityIcon from "./UtilityIcon";
import { PLAN_FILE_MAX_BYTES, parsePlanFile, serializePlanFile } from "../utils/planFile";

export default function PlanTransfer({ inputs, onImport }) {
  const t = zhTW.planFile;
  const fileInput = useRef(null);
  const requestId = useRef(0);
  const previewHeading = useRef(null);
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => () => { requestId.current += 1; }, []);
  useEffect(() => { if (pending) previewHeading.current?.focus(); }, [pending]);

  const cancel = () => {
    requestId.current += 1;
    setPending(null);
    setBusy(false);
    setError("");
    setStatus(t.cancelled);
  };

  const exportPlan = () => {
    setError("");
    setStatus("");
    try {
      const blob = new Blob([serializePlanFile(inputs)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "fire-plan-v1.json";
      document.body.appendChild(link);
      try { link.click(); } finally {
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      setStatus(t.exported);
    } catch {
      setError(t.errors.export);
    }
  };

  const selectFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const id = ++requestId.current;
    setPending(null);
    setError("");
    setStatus("");
    setBusy(true);
    try {
      if (file.size > PLAN_FILE_MAX_BYTES) {
        setError(t.errors.size);
        return;
      }
      const text = await file.text();
      if (id !== requestId.current) return;
      setPending(parsePlanFile(text));
    } catch (error) {
      if (id === requestId.current) setError(t.errors[error.code] || t.errors.read);
    } finally {
      if (id === requestId.current) setBusy(false);
    }
  };

  const confirmImport = () => {
    if (!pending) return;
    if (!onImport(pending)) {
      setError(t.errors.save);
      return;
    }
    setPending(null);
    setError("");
    setStatus(t.imported);
    fileInput.current?.focus();
  };

  return (
    <details className="plan-transfer" onToggle={(event) => { if (!event.currentTarget.open) cancel(); }}>
      <summary className="transfer-entry planner-secondary-tool"><UtilityIcon name="backup" /><span>{t.title}</span></summary>
      <div className="plan-transfer-body">
        <p>{t.privacy}</p>
        <div className="plan-transfer-actions">
          <button type="button" onClick={exportPlan} disabled={busy || Boolean(pending)}>{t.export}</button>
          <label htmlFor="plan-file-input">{t.choose}</label>
          <input id="plan-file-input" ref={fileInput} type="file" accept=".json,application/json" onChange={selectFile} disabled={busy} />
        </div>
        {busy && <p role="status">{t.reading}</p>}
        {pending && (
          <section aria-labelledby="plan-file-preview-title">
            <h2 id="plan-file-preview-title" ref={previewHeading} tabIndex="-1">{t.previewTitle}</h2>
            <p>{t.previewNote}</p>
            <dl className="plan-file-preview">
              {Object.entries(t.fields).map(([field, label]) => (
                <div key={field}><dt>{label}</dt><dd>{String(pending[field])}</dd></div>
              ))}
            </dl>
            <div className="plan-transfer-actions">
              <button type="button" onClick={confirmImport}>{t.confirm}</button>
              <button type="button" onClick={() => { cancel(); fileInput.current?.focus(); }}>{t.cancel}</button>
            </div>
          </section>
        )}
        {error && <p className="plan-file-error" role="alert">{error}</p>}
        {status && <p role="status">{status}</p>}
      </div>
    </details>
  );
}
