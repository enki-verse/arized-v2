/* Pictures added from the desk. Netlify's image service resizes them, as it does the older ones. */
import { getStore } from "@netlify/blobs";
export default async (req: Request) => {
  const name = /^\/pictures\/([a-z0-9-]{1,120}\.jpg)$/.exec(new URL(req.url).pathname)?.[1], body = name && (await getStore({ name: "pictures", consistency: "strong" }).get(name, { type: "stream" }));
  if (!body) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(body, { headers: { "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff", "Cache-Control": "public, max-age=31536000, immutable" } });
};
export const config = { path: "/pictures/:name", method: "GET" };
