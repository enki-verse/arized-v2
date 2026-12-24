/** Letters: writing and sending them, the welcome for new people, and the list itself. */
import type { Letter } from "../../../netlify/shared/desk";
import { mayReturn, render, type Post } from "../../../netlify/shared/letters";
import { imageUrl } from "../../lib/picture";
import { read, type Found } from "./bring";
import { $, built, button, choose, desk, el, field, pic, say, send as sendTo, twice, work, type Keyed } from "./ui";

const send = (b: Record<string, unknown>) => sendTo("/api/desk/letters", b);
const day = (at: number) => new Date(at).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
const on = (l: Letter) => (l.state ?? "in") === "in";
export const joined = () => desk.papers.letters.filter(on);
const many = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;
let open: Keyed<Post> | null = null, found: Found | null = null, looked = false;

/** The letter as it will arrive. The frame can run nothing and reach nothing of the desk. */
function preview(o: Pick<Post, "subject" | "words" | "picture">) {
  const { html } = render(o, location.origin, { name: "there", leave: `${location.origin}/letters/leave?test` });
  const f = el("iframe", { title: "How it will look", className: "sheet", srcdoc: html.replace("<head>", '<head><base target="_blank">') }); f.setAttribute("sandbox", "allow-popups"); return f;
}
/** Subject, words, a live preview and a test: the same for a letter and for the welcome. */
function editor(o: Pick<Post, "subject" | "words" | "picture">, rows: number, changed: () => void) {
  const subject = field("Subject", el("input", { value: o.subject, maxLength: 200 })), words = field("Your words", el("textarea", { rows, value: o.words }), "[name] becomes their first name. For a link, write [the words](https://address)."), look = el("div", {});
  const draw = () => look.replaceChildren(preview(o)); let soon = 0;
  for (const f of [subject, words]) f.input.addEventListener("input", () => { o.subject = subject.input.value; o.words = words.input.value; changed(); clearTimeout(soon); soon = window.setTimeout(draw, 400); });
  draw(); return { subject: subject.label, words: words.label, look, draw };
}
function tester(body: () => Promise<Record<string, unknown> | null>) {
  const to = el("input", { type: "email", value: desk.papers.mail.test, placeholder: "Your own email", autocomplete: "email", ariaLabel: "Where to send a test" });
  return el("p", { className: "does find" }, to, button("Send me a test", async (b) => {
    if (!to.reportValidity() || !to.value) { say("Type your own email address first."); return; }
    b.disabled = true; const o = await body(); if (o && await send({ op: "test", to: to.value.trim(), ...o })) { desk.papers.mail.test = to.value.trim(); say("Sent. Look in every tab of your inbox, to see where it lands."); } b.disabled = false;
  }));
}

