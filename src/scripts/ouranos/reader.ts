/*
 * The Magician's Castle, open on the lectern in Vatel's library. The words come from the site's own pages of the book
 * (public/magicians-castle), one chapter at a time, so there is a single copy to look after.
 */
const CHAPTERS: [file: string, title: string][] = [
  ["00-introduction", "Introduction"], ["01-foundations", "Foundations"], ["02-the-castle", "The Castle"], ["03-the-magician", "The Magician and Avatars"], ["04-the-unconscious", "The Unconscious"],
  ["05-shared-avatars", "Shared Avatars"], ["06a-navigation-chaos-vs-order", "Navigation: Chaos and Order"], ["06b-navigation-active-imagination-methods", "Navigation: Active Imagination"], ["06c-navigation-case-studies", "Navigation: Case Studies"],
  ["07-immortality", "Immortality"], ["08-apocalypse", "Apocalypse"], ["09-real-world-outcomes", "Real-World Outcomes"], ["10-bibliography", "Bibliography"],
];
const page = (n: number) => `/magicians-castle/${CHAPTERS[n][0]}.html`;
const KEPT = new Set("P H1 H2 H3 H4 UL OL LI BLOCKQUOTE EM STRONG I B A HR BR SUP SUB TABLE THEAD TBODY TR TH TD".split(" ")), LEFT = new Set(["STYLE", "SCRIPT", "SVG", "svg", "BUTTON", "INPUT", "TEMPLATE"]), KEY = "ouranos-book";
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export function makeReader(o: { onOpen: () => void; onClose: () => void }) {
  const panel = $("book"), text = $("bookText"), list = $<HTMLSelectElement>("bookList"), prev = $<HTMLButtonElement>("bookPrev"), next = $<HTMLButtonElement>("bookNext"), call = $<HTMLButtonElement>("bookCall");
  let at = -1, near = false, asked = 0;
  CHAPTERS.forEach(([, title], i) => list.add(new Option(title, String(i))));

  /** Only the words and their simplest dress: the export's own scripts, icons and styles stay behind. */
  const copy = (from: Node, to: Node) => {
    for (const n of from.childNodes) {
      if (n.nodeType === Node.TEXT_NODE) { to.appendChild(document.createTextNode(n.nodeValue!)); continue; }
      if (!(n instanceof Element) || LEFT.has(n.tagName) || n.classList.contains("header")) continue;
      if (!KEPT.has(n.tagName)) { copy(n, to); continue; }
      const c = document.createElement(n.tagName);
      if (n.tagName === "A") {
        const href = n.getAttribute("href") ?? "", k = CHAPTERS.findIndex(([f]) => href.startsWith(f));
        if (k >= 0) { c.setAttribute("href", page(k)); c.addEventListener("click", (e) => { e.preventDefault(); void turn(k); }); }
        else if (/^https?:/.test(href)) { c.setAttribute("href", href); c.setAttribute("target", "_blank"); c.setAttribute("rel", "noopener"); }
      }
      copy(n, c); to.appendChild(c);
    }
  };
  const keep = () => { try { if (at >= 0) localStorage.setItem(KEY, JSON.stringify([at, text.scrollTop / Math.max(1, text.scrollHeight)])); } catch { /* private browsing */ } };
  const turn = async (n: number, down = 0) => {
    const mine = ++asked;
    at = n; list.value = String(n); prev.disabled = n === 0; next.disabled = n === CHAPTERS.length - 1;
    text.setAttribute("aria-busy", "true");
    try {
      const r = await fetch(page(n)); if (!r.ok) throw new Error(String(r.status));
      const from = new DOMParser().parseFromString(await r.text(), "text/html").querySelector(".markdown-preview-sizer");
      if (mine !== asked) return; // another chapter has been asked for since
      if (!from) throw new Error("no words");
      const leaf = document.createElement("article"); copy(from, leaf);
      // the export often gives the chapter's name twice
      const [a, b] = leaf.children; if (a && b && /^H/.test(b.tagName) && a.textContent!.trim() === b.textContent!.trim()) b.remove();
      text.replaceChildren(leaf);
    } catch {
      if (mine !== asked) return;
      const p = document.createElement("p"), l = document.createElement("a"); l.href = page(n); l.target = "_blank"; l.textContent = "Open it on its own page";
      p.append("This chapter would not open here. ", l, "."); text.replaceChildren(p);
    }
    text.removeAttribute("aria-busy"); text.scrollTop = down * text.scrollHeight; keep();
  };
  const open = () => {
    if (panel.classList.contains("show")) return;
    panel.classList.add("show"); call.classList.remove("show"); o.onOpen();
    if (at < 0) { let [n, down] = [0, 0]; try { [n, down] = JSON.parse(localStorage.getItem(KEY) ?? "[0,0]"); } catch { /* start at the beginning */ } void turn(CHAPTERS[n] ? n : 0, down || 0); }
    text.focus({ preventScroll: true });
  };
  const shut = () => { if (!panel.classList.contains("show")) return; keep(); panel.classList.remove("show"); (document.activeElement as HTMLElement | null)?.blur(); o.onClose(); };
  list.addEventListener("change", () => void turn(+list.value));
  prev.addEventListener("click", () => void turn(at - 1)); next.addEventListener("click", () => void turn(at + 1));
  $("bookClose").addEventListener("click", shut); call.addEventListener("click", open);
  panel.addEventListener("click", (e) => { if (e.target === panel) shut(); });
  addEventListener("pagehide", () => { if (panel.classList.contains("show")) keep(); });
  return {
    open, shut,
    /** Whether the visitor stands before the book; `busy` while something else fills the screen. */
    offer(here: boolean, busy: boolean) { near = here; call.classList.toggle("show", here && !busy); },
    get near() { return near; },
    get shown() { return panel.classList.contains("show"); },
  };
}
