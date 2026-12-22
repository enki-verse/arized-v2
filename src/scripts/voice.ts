/** Ari's own words beside a painting: a button that plays a short recording, on the painting's page and in Ouranos. */
export type Spoken = Record<string, { secs: number; at: number; words: string }>;
let list: Promise<Spoken> | null = null;
export const spoken = (): Promise<Spoken> => (list ??= fetch("/api/voice").then((r) => (r.ok ? (r.json() as Promise<Spoken>) : {}), () => ({})));

export function makeVoice(button: HTMLButtonElement, o: { playing?: (on: boolean) => void } = {}) {
  let audio: HTMLAudioElement | null = null, id = "", secs = 0;
  const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const show = () => { const on = !!audio && !audio.paused; button.textContent = on ? `❚❚ ${time(Math.max(0, secs - audio!.currentTime))}` : `▶ Hear Ari · ${time(secs)}`; button.ariaLabel = on ? "Pause Ari's recording" : "Hear Ari talk about this painting"; };
  const stop = () => { if (audio) { audio.pause(); audio = null; o.playing?.(false); } };
  button.addEventListener("click", () => {
    if (audio && !audio.paused) { audio.pause(); return; }
    if (!audio) {
      const a = (audio = new Audio(button.dataset.src)); // made and played inside the press, as phones require
      for (const e of ["timeupdate", "play", "pause", "ended"]) a.addEventListener(e, () => { if (audio !== a) return; show(); o.playing?.(!a.paused && !a.ended); });
      a.addEventListener("error", () => { if (audio === a) { audio = null; o.playing?.(false); button.textContent = "The recording would not play"; } });
    }
    audio.play().catch(() => {});
  });
  return {
    /** The painting in front of the visitor, or none. Whatever was playing stops. */
    async at(work: string | null) {
      if (work === id) return;
      stop(); id = work ?? ""; button.hidden = true;
      if (!work) return;
      const all = await spoken(), v = Object.hasOwn(all, work) ? all[work] : null;
      if (id !== work || !v) return;
      secs = v.secs; button.dataset.src = `/api/voice/${work}?v=${v.at}`; button.hidden = false; show();
      return v;
    },
  };
}
