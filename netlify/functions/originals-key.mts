/* The public half of the desk's signing key, for originals/worker.js. It can check a pass, not make one. */
import { getStore } from "@netlify/blobs";
import { door, publicKey } from "../shared/originals.ts";
export default async () => (door() ? Response.json({ key: await publicKey(getStore({ name: "originals", consistency: "strong" })) }, { headers: { "Cache-Control": "no-store" } }) : new Response("Not found", { status: 404 }));
export const config = { path: "/api/originals/key", method: "GET", rateLimit: { windowSize: 60, windowLimit: 60, aggregateBy: ["ip", "domain"] } };
