/* Claude at the desk, when Ari asks. POST {draft: enquiry key}: a draft reply, returned and not kept until Ari keeps it. POST {note: true}: write this week's note now. */
import Anthropic from "@anthropic-ai/sdk";
import { getStore } from "@netlify/blobs";
import { draftReply, ready } from "../shared/claude.ts";
import { isIn, KEY, ours } from "../shared/desk.ts";
import { writeWeek } from "../shared/week.ts";

const json = (v: unknown, status = 200) => Response.json(v, { status, headers: { "Cache-Control": "no-store" } });
export default async (req: Request) => {
  if (!isIn(req, process.env.OURANOS_NUMBERS_PASSWORD)) return json({ error: "in" }, 401);
  if (req.method !== "POST" || !ours(req)) return json({ error: "no" }, 405);
  if (!ready()) return json({ error: "off", say: "Claude is not switched on for the desk yet." }, 503);
  const b: any = await req.json().catch(() => null);
  try {
    if (b?.note === true) return json(await writeWeek(50_000));
    if (typeof b?.draft !== "string" || !KEY.test(b.draft) || !b.draft.startsWith("enquiry/")) return json({ error: "key" }, 400);
    const e = await getStore({ name: "desk", consistency: "strong" }).get(b.draft, { type: "json" });
    if (!e) return json({ error: "gone", say: "That enquiry is no longer there." }, 404);
    return json({ draft: await draftReply(e, await getStore({ name: "site", consistency: "strong" }).get("edits", { type: "json" })) });
  } catch (e) {
    console.error("Claude:", e instanceof Error ? e.message : e);
    const say = e instanceof Anthropic.AuthenticationError ? "The Anthropic key in Netlify was not accepted." : e instanceof Anthropic.RateLimitError ? "Claude is busy. Please try again in a minute." : e instanceof Anthropic.BadRequestError ? "Claude could not be reached with this account. Its credit may have run out." : "Claude did not manage that. Please try again.";
    return json({ error: "claude", say }, 502);
  }
};
export const config = { path: "/api/desk/claude", rateLimit: { windowSize: 60, windowLimit: 10, aggregateBy: ["ip", "domain"] } };
