function entryPath(location, blank) {
  const pathname = location.pathname || "/";
  // 避免雙斜線路徑被 History API 當成另一個來源；解析後仍保留原路徑。
  const relativePath = pathname.startsWith("//") ? `/.${pathname}` : pathname;
  return `${relativePath}${blank ? "?blank=1" : ""}`;
}

export function buildPlanUrl(location, blank = false) {
  return new URL(entryPath(location, blank === true), location.origin).href;
}

export function cleanPlanUrl(location) {
  // 與既有解析器一致：只有第一個 blank 值為 1 時才保留空白入口。
  const blank = new URLSearchParams(location.search).get("blank") === "1";
  return entryPath(location, blank);
}
