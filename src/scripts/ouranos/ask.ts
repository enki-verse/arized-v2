/** Ask about a painting without leaving it. Goes to the site's own enquiries, the same way as the contact page. */
export function makeAsk(o: { onSent: (id: string) => void }) {
  const form = document.getElementById("ask") as HTMLFormElement, $ = (id: string) => document.getElementById(id)!;
  const send = $("askSend") as HTMLButtonElement, said = $("askSaid"), msg = $("askMsg") as HTMLTextAreaElement;
  let about = "";
  const shut = () => { if (!form.classList.contains("show")) return; form.classList.remove("show"); (document.activeElement as HTMLElement | null)?.blur(); };
  const open = (w: { id: string; title: string; status: string }) => {
    if (about !== w.id) msg.value = w.status === "available" ? `I would like to know more about “${w.title}”.` : `Do you have prints of “${w.title}”, or similar work?`;
    about = w.id; said.textContent = ""; form.classList.remove("sent"); send.disabled = false;
    $("askTitle").textContent = w.title;
    ($("askWork") as HTMLInputElement).value = w.title; ($("askLink") as HTMLInputElement).value = `${location.origin}/artworks/${w.id}`;
    form.classList.add("show");
    if (matchMedia("(pointer: fine)").matches) $("askName").focus({ preventScroll: true });
  };
  $("askClose").addEventListener("click", shut);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    send.disabled = true; said.textContent = "Sending…";
    try {
      const r = await fetch("/gallery", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(new FormData(form) as unknown as Record<string, string>).toString() });
      if (!r.ok) throw new Error(String(r.status));
      form.classList.add("sent"); said.textContent = "Sent. Ari will write back to you by email."; o.onSent(about); msg.value = ""; about = "";
    } catch {
      send.disabled = false; said.textContent = "That did not go through. Please try again, or write to ari@arized.art.";
    }
  });
  return { open, shut, get shown() { return form.classList.contains("show"); } };
}
