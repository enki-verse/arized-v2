/* Takes in anonymous totals: one visit to Ouranos, or one page view anywhere on the site. They are read on the studio desk (desk.mts). */
import { getStore } from "@netlify/blobs";
import { add, addPage, empty, emptySite, record, today, type Store } from "../shared/numbers.ts";

export default async (req: Request, context: { geo?: { country?: { code?: string } } }) => {
  const store = getStore("ouranos-numbers");
  if (req.method === "POST") {
    const text = await req.text();
    if (text.length > 40000) return new Response(null, { status: 413 });
    let b: unknown; try { b = JSON.parse(text); } catch { return new Response(null, { status: 400 }); }
    if (!b || typeof b !== "object") return new Response(null, { status: 400 });
    const done = "page" in b
      ? await record(store as unknown as Store, "site-" + today(), (old) => addPage(old ?? emptySite(), b, context.geo?.country?.code))
      : await record(store as unknown as Store, today(), (old) => add(old ?? empty(), b));
    return new Response(null, { status: done ? 204 : 503 });
  }
  return new Response(null, { status: 405 });
};
export const config = { path: "/api/ouranos-numbers", rateLimit: { windowSize: 60, windowLimit: 60, aggregateBy: ["ip", "domain"] } };
