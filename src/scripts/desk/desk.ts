/** The studio desk: sign in, then today, enquiries, numbers, openings and the letters list. */
import type { Enquiry, Letter, State } from "../../../netlify/shared/desk";
import { dayBack, showNumbers, type Counted } from "./numbers";
import { stopCounting } from "../visit";

type Kept<T> = T & { key: string };
type Papers = Counted & { enquiries: Kept<Enquiry>[]; letters: Kept<Letter>[] };
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const works = JSON.parse($("works").textContent!) as Record<string, [title: string, thumb: string, status: string]>;
const NAMES: Record<State, string> = { new: "New", answered: "Answered", reserved: "Reserved", sold: "Sold", closed: "Closed" };
const open = (e: Enquiry) => e.state === "new" || e.state === "answered" || e.state === "reserved";
const when = (at: number) => new Date(at).toLocaleString([], { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
let papers: Papers, showAll = false;

/** Build an element; text is always set as text, since enquiries are written by strangers. */
function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: (Node | string)[]) {
  const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e;
}
let quiet = 0;
const say = (s: string) => { const p = $("said"); p.textContent = s; p.hidden = false; clearTimeout(quiet); quiet = window.setTimeout(() => { p.hidden = true; }, 3500); };
const post = (url: string, b: unknown) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }).catch(() => null);
async function send(b: Record<string, unknown>) {
  const r = await post("/api/desk", b);
  if (r?.status === 401) { signIn("Please sign in again."); return null; }
  if (!r?.ok) { say("That was not saved. Please try again."); return null; }
  return r.json();
}

function today() {
  const fresh = papers.enquiries.filter((e) => e.state === "new").length;
  const span = (from: number, to: number) => papers.site.filter((d) => d.day > dayBack(from) && d.day <= dayBack(to)).reduce((t, d) => t + d.visits, 0), week = span(7, 0), before = span(14, 7);
  const looks: Record<string, number> = {};
  for (const d of papers.ouranos) if (d.day > dayBack(7)) for (const [id, [n]] of Object.entries(d.looks)) if (works[id]) looks[id] = (looks[id] ?? 0) + n;
  const top = Object.entries(looks).sort((a, b) => b[1] - a[1])[0];
  const card = (href: string, name: string, big: string, small: string) => el("a", { href }, el("span", { textContent: name }), el("span", { className: "big", textContent: big }), el("small", { textContent: small }));
  $("tOut").replaceChildren(
    card("#enquiries", "New enquiries", String(fresh), fresh ? "Waiting for an answer" : "Nothing waiting"),
    card("#numbers", "Visits in 7 days", String(week), `${before} in the 7 days before`),
    card("#numbers", "Most looked at", top ? works[top[0]][0] : "Nothing yet", top ? `${top[1]} close looks in 7 days` : "Close looks in Ouranos show here"),
    card("#letters", "Letters list", String(papers.letters.length), papers.letters.length === 1 ? "person" : "people"),
  );
  $("count").textContent = String(fresh); $("count").hidden = !fresh;
}

function paper(e: Kept<Enquiry>) {
  const w = works[e.work], box = el("article", { className: "paper" });
  const head = el("header", {}, el("div", {},
    el("h2", { textContent: e.name || e.email || "No name given" }), el("p", { textContent: e.email }), el("p", { textContent: when(e.at) }),
    el("p", {}, w ? el("a", { href: `/artworks/${e.work}`, target: "_blank", textContent: w[0] }) : e.about || "General message", w ? ` · ${w[2]}` : "")));
  if (w) head.append(el("img", { src: w[1], alt: "", loading: "lazy" }));
  const states = el("fieldset", { className: "states" }, el("legend", { textContent: "Where it stands" }));
  for (const s of Object.keys(NAMES) as State[]) {
    const b = el("button", { type: "button", textContent: NAMES[s], ariaPressed: String(e.state === s) });
    b.addEventListener("click", async () => { if (e.state !== s && await keep({ state: s })) { today(); enquiries(); say(`Marked as ${NAMES[s].toLowerCase()}.`); } });
    states.append(b);
  }
  const keep = async (b: Partial<Enquiry>) => { const r = await send({ key: e.key, ...b }); if (r) Object.assign(e, r); return Boolean(r); };
  const area = (name: string, field: "draft" | "note", rows: number) => {
    const t = el("textarea", { rows, value: e[field] });
    t.addEventListener("change", async () => { if (await keep({ [field]: t.value })) say("Saved."); });
    return { t, label: el("label", {}, name, t) };
  };
  const reply = area("Your reply", "draft", 5), note = area("Notes, only for you", "note", 2);
  const mail = el("a", { className: "btn", textContent: "Open in email" });
  const aim = () => { mail.href = `mailto:${encodeURIComponent(e.email).replace("%40", "@")}?subject=${encodeURIComponent(`Re: ${w?.[0] || e.about || "your message"}`)}&body=${encodeURIComponent(reply.t.value.replace(/\r?\n/g, "\r\n"))}`; };
  aim(); reply.t.addEventListener("input", aim);
  // deleting takes two presses
  const del = el("button", { type: "button", className: "plain", textContent: "Delete" });
  let sure = 0;
  del.addEventListener("click", async () => {
    if (!sure) { del.textContent = "Press again to delete for good"; sure = window.setTimeout(() => { sure = 0; del.textContent = "Delete"; }, 4000); return; }
    clearTimeout(sure); sure = 0;
    if (await send({ key: e.key, remove: true })) { papers.enquiries = papers.enquiries.filter((x) => x !== e); today(); enquiries(); say("Deleted."); } else del.textContent = "Delete";
  });
  box.append(head, el("p", { className: "words", textContent: e.message }), states, reply.label, note.label, el("p", { className: "does" }, ...(e.email ? [mail] : []), del));
  return box;
}
function enquiries() {
  const list = papers.enquiries.filter((e) => showAll || open(e));
  $("eOut").replaceChildren(...(list.length ? list.map(paper) : [el("p", { textContent: papers.enquiries.length ? "Nothing open. Press All to see the earlier ones." : "No enquiries yet. New ones will appear here, and you'll get an email too." })]));
}
document.querySelectorAll<HTMLButtonElement>("[data-show]").forEach((b, _, all) => b.addEventListener("click", () => { showAll = b.dataset.show === "all"; all.forEach((x) => { x.ariaPressed = String(x === b); }); enquiries(); }));

