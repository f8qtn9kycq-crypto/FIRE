export function getPrivatePlanPath(pathname, isBlank = false) {
  return `${pathname}${isBlank ? "?blank=1" : ""}`;
}

export function getBlankShareUrl({ origin, pathname }) {
  return `${origin}${getPrivatePlanPath(pathname, true)}`;
}
