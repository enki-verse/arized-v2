/* Small panels over the picture: writing a letter at the letterbox, subscribing at the sign in the library, and mixing the four colours in the studio. */
import { PAINTS, stir } from "./studio";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const shutter = (el: HTMLElement, close: string, onClose: () => void) => {
  const shut = () => { if (!el.classList.contains("show")) return; el.classList.remove("show"); (document.activeElement as HTMLElement | null)?.blur(); onClose(); };
  $(close).addEventListener("click", shut); return shut;
};

/** Goes to the site's own letters to Ari, the same way as the contact page. */
export function makePost(o: { onClose: () => void; onSent: () => void }) {
  const form = $<HTMLFormElement>("post"), send = form.querySelector<HTMLButtonElement>(".send")!, said = $("postSaid"), shut = shutter(form, "postClose", o.onClose);
  form.addEventListener("submit", async (e) => {
    e.preventDefault(); send.disabled = true; said.textContent = "Sending…";
    try {
      const r = await fetch("/gallery", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(new FormData(form) as unknown as Record<string, string>).toString() }); if (!r.ok) throw new Error(String(r.status));
      form.classList.add("sent"); said.textContent = "Your letter is on its way. Ari will write back to you by email."; form.querySelector("textarea")!.value = ""; o.onSent();
    } catch { said.textContent = "That did not go through. Please try again, or write to ari@arized.art."; }
    send.disabled = false;
  });
  return { open() { form.classList.remove("sent"); said.textContent = ""; form.classList.add("show"); if (matchMedia("(pointer: fine)").matches) $("postName").focus({ preventScroll: true }); }, shut, get shown() { return form.classList.contains("show"); } };
}

/** Joins the site's own mailing list, the same way as the form at the foot of the other pages. */
export function makeJoin(o: { onClose: () => void; onSent: () => void }) {
  const form = $<HTMLFormElement>("join"), send = form.querySelector<HTMLButtonElement>(".send")!, said = $("joinSaid"), shut = shutter(form, "joinClose", o.onClose);
  form.addEventListener("submit", async (e) => {
    e.preventDefault(); send.disabled = true; said.textContent = "Sending…";
    try {
      const r = await fetch("/gallery", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(new FormData(form) as unknown as Record<string, string>).toString() }); if (!r.ok) throw new Error(String(r.status));
      form.classList.add("sent"); said.textContent = "Thank you. Ari will let you know when there is more world to explore."; o.onSent();
    } catch { said.textContent = "That did not go through. Please try again, or write to ari@arized.art."; }
    send.disabled = false;
  });
  return { open() { form.classList.remove("sent"); said.textContent = ""; form.classList.add("show"); if (matchMedia("(pointer: fine)").matches) $("joinName").focus({ preventScroll: true }); }, shut, get shown() { return form.classList.contains("show"); } };
}

/** The palette. `stirred` hears what lies on it, dab by dab. */
export function makeMix(o: { onClose: () => void; stirred: (dabs: number[]) => void; dab: () => void }) {
  const el = $("mix"), pile = $("mixPile"), said = $("mixSaid"), dabs = [0, 0, 0, 0], shut = shutter(el, "mixClose", o.onClose), css = (d: number[]) => `#${stir(d).getHexString()}`;
  const count = PAINTS.map((p, i) => {
    const b = document.createElement("button"), dot = document.createElement("i"), n = document.createElement("b"); b.type = "button"; dot.style.background = css(dabs.map((_, k) => +(k === i))); b.append(dot, p.name, n); $("mixTubes").append(b);
    b.addEventListener("click", () => { dabs[i]++; o.dab(); show(); }); return n;
  });
  const show = () => { const any = dabs.some(Boolean); pile.style.background = css(dabs); count.forEach((n, i) => { n.textContent = dabs[i] ? String(dabs[i]) : ""; }); said.textContent = any ? "The first wash on the canvas is in your colour." : "Add a dab of each, as often as you like."; o.stirred(dabs); };
  $("mixWipe").addEventListener("click", () => { dabs.fill(0); show(); });
  return { open() { show(); el.classList.add("show"); }, shut, get shown() { return el.classList.contains("show"); } };
}
