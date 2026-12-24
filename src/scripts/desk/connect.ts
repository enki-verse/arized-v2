/** Claude at the desk: how to connect it, what it may do, and what it has done. */
import { $, button, el, say, send, twice } from "./ui";

type Known = { address: string; choices: Record<string, [string, string]>; grants: { id: string; made: number; seen: number; can: string[] }[]; did: { at: number; what: string }[] };
const when = (at: number) => new Date(at).toLocaleString([], { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
let last = 0;
function draw(k: Known) {
  const steps = [["Copy this address."], ["In Claude, open ", el("a", { href: "https://claude.ai/customize/connectors", target: "_blank", rel: "noopener", textContent: "Customize, then Connectors" }), ", and press Add custom connector."], ["Paste the address, call it “Studio desk”, and press Add. If it asks about signing in, choose “Sign in now” and “Register automatically”."], ["This site opens and asks for your desk password. Tick what Claude may do, and press Let Claude in."]];
  const how = el("div", {}, el("p", { className: "does" }, el("code", { textContent: k.address }), button("Copy", async () => { try { await navigator.clipboard.writeText(k.address); say("Copied."); } catch { say("The browser would not copy. Select the address instead."); } })), el("ol", {}, ...steps.map((s) => el("li", {}, ...s))));
  $("cOut").replaceChildren(
    el("p", { textContent: k.grants.length ? "Claude is connected. You can ask it, in any chat, to look things up here or prepare them for you." : "Connect Claude, and you can ask it from any chat to look things up here, draft a newsletter, prepare replies or change a painting." }),
    el("p", { className: "sub", textContent: "It can never send a letter to your list, see who is on it, answer an enquiry itself, or delete anything." }),
    ...k.grants.map((g) => el("div", { className: "paper" }, el("h2", { textContent: "Claude" }), el("p", { className: "sub", textContent: `Connected ${when(g.made)}. Last here ${when(g.seen)}.` }),
      ...Object.entries(k.choices).map(([id, [name, more]]) => { const t = el("input", { type: "checkbox", checked: g.can.includes(id) }); t.addEventListener("change", async () => { t.disabled = true; const r = await send("/api/desk/connect", { id: g.id, can: t.checked ? [...g.can, id] : g.can.filter((x) => x !== id) }); if (r) { draw(r); say("Saved. It counts from now."); } else { t.checked = !t.checked; t.disabled = false; } }); return el("label", { className: "tick may" }, t, el("span", {}, name, el("small", { textContent: more }))); }),
      el("p", {}, twice("Disconnect", "Press again to disconnect Claude", async () => { const r = await send("/api/desk/connect", { id: g.id, end: true }); if (r) { draw(r); say("Disconnected. Claude can no longer get in."); } })))),
    k.grants.length ? el("details", {}, el("summary", { textContent: "Connect again, or from another account" }), how) : how,
    el("h2", { textContent: "What Claude has done" }), k.did.length ? el("ul", { className: "rows" }, ...k.did.map((d) => el("li", {}, el("div", { className: "line" }, el("span", { className: "grow", textContent: d.what }), el("small", { className: "sub", textContent: when(d.at) }))))) : el("p", { textContent: "Nothing yet. Every change it makes will be listed here." }));
}
/** Fetched each time the page is opened, since Claude may have been busy meanwhile. */
export async function connect() {
  if (location.hash !== "#claude") return; const mine = ++last, r = await fetch("/api/desk/connect").catch(() => null); if (mine !== last) return;
  if (r?.ok) draw(await r.json()); else $("cOut").replaceChildren(el("p", { textContent: "This could not be loaded. Please try again." }));
}
addEventListener("hashchange", connect);
