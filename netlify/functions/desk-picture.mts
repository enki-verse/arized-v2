/* A new picture from the desk, already made smaller in the browser. Kept under a name of its own, so it can be cached for good. */
import { randomBytes } from "node:crypto";
import { getStore } from "@netlify/blobs";
import { isIn, ours } from "../shared/desk.ts";
import { slug } from "../shared/site.ts";

const json = (v: unknown, status = 200) => Response.json(v, { status, headers: { "Cache-Control": "no-store" } });
export default async (req: Request) => {
  if (!isIn(req, process.env.OURANOS_NUMBERS_PASSWORD)) return json({ error: "in" }, 401);
  if (req.method !== "POST" || !ours(req)) return json({ error: "no" }, 405);
  const b = new Uint8Array(await req.arrayBuffer());
  if (b.length < 100 || b.length > 4.4e6) return json({ error: "size", say: "That picture is too large." }, 413);
  if (b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return json({ error: "kind", say: "That file is not a picture the site can use." }, 415);
  const name = `${slug(new URL(req.url).searchParams.get("name") ?? "").slice(0, 60) || "picture"}-${randomBytes(5).toString("hex")}.jpg`;
  await getStore("pictures").set(name, b.buffer);
  return json({ path: `/pictures/${name}` });
};
export const config = { path: "/api/desk/picture", rateLimit: { windowSize: 60, windowLimit: 120, aggregateBy: ["ip", "domain"] } };
