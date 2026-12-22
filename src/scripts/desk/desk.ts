/** The studio desk: signing in, moving between its parts, and today, enquiries and the letters list. The other parts have files of their own. */
import type { Enquiry, State } from "../../../netlify/shared/desk";
import { showing } from "../../../netlify/shared/hang";
import { stateOf, type Artwork } from "../../../netlify/shared/site";
import { hangs } from "./hangs";
import { dayBack, showNumbers } from "./numbers";
import { shows } from "./shows";
import { $, alter, built, button, desk, el, money, pic, post, relay, say, send as sendTo, twice, work, type Keyed, type Papers } from "./ui";
import { voices } from "./voices";
import { works as catalogue } from "./works";
import { stopCounting } from "../visit";

const statusLabel = (w: Artwork) => { const s = stateOf(w); return { available: "For sale", reserved: "Reserved", sold: "Sold", unavailable: "Not for sale" }[s] + (s === "available" && w.price ? `, ${money(desk.now.sale.enabled && !w.excludeFromSale ? w.price - Math.round(w.price * (desk.now.sale.percentOff / 100)) : w.price)}` : ""); };
const NAMES: Record<State, string> = { new: "New", answered: "Answered", reserved: "Reserved", sold: "Sold", closed: "Closed" };
const open = (e: Enquiry) => e.state === "new" || e.state === "answered" || e.state === "reserved";
const when = (at: number) => new Date(at).toLocaleString([], { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
let papers: Papers, showAll = false;
const send = (b: Record<string, unknown>) => sendTo("/api/desk", b);

function today() {
  const fresh = papers.enquiries.filter((e) => e.state === "new").length;
  const span = (from: number, to: number) => papers.site.filter((d) => d.day > dayBack(from) && d.day <= dayBack(to)).reduce((t, d) => t + d.visits, 0), week = span(7, 0), before = span(14, 7);
  const looks: Record<string, number> = {};
  for (const d of papers.ouranos) if (d.day > dayBack(7)) for (const [id, [n]] of Object.entries(d.looks)) if (work(id)) looks[id] = (looks[id] ?? 0) + n;
  const top = Object.entries(looks).sort((a, b) => b[1] - a[1])[0];
  const hang = showing(papers.hangs), next = papers.hangs.filter((h) => h.opens !== null && h.opens > Date.now()).sort((a, b) => a.opens! - b.opens!)[0];
  const card = (href: string, name: string, big: string, small: string) => el("a", { href }, el("span", { textContent: name }), el("span", { className: "big", textContent: big }), el("small", { textContent: small }));
  $("tOut").replaceChildren(
    card("#enquiries", "New enquiries", String(fresh), fresh ? "Waiting for an answer" : "Nothing waiting"),
    card("#numbers", "Visits in 7 days", String(week), `${before} in the 7 days before`),
    card("#numbers", "Most looked at", top ? work(top[0])!.title : "Nothing yet", top ? `${top[1]} close looks in 7 days` : "Close looks in Ouranos show here"),
    card("#hangs", "In Ouranos", hang?.title || (hang ? "Untitled" : "The first hang"), next ? `Next: ${next.title || "Untitled"}, ${when(next.opens!)}` : hang ? `Since ${when(hang.opens!)}` : "Arrange your own"),
    card("#letters", "Letters list", String(papers.letters.length), papers.letters.length === 1 ? "person" : "people"),
  );
  $("count").textContent = String(fresh); $("count").hidden = !fresh;
  note();
}
/** Claude's note for the week. */
function note() {
  const n = papers.notes[0], write = button(n ? "Write a new one now" : "Write one now", async (b) => {
    b.disabled = true; b.textContent = "Claude is reading the week…"; const r = await sendTo("/api/desk/claude", { note: true }); if (r) papers.notes.unshift(r); note();
  });
  $("tNote").replaceChildren(el("h2", { textContent: "Claude's note" }), ...(n ? [el("p", { className: "sub", textContent: when(n.at) }), el("p", { className: "words", textContent: n.text })] : [el("p", { textContent: papers.can.claude ? "A short note on the week arrives here every Monday morning." : "A short note on the week will arrive here every Monday morning, once Claude is switched on for the desk." })]), ...(papers.can.claude ? [el("p", {}, write)] : []));
}
/** What has been saved but is not on the public site yet. */
function bar() {
  const waiting = papers.edits.rev > papers.sentRev, going = !waiting && papers.published > built.published, box = $("bar");
  box.hidden = !waiting && !going;
  if (waiting) box.replaceChildren(el("span", { textContent: "You have changes that aren't on the public site yet." }), button("Publish", async (b) => {
    b.disabled = true; const r = await sendTo("/api/desk/site", { publish: true }); b.disabled = false; if (!r) return;
    papers.published = r.published; papers.sentRev = papers.edits.rev; bar(); if (r.trouble) say("They're ready, but the site could not be asked to update itself. Please tell Claude.");
  }, "btn"));
  else if (going) box.replaceChildren(el("span", { textContent: papers.can.build ? "Your changes are on their way. They take about two minutes." : "Your changes are ready, and go out the next time the site is updated." }), button("Check", () => location.reload()));
}

function paper(e: Keyed<Enquiry>) {
  const w = work(e.work), box = el("article", { className: "paper" });
  const head = el("header", {}, el("div", {},
    el("h2", { textContent: e.name || e.email || "No name given" }), el("p", { textContent: e.email }), el("p", { textContent: when(e.at) }),
    el("p", {}, w ? el("a", { href: `/artworks/${e.work}`, target: "_blank", textContent: w.title }) : e.about || "General message", w ? ` · ${statusLabel(w)}` : "")));
  if (w) head.append(el("img", { src: pic(w.images.thumbnail, 240), alt: "", loading: "lazy" }));
  const states = el("fieldset", { className: "states" }, el("legend", { textContent: "Where it stands" }));
  for (const s of Object.keys(NAMES) as State[]) {
    const b = el("button", { type: "button", textContent: NAMES[s], ariaPressed: String(e.state === s) });
    b.addEventListener("click", async () => { if (e.state !== s && await keep({ state: s })) { today(); enquiries(); say(`Marked as ${NAMES[s].toLowerCase()}.`); } });
    states.append(b);
  }
  // an enquiry marked reserved or sold can carry the painting with it, but only when Ari says so
  const follow = w && (e.state === "reserved" || e.state === "sold") && stateOf(w) !== e.state && button(`Mark the painting ${e.state} on the site too`, async () => { if (await alter({ op: "work", id: w.id, set: { state: e.state } })) say("Saved. Publish when you're ready."); });
  const keep = async (b: Partial<Enquiry>) => { const r = await send({ key: e.key, ...b }); if (r) Object.assign(e, r); return Boolean(r); };
  const area = (name: string, field: "draft" | "note", rows: number) => {
    const t = el("textarea", { rows, value: e[field] });
    t.addEventListener("change", async () => { if (await keep({ [field]: t.value })) say("Saved."); });
    return { t, label: el("label", {}, name, t) };
  };
  const reply = area("Your reply", "draft", 5), note = area("Notes, only for you", "note", 2);
  const mail = el("a", { className: "btn", textContent: "Open in email" });
  const aim = () => { mail.href = `mailto:${encodeURIComponent(e.email).replace("%40", "@")}?subject=${encodeURIComponent(`Re: ${w?.title || e.about || "your message"}`)}&body=${encodeURIComponent(reply.t.value.replace(/\r?\n/g, "\r\n"))}`; };
  aim(); reply.t.addEventListener("input", aim);
  const del = twice("Delete", "Press again to delete for good", async () => { if (await send({ key: e.key, remove: true })) { papers.enquiries = papers.enquiries.filter((x) => x !== e); today(); enquiries(); say("Deleted."); } });
  const help = papers.can.claude && button("Draft it with Claude", async (b) => {
    if (reply.t.value.trim() && !confirmed) { confirmed = true; b.textContent = "Press again to replace what's there"; setTimeout(() => { confirmed = false; if (!b.disabled) b.textContent = "Draft it with Claude"; }, 4000); return; }
    confirmed = false; b.disabled = true; b.textContent = "Claude is writing…"; const r = await sendTo("/api/desk/claude", { draft: e.key }); b.disabled = false; b.textContent = "Draft it with Claude";
    if (r) { reply.t.value = r.draft; aim(); if (await keep({ draft: r.draft })) say("A draft is ready. Read it through before you send it."); }
  });
  let confirmed = false;
  box.append(head, el("p", { className: "words", textContent: e.message }), states, ...(follow ? [el("p", {}, follow)] : []), reply.label, ...(help ? [el("p", {}, help)] : []), note.label, el("p", { className: "does" }, ...(e.email ? [mail] : []), del));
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
    const del = twice("Remove", "Press again", async () => { if (await send({ key: l.key, remove: true })) { papers.letters = papers.letters.filter((x) => x !== l); letters(); today(); say("Removed."); } }, { ariaLabel: `Remove ${l.email}` });
    return el("tr", {}, el("td", {}, l.name ? `${l.name}, ` : "", l.email), el("td", { textContent: new Date(l.at).toLocaleDateString([], { day: "numeric", month: "short" }) }), el("td", {}, del));
  }));
}
$("lCopy").addEventListener("click", async () => { try { await navigator.clipboard.writeText(papers.letters.map((l) => l.email).join(", ")); say("Copied. Paste them into the Bcc line, so nobody sees the others."); } catch { say("The browser would not copy. Please try again."); } });

