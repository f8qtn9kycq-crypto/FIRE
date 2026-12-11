import { useState } from "react";
import UtilityIcon from "./UtilityIcon";
import { getBlankShareUrl } from "../utils/planUrl";

export default function PlanActions({ onReset }) {
  const [shareOpen, setShareOpen] = useState(false);
  const [shareStatus, setShareStatus] = useState("");

  const copyShareUrl = async () => {
    const url = typeof window === "undefined" ? "" : getBlankShareUrl(window.location);
    if (!url) return;

    try {
      await navigator.clipboard.writeText(url);
      setShareStatus("空白試算連結已複製");
    } catch {
      window.prompt("請複製這個試算連結", url);
      setShareStatus("連結已準備好");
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
            <strong>分享空白試算</strong>
            <button
              type="button"
              className="share-close-button"
              aria-label="關閉分享面板"
              title="關閉分享面板"
              onClick={() => setShareOpen(false)}
            >
              <UtilityIcon name="close" />
            </button>
          </div>
          <p className="share-privacy-note">
            分享連結只會開啟空白試算，不會包含你的輸入或財務資料。
          </p>
          <button type="button" className="share-option" onClick={copyShareUrl}>
            分享空白試算
            <span>讓對方從零開始填寫</span>
          </button>
          {shareStatus && <div className="share-status" role="status">{shareStatus}</div>}
        </div>
      )}
    </div>
  );
}
