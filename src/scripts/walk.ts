/* Which paintings a visitor is going through: what they had filtered the artworks page to, for this tab only. */
type Walk = { /** The filters, as in the address. */ search: string; /** Empty when nothing is filtered. */ works: { id: string; title: string }[] };
const KEY = "arized-walk";
/** The painting whose page an address is, if it is one. */
export const workIn = (path: string) => /^\/artworks\/([^/]+)\/?$/.exec(path)?.[1] ?? null;
export function keepWalk(w: Walk) { try { if (w.works.length) sessionStorage.setItem(KEY, JSON.stringify(w)); else sessionStorage.removeItem(KEY); } catch { /* private browsing */ } }

const from = () => { try { const u = new URL(document.referrer); return u.origin === location.origin ? u.pathname : ""; } catch { return ""; } };
const how = () => (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type;
/** On a painting's page: the filtered paintings, when the visitor came by way of them. A link from anywhere else leads into the whole catalogue. */
export function walkHere(): Walk | null {
  if (!from().startsWith("/artworks")) return null;
  try { const w = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Walk | null, id = workIn(location.pathname); return w?.works.some((x) => x.id === id) ? w : null; } catch { return null; }
}
/** On the artworks page: the painting just closed. Going back and reloading are left to the browser, which knows the place itself. */
export const cameFrom = () => (how() === "navigate" ? workIn(from()) : null);
