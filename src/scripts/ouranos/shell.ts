/* The outer page of the gallery on a phone (see outer.ts): it holds the sound, the entry screen beneath, and the world in a page within. */
import type { Shell } from "./outer";
import { makeSound, type Ears } from "./sound";

export function run() {
  let on = true, hush = false, world: HTMLIFrameElement | null = null, last: Ears | null = null, alone = 0;
  const voice = makeSound({ on: () => on, hush: () => hush, fountains: [] }), known = new Set<string>();
  /** A copy that belongs to this page: anything kept from the world would keep all of the world. */
  const own = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
  /** While there is no world: the wind goes on, and now and then a bird, as they were heard last. */
  const goOn = () => { clearInterval(alone); let was = performance.now(); alone = window.setInterval(() => { const now = performance.now(), dt = Math.min(0.5, (now - was) / 1000); was = now; if (last) voice.update(dt, last, 0); }, 100); };
  const intro = document.getElementById("intro")!;
  const shell: Shell = {
    sound: {
      set(a, b) { on = !!a; hush = !!b; }, get heard() { return voice.heard; },
      play: (what) => voice.play(what), paper: () => voice.paper(), click: () => voice.click(), bells: () => voice.bells(), said: () => voice.said(), start: () => voice.start(),
      add(more) { for (const f of own(more)) { const k = `${f.x} ${f.z}`; if (!known.has(k)) { known.add(k); voice.add([f]); } } }, // coming back brings the same fountains again
      update(dt, e, moved) { if (alone) { clearInterval(alone); alone = 0; } last = own({ ...e, birds: undefined }); voice.update(dt, e, moved); },
    },
    here() { if (last) goOn(); /* until the world speaks for itself again */ if (world) world.style.opacity = "1"; for (const el of document.body.children) if (el !== world && el !== tap) (el as HTMLElement).inert = true; },
    cross(to, search) {
      const say = to === "far" ? "The second island" : "The first island", kick = intro.querySelector(".intro-kicker"), h1 = intro.querySelector("h1");
      if (kick) kick.textContent = "Over the bridge"; if (h1) h1.textContent = say; document.getElementById("enter")!.textContent = `Loading ${say.toLowerCase()}…`;
      for (const el of intro.querySelectorAll<HTMLElement>(".island, .drift-words, .keys, .showing")) el.style.display = "none";
      goOn();
      const q = String(search); // out of the world's hands before it goes
      setTimeout(() => { world?.remove(); world = null; setTimeout(() => bring(q), 400); }, 0); // a moment for the phone to take back what the last world held
    },
  };
  // A phone may give sound only to the page that was touched. So while the entry button waits to be pressed, a clear one of this page lies over it.
  const tap = document.createElement("button"); tap.id = "tap"; tap.tabIndex = -1; tap.setAttribute("aria-hidden", "true"); tap.style.cssText = "position:fixed;z-index:101;margin:0;padding:0;border:0;background:none;opacity:0;display:none";
  const button = () => { const d = world?.contentDocument; return d?.body?.classList.contains("inside") ? null : (d?.getElementById("enter") as HTMLButtonElement | null | undefined) ?? null; };
  setInterval(() => {
    const b = button(), r = b && !b.disabled && world!.style.opacity === "1" ? b.getBoundingClientRect() : null;
    tap.style.display = r?.width ? "block" : "none"; if (r) for (const k of ["left", "top", "width", "height"] as const) tap.style[k] = `${r[k]}px`;
  }, 60);
  tap.addEventListener("click", () => { voice.start(); tap.style.display = "none"; button()?.click(); });
  document.body.append(tap);
  function bring(search: string) {
    const f = document.createElement("iframe") as HTMLIFrameElement & { shell?: Shell }; f.id = "world"; f.title = "Ouranos"; f.allow = "autoplay; fullscreen; web-share"; f.shell = shell;
    f.style.cssText = "position:fixed;inset:0;width:100%;height:100%;border:0;z-index:100;opacity:0"; f.src = location.pathname + search; world = f; document.body.append(f);
  }
  // Back and forward belong to this page; the world is told
  addEventListener("popstate", () => { const w = world?.contentWindow as (Window & typeof globalThis) | null | undefined; w?.dispatchEvent(new w.PopStateEvent("popstate")); });
  bring(location.search);
}