/* writing */
function list() {
  const posts = desk.papers.posts, box = $("lWrite");
  box.replaceChildren(el("p", {}, button("Write a letter", async () => { const r = await send({ op: "save", subject: "", words: "Hi [name],\n\n\n\nAri" }); if (r) { posts.unshift(r); open = r; writing(); } }, "btn")), el("ul", { className: "rows" }, ...posts.map((p) => el("li", {}, el("div", { className: "line" },
    el("div", { className: "grow" }, el("strong", { textContent: p.subject || "No subject yet" }), el("small", { className: "sub", textContent: p.sent ? `Sent to ${many(p.sent.count)}, ${day(p.sent.at)}` : `Draft, ${day(p.at)}` })), button(p.sent ? "Read" : "Open", () => { open = p; writing(); }))))));
}
function writing() {
  const p = open; if (!p) return list();
  const box = $("lWrite"), back = button("← All letters", async () => { if (await save()) { open = null; list(); } });
  let dirty = false, timer = 0, busy: Promise<boolean> = Promise.resolve(true);
  const state = el("span", { className: "sub", role: "status" });
  const store = async () => { if (!dirty || p.sent) return true; dirty = false; clearTimeout(timer); const r = await send({ op: "save", key: p.key, subject: p.subject, words: p.words, picture: p.picture }); if (r) { p.at = r.at; state.textContent = "Saved"; } else dirty = true; return Boolean(r); };
  const save = () => (busy = busy.then(store)), changed = () => { dirty = true; state.textContent = "Saving…"; clearTimeout(timer); timer = window.setTimeout(save, 1200); };
  if (p.sent) { box.replaceChildren(el("p", {}, button("← All letters", () => { open = null; list(); })), el("h3", { textContent: p.subject }), el("p", { className: "sub", textContent: `Sent to ${many(p.sent.count)}, ${day(p.sent.at)}` }), preview(p)); return; }
  const e = editor(p, 14, changed), art = el("div", { className: "line" });
  const picture = () => {
    art.replaceChildren(...(p.picture && work(p.picture.work) ? [el("img", { src: pic(work(p.picture.work)!.images.thumbnail, 160), alt: "" }), el("span", { className: "grow", textContent: p.picture.title }), button("Take it out", () => { p.picture = null; picture(); e.draw(); changed(); })] : [button("Add a painting", () => choose({
      title: "A painting for the letter", foot: "One is enough. Letters with many pictures look like advertising to Gmail.",
      list: () => { const out = new Set(built.catalogue.works.map((w) => w.id)), live = desk.papers.sentRev === desk.papers.edits.rev; return desk.now.works.filter((w) => (live || out.has(w.id)) && !desk.papers.edits.hidden.includes(w.id) && (w.images.large || w.images.medium)).map((w) => ({ id: w.id })); }, // only ones with a page to open
      done: (id) => { const w = work(id)!; p.picture = { path: imageUrl(w.images.large || w.images.medium), title: w.title, work: id }; picture(); e.draw(); changed(); },
    }))]));
  };
  picture();
  const go = el("p", { className: "does" }), n = () => joined().length;
  const ask = () => go.replaceChildren(button(`Send to ${many(n())}`, async () => {
    if (!p.subject.trim() || !p.words.trim()) { say("It needs a subject and some words first."); return; }
    if (!(await save())) return;
    go.replaceChildren(el("strong", { textContent: `This sends “${p.subject.trim()}” to ${many(n())} now. It can't be called back.` }), button("Yes, send it", sendIt, "btn"), button("Not yet", ask));
  }, "btn"));
  const sendIt = async () => {
    const note = el("span", { role: "status", textContent: "Getting the list ready…" }); go.replaceChildren(note); back.disabled = true;
    if (await save()) for (let i = 0; i < 60; i++) {
      const r = await send({ op: "send", key: p.key, count: n() }); if (!r) break;
      if (r.sent) { p.sent = r.sent; say(`Sent to ${many(r.sent.count)}.`); writing(); return; }
      if (r.count !== undefined) { await again(); say(`The list has changed. It's now ${many(n())}.`); break; }
      note.textContent = `Getting the list ready, ${r.left} to go…`; await new Promise((x) => setTimeout(x, 1000));
    }
    back.disabled = false; ask();
  };
  if (desk.papers.can.mail) ask();
  box.replaceChildren(el("p", { className: "does" }, back, state), e.subject, e.words, art, el("h3", { textContent: "How it will look" }), e.look, ...(desk.papers.can.mail ? [tester(async () => ((await save()) ? { key: p.key } : null)), go] : []),
    el("p", {}, twice("Delete this draft", "Press again to delete it", async () => { clearTimeout(timer); await busy; dirty = false; if (await send({ op: "remove", key: p.key })) { desk.papers.posts = desk.papers.posts.filter((x) => x !== p); open = null; list(); } })));
}

/* the welcome */
function hello() {
  const w = { ...desk.papers.mail.welcome, picture: null }, box = $("lHello"), keep = button("Save", async () => { const r = await send({ op: "welcome", ...w }); if (r) { desk.papers.mail = r; hello(); say("Saved."); } }), e = editor(w, 14, () => { keep.disabled = false; }); keep.disabled = true;
  const turn = button(w.on ? "Switch it off" : "Switch it on", async () => { const r = await send({ op: "welcome", ...w, on: !w.on }); if (r) { desk.papers.mail = r; hello(); say(r.welcome.on ? "On. The next person to join gets it straight away." : "Off. New people get nothing for now."); } }, w.on ? "small" : "btn");
  box.replaceChildren(el("p", { textContent: w.on ? "On. Everyone who joins on your site gets this straight away." : "Off. Read it through, change what you like, then switch it on. It only goes to people who join after that." }),
    el("details", {}, el("summary", { textContent: "Read and change it" }), e.subject, e.words, el("h3", { textContent: "How it will look" }), e.look, el("p", {}, keep), ...(desk.papers.can.mail ? [tester(async () => ({ welcome: w }))] : [])), ...(desk.papers.can.mail || w.on ? [el("p", {}, turn)] : []));
}