function letters() {
  const n = papers.letters.length;
  $("lSum").textContent = n ? `${n} ${n === 1 ? "person has" : "people have"} asked for your letters.` : "Nobody has signed up yet.";
  $("lCopy").hidden = !n;
  $("lOut").replaceChildren(...papers.letters.map((l) => {
    const del = el("button", { type: "button", className: "plain", textContent: "Remove", ariaLabel: `Remove ${l.email}` });
    let sure = 0;
    del.addEventListener("click", async () => {
      if (!sure) { del.textContent = "Press again"; sure = window.setTimeout(() => { sure = 0; del.textContent = "Remove"; }, 4000); return; }
      clearTimeout(sure); sure = 0;
      if (await send({ key: l.key, remove: true })) { papers.letters = papers.letters.filter((x) => x !== l); letters(); today(); say("Removed."); } else del.textContent = "Remove";
    });
    return el("tr", {}, el("td", {}, l.name ? `${l.name}, ` : "", l.email), el("td", { textContent: new Date(l.at).toLocaleDateString([], { day: "numeric", month: "short" }) }), el("td", {}, del));
  }));
}
$("lCopy").addEventListener("click", async () => { try { await navigator.clipboard.writeText(papers.letters.map((l) => l.email).join(", ")); say("Copied. Paste them into the Bcc line, so nobody sees the others."); } catch { say("The browser would not copy. Please try again."); } });

const numbers = () => showNumbers(papers, (id) => works[id]?.[0]);
$("nSpan").addEventListener("change", numbers);

function turn() {
  const id = location.hash.slice(1), at = document.querySelector(`[data-tab="${CSS.escape(id)}"]`) ? id : "today";
  document.querySelectorAll<HTMLElement>("#main > section").forEach((s) => { s.hidden = s.id !== at; });
  document.querySelectorAll<HTMLElement>("[data-tab]").forEach((a) => { if (a.dataset.tab === at) { a.setAttribute("aria-current", "page"); a.scrollIntoView({ block: "nearest", inline: "nearest" }); } else a.removeAttribute("aria-current"); });
  scrollTo(0, 0);
}
addEventListener("hashchange", turn);

function signIn(why = "") { $("desk").hidden = true; $("in").hidden = false; $("inSaid").textContent = why; }
async function load() {
  const r = await fetch("/api/desk").catch(() => null);
  if (r?.status === 401) return signIn();
  if (!r?.ok) return signIn("The desk could not be loaded. Please try again.");
  papers = await r.json(); stopCounting();
  $("in").hidden = true; $("desk").hidden = false;
  today(); enquiries(); numbers(); letters(); turn();
}
$("in").addEventListener("submit", async (ev) => {
  ev.preventDefault(); $("inSaid").textContent = "Signing in…";
  const pass = $<HTMLInputElement>("inPass"), r = await post("/api/desk/in", { password: pass.value });
  if (r?.ok) { pass.value = ""; $("inSaid").textContent = ""; return load(); }
  $("inSaid").textContent = r?.status === 401 ? "That password is not right." : r?.status === 429 ? "Too many tries. Please wait a minute." : r?.status === 503 ? "No password has been set in Netlify yet." : "That did not work. Please try again.";
});
$("out").addEventListener("click", async () => { const r = await post("/api/desk/in", { out: true }); if (r?.ok) { $("eOut").replaceChildren(); $("lOut").replaceChildren(); signIn("Signed out."); } else say("That did not work. Please try again."); });
load();
