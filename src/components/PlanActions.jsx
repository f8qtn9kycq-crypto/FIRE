import { useState } from "react";
import UtilityIcon from "./UtilityIcon";

import { buildPlanUrl } from "../utils/planUrl";
import zhTW from "../i18n/zhTW";

export default function PlanActions({ onReset }) {
  const t = zhTW.share;
  const [shareOpen, setShareOpen] = useState(false);
  const [shareStatus, setShareStatus] = useState("");

  const copyShareUrl = async (kind) => {
    const url = buildPlanUrl(window.location, kind === "blank");
    if (!url) return;

    try {
      await navigator.clipboard.writeText(url);
      setShareStatus(kind === "blank" ? t.blankCopied : t.copied);
    } catch {
      window.prompt(t.prompt, url);
      setShareStatus(t.prepared);
    }
  };

  return (
    <div className="plan-actions">
      <button
        type="button"
        className="header-action-button"
        aria-label="分享"
        title="分享"
        aria-expanded={shareOpen}
        aria-controls="share-panel"
        onClick={() => {
          setShareOpen((open) => !open);
          setShareStatus("");
        }}
      >
        <span className="header-action-icon" aria-hidden="true">
          <UtilityIcon name="share" />
        </span>
        <span className="header-action-label">分享</span>
      </button>
      <button type="button" className="header-action-button" aria-label="重設" title="重設" onClick={onReset}>
        <span className="header-action-icon" aria-hidden="true">
          <UtilityIcon name="reset" />
        </span>
        <span className="header-action-label">重設</span>
      </button>
      {shareOpen && (
        <div className="share-panel" id="share-panel" role="dialog" aria-modal="true" aria-label="分享試算">
          <div className="share-panel-header">
            <strong>{t.title}</strong>
            <button
              type="button"
              className="share-close-button"
              aria-label={t.close}
              title={t.close}
              onClick={() => setShareOpen(false)}
            >
              <UtilityIcon name="closeBare" />
            </button>
          </div>
          <p className="share-privacy-note">
            {t.description}
          </p>
          <button type="button" className="share-option" onClick={() => copyShareUrl("current")}>
            {t.entry}
            <span>{t.entryNote}</span>
          </button>
          <button type="button" className="share-option" onClick={() => copyShareUrl("blank")}>
            {t.blank}
            <span>{t.blankNote}</span>
          </button>
          {shareStatus && <div className="share-status" role="status">{shareStatus}</div>}
        </div>
      )}
    </div>
  );
}
