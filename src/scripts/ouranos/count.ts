/** Anonymous totals for one visit, sent when the visitor leaves or looks away. Nothing here says who they are. */
export function makeCount(live: boolean) {
  type Sum = { visits: number; phones: number; tours: number; enquiries: number; shares: number; looks: Record<string, [number, number]> };
  const none = (): Sum => ({ visits: 0, phones: 0, tours: 0, enquiries: 0, shares: 0, looks: {} });
  let sum = none(), at = "", held = 0;
  const settle = () => { if (at && held >= 2) { const l = (sum.looks[at] ??= [0, 0]); l[0]++; l[1] += Math.round(held); } at = ""; held = 0; };
  const send = () => {
    settle();
    const some = sum.visits || sum.tours || sum.enquiries || sum.shares || Object.keys(sum.looks).length;
    if (some && live) navigator.sendBeacon?.("/api/ouranos-numbers", JSON.stringify(sum));
    if (some) sum = none();
  };
  addEventListener("pagehide", send);
  document.addEventListener("visibilitychange", () => { if (document.hidden) send(); });
  return {
    visit(phone: boolean) { sum.visits = 1; sum.phones = phone ? 1 : 0; },
    add(what: "tours" | "enquiries" | "shares") { sum[what]++; },
    /** Call every frame with the painting being looked at closely, if any. Under two seconds does not count. */
    looking(id: string | null, dt: number) { if (id !== (at || null)) { settle(); at = id ?? ""; } if (at) held += dt; },
    peek: () => sum,
  };
}
