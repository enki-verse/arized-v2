# Live openings

`worker.js` runs on Cloudflare (free plan) and connects the people in one opening. The site works without it.

1. In this folder: `npx wrangler login`, then `npx wrangler deploy`. It prints an address such as `https://ouranos-live.NAME.workers.dev`.
2. `npx wrangler secret put HOST_KEY` and type the host's password. Never put it in this repo, which is public.
3. Put the address in `src/lib/live.ts` and push. The host's page is `/host`.

To try it here: `npx wrangler dev -c live/wrangler.jsonc --port 8799 --var HOST_KEY:test-host --var ORIGINS:http://localhost:4321`, then `tools/opening.mjs`.
