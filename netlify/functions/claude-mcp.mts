/* The address that Claude talks to (/mcp). Nothing here answers without a key that Ari has given it (see shared/connect.ts); what it can do is in shared/tools.ts. */
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { home, known, shelf } from "../shared/connect.ts";
import { toolbox } from "../shared/tools.ts";

export default async (req: Request) => {
  const store = shelf(), who = await known(req, store);
  if (!who) return Response.json({ error: "invalid_token" }, { status: 401, headers: { "WWW-Authenticate": `Bearer resource_metadata="${home(req)}/.well-known/oauth-protected-resource/mcp"${req.headers.has("authorization") ? ', error="invalid_token"' : ""}`, "Cache-Control": "no-store" } });
  if (req.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } }); // nothing is kept open between requests
  if (Date.now() - who.seen > 6e5) { const g = await store.getWithMetadata(`grant/${who.id}`, { type: "json" }); if (g?.etag) await store.setJSON(`grant/${who.id}`, { ...g.data, seen: Date.now() }, { onlyIfMatch: g.etag }); }
  const s = toolbox(who), t = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await s.connect(t); return t.handleRequest(req);
};
export const config = { path: "/mcp", rateLimit: { windowSize: 60, windowLimit: 240, aggregateBy: ["ip", "domain"] } };
