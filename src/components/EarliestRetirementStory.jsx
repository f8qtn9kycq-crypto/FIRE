export default function EarliestRetirementStory({ result }) {
  if (!result) return null;

  if (result.status === "found") {
    const title =
      result.reason === "already-ready"
        ? `依目前假設，${result.age} 歲已達試算門檻`
        : `依目前假設，最早約 ${result.age} 歲達到試算門檻`;

    return (
      <section className="earliest-retirement-story good" aria-live="polite">
        <h3>{title}</h3>
        <details>
          <summary>這怎麼算？</summary>
          <p>系統會從你現在的年齡開始，一歲一歲試算，最晚算到 {result.maxRetirementAge} 歲（「長期規劃到幾歲」的前一歲）。這是資產首次達到 FIRE 目標的年齡，不代表保證，也不是退休建議。</p>
        </details>
      </section>
    );
  }

  if (result.status === "not_found") {
    return (
      <section className="earliest-retirement-story warn" aria-live="polite">
        <h3>目前範圍內尚未找到達到試算門檻的年齡</h3>
        <details>
          <summary>這怎麼算？</summary>
          <p>從目前年齡逐歲試算到 {result.maxRetirementAge} 歲（「長期規劃到幾歲」的前一歲），這段期間尚未達到目標；這不代表你無法退休。</p>
        </details>
      </section>
    );
  }

  return (
    <section className="earliest-retirement-story neutral" aria-live="polite">
      <h3>目前無法反推退休年齡</h3>
      <p>請確認核心數字與長期規劃年齡；這是輸入或試算狀態，不代表退休計畫失敗。</p>
    </section>
  );
}
