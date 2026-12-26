/*
 * What can be read on Ouranos: The Magician's Castle, open on the lectern, and a letter that lies elsewhere in the room.
 * The words come from the site's own pages of the book (src/pages/magicians-castle), one chapter at a time, so there is a single
 * copy to look after. The introduction there holds two more things: `data-story`, Ari's own story, which here is the letter,
 * and `data-site`, said only on the site. The lectern leaves both out.
 */
import { CHAPTERS, chapterUrl } from "../../lib/book";
import { IDEAS } from "./house-map";
import { turnPage } from "./page-turn";

/** `idea`: which part of the philosophy, on a blackboard or as the little castle on the balcony. */
export type Readable = { kind: "book" | "letter" | "castle" | "board" | "stone" | "deed"; idea?: string; /** A thing to do rather than read, and what it is called. */ act?: () => void; say?: string; x: number; y: number; z: number; near: number };
const KEY = "ouranos-book2"; // a new edition starts at its beginning
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export function makeReader(o: { onOpen: () => void; onClose: () => void; calm: () => boolean; rustle: () => void; /** An idea from the Philosophy page has been come upon. */ found: (idea: string) => void }) {
  const panel = $("book"), text = $("bookText"), list = $<HTMLSelectElement>("bookList"), prev = $<HTMLButtonElement>("bookPrev"), next = $<HTMLButtonElement>("bookNext"), call = $<HTMLButtonElement>("bookCall"), say = $("bookCallSaid");
  const letter = $("letter"), sheet = $("letterText"), idea = $("idea");
  let at = -1, near: Readable | null = null, asked = 0, stop = () => {};
  CHAPTERS.forEach(([, title], i) => list.add(new Option(title, String(i))));

  const chapter = async (n: number) => {
    const r = await fetch(chapterUrl(CHAPTERS[n][0])); if (!r.ok) throw new Error(String(r.status));
    const from = new DOMParser().parseFromString(await r.text(), "text/html").getElementById("chapter");
    if (!from) throw new Error("no words");
    return from;
  };
  const leaf = (n: number, from: HTMLElement) => {
    const a = document.createElement("article"), h = document.createElement("h1"); h.textContent = CHAPTERS[n][1]; a.append(h);
    from.querySelectorAll("[data-site], [data-story]").forEach((e) => e.remove());
    from.querySelectorAll("img").forEach((i) => i.removeAttribute("loading")); // so that a turning page brings its pictures with it
    a.append(...from.childNodes); return a;
  };
  const sorry = (n: number) => {
    const p = document.createElement("p"), l = document.createElement("a"); l.href = chapterUrl(CHAPTERS[n][0]); l.target = "_blank"; l.textContent = "Open it on its own page";
    p.append("This would not open here. ", l, "."); return p;
  };
  const keep = () => { try { if (at >= 0) localStorage.setItem(KEY, JSON.stringify([at, text.scrollTop / Math.max(1, text.scrollHeight)])); } catch { /* private browsing */ } };
  const turn = async (n: number, down = 0) => {
    const mine = ++asked, was = at;
    at = n; list.value = String(n); prev.disabled = n === 0; next.disabled = n === CHAPTERS.length - 1;
    text.setAttribute("aria-busy", "true");
    let page: HTMLElement;
    try { page = leaf(n, await chapter(n)); } catch { page = sorry(n); }
    if (mine !== asked) return; // another chapter has been asked for since
    stop(); text.removeAttribute("aria-busy");
    const fill = () => { text.replaceChildren(page); text.scrollTop = down * text.scrollHeight; };
    if (was < 0 || was === n || o.calm() || !panel.classList.contains("show")) fill();
    else { o.rustle(); stop = turnPage(text, n > was, fill); }
    keep();
  };
  /** The letter: Ari's own story, from the introduction. */
  const unfold = async () => {
    if (sheet.querySelector("[data-story]")) return;
    try { sheet.replaceChildren(...(await chapter(0)).querySelectorAll("[data-story]")); } catch { sheet.replaceChildren(sorry(0)); }
  };
  /** One part of the philosophy, to be read up close. Seven of them are points of the star in the library. */
  const show = (key: string) => {
    const from = document.querySelector<HTMLTemplateElement>(`#ideas template[data-idea="${key}"]`), page = $("ideaText"); if (!from) return;
    page.replaceChildren(from.content.cloneNode(true)); page.querySelector("h2")!.id = "ideaTitle"; page.scrollTop = 0;
    if (IDEAS.includes(key)) { const p = document.createElement("p"); p.className = "idea-more"; p.textContent = "One of seven ideas. Somewhere in Vatel’s library, a point of the star is lit."; page.append(p); }
    idea.classList.add("show"); page.focus({ preventScroll: true }); o.found(key);
  };
  const shown = () => panel.classList.contains("show") || letter.classList.contains("show") || idea.classList.contains("show");
  const open = () => {
    if (shown() || !near) return;
    if (near.act) { near.act(); return; }
    call.classList.remove("show"); o.onOpen();
    if (near.idea) { show(near.idea); return; }
    if (near.kind === "letter") { o.rustle(); void unfold(); letter.classList.add("show"); sheet.focus({ preventScroll: true }); return; }
    panel.classList.add("show");
    if (at < 0) { let [n, down] = [0, 0]; try { [n, down] = JSON.parse(localStorage.getItem(KEY) ?? "[0,0]"); } catch { /* start at the beginning */ } void turn(CHAPTERS[n] ? n : 0, down || 0); }
    text.focus({ preventScroll: true });
  };
  const shut = () => { if (!shown()) return; if (panel.classList.contains("show")) keep(); stop(); panel.classList.remove("show"); letter.classList.remove("show"); idea.classList.remove("show"); (document.activeElement as HTMLElement | null)?.blur(); o.onClose(); };
  list.addEventListener("change", () => void turn(+list.value));
  prev.addEventListener("click", () => void turn(at - 1)); next.addEventListener("click", () => void turn(at + 1));
  text.addEventListener("click", (e) => { // a note at the foot of the chapter, and back
    const a = (e.target as Element).closest?.('a[href^="#"]'); if (!a) return;
    e.preventDefault(); text.querySelector(`[id="${a.getAttribute("href")!.slice(1)}"]`)?.scrollIntoView({ block: "center", behavior: o.calm() ? "auto" : "smooth" });
  });
  $("bookClose").addEventListener("click", shut); $("letterClose").addEventListener("click", shut); $("ideaClose").addEventListener("click", shut); call.addEventListener("click", open);
  for (const p of [panel, letter, idea]) p.addEventListener("click", (e) => { if (e.target === p) shut(); });
  addEventListener("pagehide", () => { if (panel.classList.contains("show")) keep(); });
  return {
    open, shut,
    /** What the visitor stands before, if anything; `busy` while something else fills the screen. */
    offer(what: Readable | null, busy: boolean) {
      if (what && what !== near) say.textContent = what.say ?? { book: "Read The Magician’s Castle", letter: "Read the letter", castle: "Look at the little castle", board: "Read the board", stone: "Read the stone", deed: "" }[what.kind];
      near = what; call.classList.toggle("show", !!what && !busy);
    },
    get near() { return near !== null; },
    get shown() { return shown(); },
  };
}
