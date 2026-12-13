import { useRef, useState } from "react";
import UtilityIcon from "./UtilityIcon";

import { buildPlanUrl } from "../utils/planUrl";
import zhTW from "../i18n/zhTW";

export default function PlanActions({ onReset }) {
  const t = zhTW.share;
  const [shareOpen, setShareOpen] = useState(false);
  const [shareStatus, setShareStatus] = useState("");

  const shareButtonRef = useRef(null);

  const closeShare = () => {
    setShareOpen(false);
    shareButtonRef.current?.focus({ preventScroll: true });
  };

  const handleShareEscape = (event) => {
    if (!shareOpen || event.key !== "Escape" || event.defaultPrevented) return;
    event.preventDefault();
    closeShare();
  };

  const copyShareUrl = async () => {
    const url = buildPlanUrl(window.location);
    if (!url) return;

    try {
      await navigator.clipboard.writeText(url);
      setShareStatus(t.copied);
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
        ref={shareButtonRef}
        onKeyDown={handleShareEscape}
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
      <section className="share-panel" id="share-panel" aria-labelledby="share-panel-title" hidden={!shareOpen} onKeyDown={handleShareEscape}>
        <div className="share-panel-header">
          <strong id="share-panel-title">{t.title}</strong>
          <button
            type="button"
            className="share-close-button"
            aria-label={t.close}
            title={t.close}
            onClick={closeShare}
          >
            <UtilityIcon name="closeBare" />
          </button>
        </div>
        <p className="share-privacy-note">
          {t.description}
        </p>
        <button type="button" className="share-option" onClick={copyShareUrl}>
          {t.entry}
        </button>
        {shareStatus && <div className="share-status" role="status">{shareStatus}</div>}
      </section>
      <button type="button" className="header-action-button" aria-label="重設" title="重設" onClick={onReset}>
        <span className="header-action-icon" aria-hidden="true">
          <UtilityIcon name="reset" />
        </span>
        <span className="header-action-label">重設</span>
      </button>

    </div>
  );
}