/* the list */
async function again() { const r = await fetch("/api/desk").then((x) => (x.ok ? x.json() : null), () => null); if (r) { desk.papers.letters = r.letters; persons(); desk.redraw(); } }
function persons() {
  const all = desk.papers.letters, now = joined(), gone = all.filter((l) => !on(l));
  $("lSum").textContent = now.length ? `${many(now.length)} ${now.length === 1 ? "gets" : "get"} your letters.` : "Nobody is on the list yet.";
  $("lCopy").hidden = !now.length || desk.papers.can.mail; // a letter from here lets people leave; one from the Bcc line does not
  $("lOut").replaceChildren(...now.map((l) => {
    const del = twice("Remove", "Press again", async () => { if (await sendTo("/api/desk", { key: l.key, remove: true })) { desk.papers.letters = desk.papers.letters.filter((x) => x !== l); persons(); desk.redraw(); say("Removed."); } }, { ariaLabel: `Remove ${l.email}` });
    const retry = l.trouble && button("Try the welcome again", async (b) => { b.disabled = true; if (await send({ op: "greet", key: l.key })) { delete l.trouble; persons(); say("Sent."); } else b.disabled = false; });
    return el("tr", {}, el("td", {}, l.name ? `${l.name}, ` : "", l.email, l.trouble && el("small", { className: "warn", textContent: `The welcome did not go: ${l.trouble}` }), retry), el("td", { textContent: day(l.at) }), el("td", {}, del));
  }));
  $("lGone").replaceChildren(...(gone.length ? [el("details", {}, el("summary", { textContent: `${many(gone.length)} not getting letters` }), el("p", { className: "sub", textContent: "They unsubscribed, or their address stopped working. They're kept here so that nothing is ever sent to them by mistake." }), el("ul", {}, ...gone.map((l) => el("li", { textContent: `${l.email}, ${l.state === "bounced" ? "address not working" : "unsubscribed"}` }))))] : []));
}
function bringing() {
  const box = $("lCome"); if (!found) { box.replaceChildren(); return; }
  const f = found, by = (s: string) => f.people.filter((p) => p.state === s).length, here = new Map(desk.papers.letters.map((l) => [l.email.toLowerCase(), l])), known = f.people.filter((p) => p.state === "in").map((p) => here.get(p.email.toLowerCase())), fresh = known.filter((l) => !l).length, back = known.filter((l) => l && !on(l) && mayReturn(l, desk.papers.posts)).length;
  const line = (n: number, s: string) => n > 0 && el("li", { textContent: `${n} ${s}` });
  box.replaceChildren(el("div", { className: "paper" }, el("h2", { textContent: f.people.length ? "What's in the file" : "No contacts were found in that file" }), el("ul", {},
    line(fresh, "to add"), line(back, "marked here as not getting letters, though Mailchimp says they're subscribed. They'll be put back on"), line(by("in") - fresh - back, "on your list here already, or have left it"), line(by("left"), "unsubscribed, and will stay unsubscribed"), line(by("bounced"), "with an address that stopped working, left off"), line(f.never, "in Mailchimp but never signed up for letters, left off"), line(f.bad, "that could not be read as an email address"),
    ...f.unknown.map((n) => el("li", { className: "warn", textContent: `“${n}” was left out, because it doesn't say whether its people are subscribed. Use the zip exactly as Mailchimp gave it.` }))),
    f.sheets.length > 0 && el("p", { className: "sub", textContent: `Read from: ${f.sheets.map((s) => `${s.name} (${s.count}, ${s.kind})`).join("; ")}` }),
    f.people.length > 0 && !by("in") && el("p", { className: "warn", textContent: "There are no subscribed people in this file, so nobody would be added. Choose the whole zip from Mailchimp, or every file inside it together." }),
    f.people.length > 0 && !by("left") && el("p", { className: "sub", textContent: "No unsubscribed people are in this file. If some have left your Mailchimp list, use the whole zip instead." }),
    el("p", { className: "sub", textContent: "Nobody is emailed when you add them." }),
    el("p", { className: "does" }, f.people.length > 0 && button("Add them", async (b) => {
      b.disabled = true; let added = 0, i = 0; const order = [...f.people].sort((x, y) => Number(x.state === "in") - Number(y.state === "in")); // those who left go first, so a list half brought across is never the wrong half
      for (; i < order.length; i += 100) { b.textContent = `Adding, ${i} of ${order.length}…`; const r = await send({ op: "bring", people: order.slice(i, i + 100) }); if (!r) break; added += r.added; }
      if (i < order.length) { b.disabled = false; b.textContent = "Carry on"; await again(); return; }
      found = null; bringing(); await again(); say(`${many(added)} added.`);
    }, "btn"), button("Cancel", () => { found = null; bringing(); }))));
}
$("lCopy").addEventListener("click", async () => { try { await navigator.clipboard.writeText(joined().map((l) => l.email).join(", ")); say("Copied. Paste them into the Bcc line, so nobody sees the others."); } catch { say("The browser would not copy. Please try again."); } });
$("lBring").addEventListener("click", () => $("lFile").click());
$<HTMLInputElement>("lFile").addEventListener("change", async (ev) => {
  const input = ev.target as HTMLInputElement, files = [...(input.files ?? [])]; input.value = ""; if (!files.length) return;
  try { found = await read(files); } catch { say("That file could not be opened. Use the zip that Mailchimp gave you."); return; } bringing();
});
/** Once a visit, take in who has unsubscribed since. */
async function look() { if (looked || !desk.papers?.can.mail || location.hash !== "#letters") return; looked = true; const r = await fetch("/api/desk/letters", { method: "POST", headers: { "Content-Type": "application/json" }, body: '{"op":"pull"}' }).catch(() => null); if (r?.ok && (await r.json()).gone) await again(); }
addEventListener("hashchange", look);

export function letters() {
  $("lOff").hidden = desk.papers.can.mail; open = null; found = null; looked = false;
  list(); hello(); persons(); bringing(); look();
}
