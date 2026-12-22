/** The numbers part of the desk: totals, tables and days, from the anonymous counts. */
import type { Day, Site } from "../../../netlify/shared/numbers";
export type Counted = { ouranos: (Day & { day: string })[]; site: (Site & { day: string })[] };
const $ = (id: string) => document.getElementById(id)!;
const country = new Intl.DisplayNames(["en"], { type: "region" });
const time = (s: number) => (s < 60 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`);
const rows = (id: string, list: (string | number)[][], none: string) => $(id).replaceChildren(...(list.length ? list : [[none]]).map((r) => { const tr = document.createElement("tr"); r.forEach((c) => { const td = document.createElement("td"); td.textContent = String(c); if (r.length === 1) td.colSpan = 3; tr.append(td); }); return tr; }));
/** The day it was, so many days ago, in Western Australia. */
export const dayBack = (n: number) => new Date(Date.now() - n * 864e5 + 8 * 36e5).toISOString().slice(0, 10);

export function showNumbers({ ouranos: days, site }: Counted, title: (id: string) => string | undefined) {
  const from = dayBack(Number(($("nSpan") as HTMLSelectElement).value)), set = days.filter((d) => d.day > from), all = site.filter((d) => d.day > from);
  const total = (k: "pages" | "from" | "lands") => { const t = new Map<string, number>(); for (const d of all) for (const [n, v] of Object.entries(d[k])) t.set(n, (t.get(n) ?? 0) + v); return [...t].sort((a, b) => b[1] - a[1]).slice(0, 25); };
  const sum = (k: "visits" | "phones" | "tours" | "enquiries" | "shares") => set.reduce((t, d) => t + d[k], 0), looks: Record<string, [number, number]> = {};
  for (const d of set) for (const [id, [n, s]] of Object.entries(d.looks)) if (title(id)) { const l = (looks[id] ??= [0, 0]); l[0] += n; l[1] += s; }
  const sums = (id: string, list: [string, number][]) => $(id).replaceChildren(...list.map(([k, v]) => { const d = document.createElement("div"), a = document.createElement("dt"), b = document.createElement("dd"); a.textContent = String(k); b.textContent = String(v); d.append(a, b); return d; }));
  sums("sSum", [["Visits", all.reduce((t, d) => t + d.visits, 0)], ["Pages viewed", all.reduce((t, d) => t + d.views, 0)]]);
  sums("nSum", [["Visits", sum("visits")], ["On phones", sum("phones")], ["Tours", sum("tours")], ["Enquiries sent", sum("enquiries")], ["Links shared", sum("shares")]]);
  rows("sFrom", total("from").map(([n, v]) => [n || "Not known", v]), "Nothing yet");
  rows("sLands", total("lands").map(([n, v]) => [n ? country.of(n) ?? n : "Not known", v]), "Nothing yet");
  rows("sPages", total("pages").map(([n, v]) => [n === "/" ? "Home" : n === "/gallery" ? "Ouranos" : n, v]), "Nothing yet");
  rows("nLooks", Object.entries(looks).sort((a, b) => b[1][0] - a[1][0]).map(([id, [n, s]]) => [title(id)!, n, time(s / Math.max(1, n))]), "Nothing yet");
  const daily = [...new Set([...all, ...set].map((d) => d.day))].sort().reverse();
  rows("nDays", daily.map((d) => [d, all.find((x) => x.day === d)?.visits ?? 0, set.find((x) => x.day === d)?.visits ?? 0]), "Nothing yet");
}
