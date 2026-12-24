/*
 * What a letter is, and how it is turned into an email. Used by the server that sends it and by the desk that previews it, so both show the same thing.
 * It is laid out like a letter from a person: words, at most one painting, and a plain way to leave the list.
 */
export type Picture = { path: string; title: string; work: string };
export type Post = { at: number; subject: string; words: string; picture: Picture | null; sent?: { at: number; count: number } };
export type Welcome = { on: boolean; subject: string; words: string };
export type Mail = { welcome: Welcome; test: string };
/** What the desk calls someone on the list: getting letters, left by their own choice, or an address that does not work. */
export type Standing = "in" | "left" | "bounced";

export const FROM = "Ari Zed <ari@arized.art>", REPLY = "ari@arized.art", PLACE = "Ari Zed, Hamilton Hill, Western Australia";
export const NAME = "{{{contact.first_name|there}}}", LEAVE = "{{{RESEND_UNSUBSCRIBE_URL}}}"; // filled in by Resend for each person
export const firstMail = (): Mail => ({ test: "", welcome: { on: false, subject: "Welcome, and one small favour", words: `Hi [name],

Thank you for joining my letters. I'm Ari, a painter in Western Australia. A few times a year I'll write to you about new paintings, exhibitions and auctions.

While you're here, you can [walk through my 3D gallery](/gallery/), a floating island with my paintings hung in its halls.

One small favour: hit reply and say hello, or tell me which painting brought you here. It helps my letters find your inbox. And if this one landed in your Promotions tab, dragging it across to Primary keeps the next ones out of there.

Ari` } });

/**
 * Whether someone who is off the list may be put back by a list that says they are subscribed. Only while nobody can have left through an email from here:
 * they were never sent the welcome, and no letter has gone out. After that, whoever is off stays off.
 */
export const mayReturn = (l: { welcomed?: number }, posts: { sent?: unknown }[]) => !l.welcomed && !posts.some((p) => p.sent);

/** A phone number as it's dialled from anywhere, or nothing if it isn't one. Australian mobiles may come without +61, or without their first 0 after a visit to Excel. */
export function phone(v: unknown) {
  const s = String(v ?? "").trim().replace(/^'/, "").replace(/\(0\)/g, "").replace(/(?!^\+)[\s().\-\u2010-\u2015]/g, "").replace(/^00/, "+").replace(/^\+610/, "+61"); if (!/^\+?\d{8,15}$/.test(s)) return "";
  return s.replace(/^(?:0|61|)([45]\d{8})$/, "+61$1");
}
/** Whether a text can reach it. Only Australian landlines can be told apart. */
export const canText = (p = "") => p.startsWith("+") ? !/^\+61[2378]/.test(p) : p !== "" && !/^0[2378]/.test(p);
export const spaced = (p: string) => p.replace(/^\+61(\d{3})(\d{3})(\d{3})$/, "+61 $1 $2 $3");

const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[^\s@<>()[\]\\,;:".]{2,}$/;
export const isEmail = (s: unknown): s is string => typeof s === "string" && s.length <= 200 && EMAIL.test(s);
/** The first name, for a greeting. Anyone can type anything into the sign-up form, so only something that looks like a name is ever put into an email. */
export const first = (name: string) => { const w = name.trim().split(/\s+/)[0] ?? ""; return /^[\p{L}\p{M}][\p{L}\p{M}'’-]{0,24}$/u.test(w) ? w : ""; };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const LINK = /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)|https?:\/\/[^\s<>"]*[^\s<>".,!?;:)]/g;
export function render(o: Pick<Post, "subject" | "words" | "picture">, site: string, to: { name: string; leave: string }) {
  const whole = (u: string) => (u.startsWith("/") ? site + u : u), style = 'style="color:#8a4b16"';
  const words = o.words.replace(/\r\n?/g, "\n").replace(/\{{2,}/g, "{").replace(/\}{2,}/g, "}").trim(); // doubled brackets mean something to Resend
  const line = (s: string) => {
    let out = "", i = 0; const plain = (x: string) => esc(x).replaceAll("[name]", to.name);
    for (const m of s.matchAll(LINK)) { out += plain(s.slice(i, m.index)); const url = whole(m[2] ?? m[0]); out += `<a href="${esc(url)}" ${style}>${plain(m[1] ?? m[0])}</a>`; i = m.index + m[0].length; }
    return (out + plain(s.slice(i))).replace(/\n/g, "<br>");
  };
  const p = o.picture, page = p && `${site}/artworks/${p.work}/`;
  const src = p && `${site}/.netlify/images?url=${encodeURIComponent(p.path)}&w=1120&q=80&fm=jpg`;
  const why = "You're getting this because you joined Ari Zed's letters.";
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(o.subject)}</title></head><body style="margin:0;padding:24px 16px;background:#fff;color:#222;font:16px/1.6 Arial,Helvetica,sans-serif"><div style="max-width:560px">
${words.split(/\n{2,}/).map((x) => `<p style="margin:0 0 18px">${line(x)}</p>`).join("\n")}
${p ? `<p style="margin:0 0 18px"><a href="${esc(page!)}" ${style}><img src="${esc(src!)}" alt="${esc(p.title)}" width="560" style="display:block;width:100%;max-width:560px;height:auto;border:0;margin-bottom:6px">${esc(p.title)}</a></p>\n` : ""}<p style="margin:32px 0 0;font-size:13px;color:#666">${why} <a href="${to.leave}" style="color:#666">Unsubscribe</a><br>${PLACE}</p>
</div></body></html>`;
  const text = `${words.replace(LINK, (m, t, u) => (u ? `${t} (${whole(u)})` : m)).replaceAll("[name]", to.name)}\n\n${p ? `${p.title}: ${page}\n\n` : ""}--\n${why}\nUnsubscribe: ${to.leave}\n${PLACE}\n`;
  return { html, text };
}
