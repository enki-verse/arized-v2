/* Claude's connection, from the desk. GET: the address, who is connected, and what Claude has done. POST {id, can}: change what it may do. POST {id, end: true}: end it. */
import { allowed, CAN, diary, door, grants, shelf } from "../shared/connect.ts";
import { isIn, ours } from "../shared/desk.ts";

const json = (v: unknown, status = 200) => Response.json(v, { status, headers: { "Cache-Control": "no-store" } });
export default async (req: Request) => {
  if (!isIn(req, process.env.OURANOS_NUMBERS_PASSWORD)) return json({ error: "in" }, 401);
  const store = shelf(), all = async () => json({ address: door(req), choices: CAN, grants: await grants(store), did: await diary(store) });
  if (req.method === "GET") return all();
  if (req.method !== "POST" || !ours(req)) return json({ error: "no" }, 405);
  const b: any = await req.json().catch(() => null), key = `grant/${b?.id}`; if (!/^grant\/[0-9a-f]{16}$/.test(key)) return json({ error: "key" }, 400);
  if (b.end === true) { await store.delete(key); return all(); }
  for (let i = 0; i < 4; i++) { // Claude may be renewing its key at the same moment
    const g = await store.getWithMetadata(key, { type: "json" }); if (!g) return json({ error: "gone", say: "That connection has already ended." }, 404);
    if ((await store.setJSON(key, { ...g.data, can: allowed(b.can) }, { onlyIfMatch: g.etag! })).modified) return all();
  }
  return json({ error: "busy", say: "That was not saved. Please try again." }, 409);
};
export const config = { path: "/api/desk/connect", rateLimit: { windowSize: 60, windowLimit: 60, aggregateBy: ["ip", "domain"] } };
