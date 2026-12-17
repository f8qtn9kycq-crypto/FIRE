import { useEffect, useLayoutEffect, useRef, useState } from "react";
import UtilityIcon from "./UtilityIcon";

import { buildPlanUrl } from "../utils/planUrl";
import zhTW from "../i18n/zhTW";

export default function PlanActions() {
  const t = zhTW.share;
  const [shareOpen, setShareOpen] = useState(false);
  const [shareStatus, setShareStatus] = useState("");

  const shareButtonRef = useRef(null);
  const shareCloseRef = useRef(null);

  useLayoutEffect(() => {
    if (shareOpen) shareCloseRef.current?.focus({ preventScroll: true });
  }, [shareOpen]);

  const closeShare = () => {
    setShareOpen(false);
    shareButtonRef.current?.focus({ preventScroll: true });
  };

  const handleShareEscape = (event) => {
    if (!shareOpen || event.key !== "Escape" || event.defaultPrevented) return;
    event.preventDefault();
    closeShare();
  };

  // WebKit pointer clicks can leave focus on the document. Keep Escape scoped
  // to the open share panel in that case; do not consume another dialog's key.
  useEffect(() => {
    if (!shareOpen) return;
    const onEscape = (event) => {
      if (event.key !== "Escape" || event.defaultPrevented ||
          document.activeElement !== document.body || document.querySelector("dialog[open]")) return;
      event.preventDefault();
      setShareOpen(false);
      shareButtonRef.current?.focus({ preventScroll: true });
    };
    document.addEventListener("keydown", onEscape);
    return () => document.removeEventListener("keydown", onEscape);
  }, [shareOpen]);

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
        className="planner-secondary-tool"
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
        <UtilityIcon name="share" />
        <span>分享</span>
      </button>
      <section className="share-panel" id="share-panel" aria-labelledby="share-panel-title" hidden={!shareOpen} onKeyDown={handleShareEscape}>
        <div className="share-panel-header">
          <strong id="share-panel-title">{t.title}</strong>
          <button
            type="button"
            className="share-close-button"
            ref={shareCloseRef}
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
    </div>
  );
}
