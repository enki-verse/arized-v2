/** Counts a page view for the whole site: which page, which site sent the visitor, and nothing about who they are. */
const KEY = "ari-uncounted";
/** On a device that has opened the numbers page, nothing is counted, so the numbers are other people. */
export const uncounted = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
export const stopCounting = () => { try { localStorage.setItem(KEY, "1"); } catch { /* private window */ } };

export function countPage() {
  const how = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  if (/^(localhost|127\.)/.test(location.hostname) || navigator.webdriver || uncounted() || (how && how.type !== "navigate")) return; // not reloads, nor going back
  let from = "";
  try { from = new URL(document.referrer).hostname; } catch { /* none given */ }
  const first = from !== location.hostname; // came from somewhere else: the start of a visit
  const tag = new URLSearchParams(location.search).get("utm_source");
  navigator.sendBeacon?.("/api/ouranos-numbers", JSON.stringify({ page: location.pathname, first, from: first ? tag || from : "" }));
}
