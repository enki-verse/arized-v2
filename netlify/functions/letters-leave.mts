/*
 * Leaving the letters list, from the link in the welcome email. (Links in the letters themselves are looked after by Resend.)
 * Opening the page changes nothing, because mail programs open links to check them. The button does it, and so does the "unsubscribe" that Gmail and others show.
 */
import { getStore } from "@netlify/blobs";
import { same } from "../shared/desk.ts";
import { leave } from "../shared/list.ts";

const page = (title: string, body: string, status = 200) => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><title>${title} · Ari Zed</title><style>body{margin:0;padding:18vh 24px 40px;background:#faf6ee;color:#2a1d14;font:17px/1.6 Arial,Helvetica,sans-serif;text-align:center}h1{font:400 2rem/1.25 Georgia,serif;margin:0 0 .6rem}p{max-width:30rem;margin:0 auto 1.6rem}button{min-height:48px;padding:0 26px;border:0;border-radius:6px;background:#2a1d14;color:#fff;font:inherit;cursor:pointer}a{color:#8a4b16}</style></head><body><h1>${title}</h1>${body}</body></html>`, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
export default async (req: Request) => {
  const q = new URL(req.url).searchParams, id = q.get("p") ?? "", token = q.get("t") ?? "";
  if (q.has("test")) return page("This was a test", "<p>In a real letter, this link lets people leave the list.</p>");
  const store = getStore({ name: "desk", consistency: "strong" }), key = `letter/${id}`, p = /^[0-9a-f]{24}$/.test(id) ? await store.get(key, { type: "json" }) : null;
  if (!p?.token || !token || !same(p.token, token)) return page("That link did not work", '<p>It may be incomplete. Write to <a href="mailto:ari@arized.art?subject=Unsubscribe">ari@arized.art</a> and you will be taken off the list.</p>', 404);
  if (req.method === "POST") { await leave(store, { key, ...p }); return page("You have been unsubscribed", '<p>You won\'t get any more letters from Ari. <a href="/">Back to the paintings</a></p>'); }
  return page("Leave Ari's letters?", '<form method="post"><p>You won\'t get any more of them.</p><button type="submit">Unsubscribe</button></form>');
};
export const config = { path: "/letters/leave", method: ["GET", "POST"], rateLimit: { windowSize: 60, windowLimit: 30, aggregateBy: ["ip", "domain"] } };
