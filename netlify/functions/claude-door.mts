/*
 * How Claude is let in (see shared/connect.ts): the two notices that tell it where to ask, the page where Ari says yes, and the swap for keys.
 * There is one client, Claude, and one address that an answer goes to, so there is nothing to register and nobody else to send a key to.
 */
import { allowed, CALLBACK, CAN, CLIENT, code, door, home, redeem, renew, USUAL, type May } from "../shared/connect.ts";
import { same } from "../shared/desk.ts";

const json = (v: unknown, status = 200) => Response.json(v, { status, headers: { "Cache-Control": "no-store" } });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const page = (body: string, status = 200) => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Let Claude into the desk</title><style>body{margin:0;padding:8vh 24px 40px;background:#faf6ee;color:#2a1d14;font:16px/1.55 Arial,Helvetica,sans-serif}main{max-width:460px;margin:0 auto}h1{font:400 1.9rem/1.25 Georgia,serif;margin:0 0 .6rem}label{display:block;margin:0 0 1rem}.tick{display:flex;gap:.8rem;align-items:flex-start}.tick input{flex:none;width:20px;height:20px;margin:.15rem 0 0;accent-color:#8a4b16}small{display:block;color:#5f5a52}input[type=password]{display:block;box-sizing:border-box;width:100%;margin-top:.3rem;padding:.8rem;border:1px solid #cfc7b8;border-radius:6px;font:inherit}button{min-height:48px;padding:0 26px;border:0;border-radius:6px;background:#2a1d14;color:#fff;font:inherit;cursor:pointer}.warn{color:#a3241b}:focus-visible{outline:2px solid #8a4b16;outline-offset:2px}</style></head><body><main>${body}</main></body></html>`, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'" } });

async function ask(req: Request) {
  const u = new URL(req.url), f = req.method === "POST" ? new URLSearchParams(await req.text()) : null, q = u.searchParams, get = (k: string) => q.get(k) ?? "";
  if (get("client_id") !== CLIENT || get("redirect_uri") !== CALLBACK || get("response_type") !== "code" || get("code_challenge_method") !== "S256" || !/^[\w-]{43}$/.test(get("code_challenge")) || (q.has("resource") && get("resource").replace(/\/$/, "") !== door(req)))
    return page("<h1>This page is for connecting Claude</h1><p>Start from Claude: Customize, then Connectors, then Add custom connector. The steps are on your desk, under Claude.</p>", 400);
  const show = (picked: readonly May[], wrong = "", status = 200) => page(`<h1>Let Claude into the desk?</h1><p>Claude will be able to read your numbers, paintings, exhibitions and letters. Choose what else it may do. You can change this, or end it, on your desk at any time.</p><form method="post">${(Object.entries(CAN) as [May, readonly [string, string]][]).map(([k, [name, more]]) => `<label class="tick"><input type="checkbox" name="can" value="${k}"${picked.includes(k) ? " checked" : ""}><span>${name}<small>${more}</small></span></label>`).join("")}<label>Your desk password<input type="password" name="password" autocomplete="current-password" required autofocus></label>${wrong && `<p class="warn" role="alert">${wrong}</p>`}<button type="submit">Let Claude in</button><p><small>The answer goes to ${esc(new URL(CALLBACK).hostname)}. If you didn't just ask Claude to connect, close this page.</small></p></form>`, status);
  if (!f) return show(USUAL);
  const pass = process.env.OURANOS_NUMBERS_PASSWORD, can = allowed(f.getAll("can")), given = f.get("password") ?? "";
  if (!pass) return show(can, "No password has been set in Netlify yet.", 503);
  if (given.length > 300 || !same(given, pass)) return show(can, "That password is not right.", 401);
  const to = new URL(CALLBACK); to.searchParams.set("code", await code({ can, resource: door(req), challenge: get("code_challenge") })); if (q.has("state")) to.searchParams.set("state", get("state")); to.searchParams.set("iss", home(req));
  return new Response(null, { status: 303, headers: { Location: to.href, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
export default async (req: Request) => {
  const at = new URL(req.url).pathname, me = home(req);
  if (at.startsWith("/.well-known/oauth-protected-resource")) return json({ resource: door(req), authorization_servers: [me], bearer_methods_supported: ["header"], resource_name: "Ari's studio desk" });
  if (at.startsWith("/.well-known/")) return json({ issuer: me, authorization_endpoint: `${me}/claude/allow`, token_endpoint: `${me}/claude/token`, registration_endpoint: `${me}/claude/register`, response_types_supported: ["code"], grant_types_supported: ["authorization_code", "refresh_token"], code_challenge_methods_supported: ["S256"], token_endpoint_auth_methods_supported: ["none"], authorization_response_iss_parameter_supported: true });
  if (at === "/claude/allow") return ask(req);
  if (req.method !== "POST") return json({ error: "invalid_request" }, 405);
  if (at === "/claude/register") {
    const b: any = await req.json().catch(() => null), to = b?.redirect_uris;
    if (!Array.isArray(to) || !to.length || !to.every((x) => x === CALLBACK)) return json({ error: "invalid_redirect_uri", error_description: "Only Claude can connect here." }, 400);
    return json({ client_id: CLIENT, client_name: "Claude", redirect_uris: [CALLBACK], grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none" }, 201);
  }
  const f = new URLSearchParams(await req.text()), kind = f.get("grant_type");
  if (kind !== "authorization_code" && kind !== "refresh_token") return json({ error: "unsupported_grant_type" }, 400);
  if (f.has("client_id") && f.get("client_id") !== CLIENT) return json({ error: "invalid_client" }, 401);
  const given = kind === "refresh_token" ? await renew(f.get("refresh_token")) : f.get("redirect_uri") === CALLBACK ? await redeem(f.get("code"), f.get("code_verifier")) : null;
  return given ? json(given) : json({ error: "invalid_grant" }, 400);
};
export const config = { path: ["/.well-known/oauth-protected-resource", "/.well-known/oauth-protected-resource/mcp", "/.well-known/oauth-authorization-server", "/claude/allow", "/claude/register", "/claude/token"], rateLimit: { windowSize: 60, windowLimit: 30, aggregateBy: ["ip", "domain"] } };