const numbers = () => showNumbers(papers, (id) => work(id)?.title);
$("nSpan").addEventListener("change", numbers);

function turn() {
  const id = location.hash.slice(1), at = document.querySelector(`[data-tab="${CSS.escape(id)}"]`) ? id : "today";
  document.querySelectorAll<HTMLElement>("#main > section").forEach((s) => { s.hidden = s.id !== at; });
  document.querySelectorAll<HTMLElement>("[data-tab]").forEach((a) => { if (a.dataset.tab === at) { a.setAttribute("aria-current", "page"); a.scrollIntoView({ block: "nearest", inline: "nearest" }); } else a.removeAttribute("aria-current"); });
  scrollTo(0, 0);
}
addEventListener("hashchange", turn);

desk.signIn = signIn;
function signIn(why = "") { $("desk").hidden = true; $("in").hidden = false; $("inSaid").textContent = why; }
desk.redraw = () => { today(); enquiries(); hangs(); catalogue(); shows(); bar(); };
async function load() {
  const r = await fetch("/api/desk").catch(() => null);
  if (r?.status === 401) return signIn();
  if (!r?.ok) return signIn("The desk could not be loaded. Please try again.");
  papers = desk.papers = await r.json(); relay(); stopCounting();
  $("in").hidden = true; $("desk").hidden = false;
  today(); enquiries(); numbers(); letters(); hangs(); catalogue(); shows(); voices(); bar(); turn();
}
$("in").addEventListener("submit", async (ev) => {
  ev.preventDefault(); $("inSaid").textContent = "Signing in…";
  const pass = $<HTMLInputElement>("inPass"), r = await post("/api/desk/in", { password: pass.value });
  if (r?.ok) { pass.value = ""; $("inSaid").textContent = ""; return load(); }
  $("inSaid").textContent = r?.status === 401 ? "That password is not right." : r?.status === 429 ? "Too many tries. Please wait a minute." : r?.status === 503 ? "No password has been set in Netlify yet." : "That did not work. Please try again.";
});
$("out").addEventListener("click", async () => { const r = await post("/api/desk/in", { out: true }); if (r?.ok) { for (const id of ["eOut", "lOut", "tNote"]) $(id).replaceChildren(); signIn("Signed out."); } else say("That did not work. Please try again."); });
load();
