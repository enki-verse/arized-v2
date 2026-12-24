# Full-size pictures

The largest picture Ari has of each painting, for prints. They sit in a private Cloudflare R2 bucket and are reached only from the studio desk (`/desk`, Paintings). The website itself never uses them, and works without this.

`worker.js` stands in front of the bucket. The desk (`netlify/functions/desk-original.mts`) gives a signed-in browser a pass for one file, one action and a limited time; the worker checks the pass and moves the file, in pieces, so size is not a problem. The desk makes its own signing key the first time and keeps it in Netlify; the worker reads the public half from `/api/originals/key`. There is no password to copy anywhere.

Switched on 24 Dec 2026. To set it up again:

1. Turn on R2 in the Cloudflare dashboard, and make a bucket called `arized-originals`. Leave public access off.
2. In this folder: `npx wrangler deploy`. It prints an address such as `https://arized-originals.NAME.workers.dev`.
3. Put the address in `netlify/shared/originals.ts` and push.

In the bucket each file is under its painting, `the-fairy-raid-230cm-140cm/20261224-1a2b3c4d-fairy-raid.tif`, so the shelf makes sense without the desk too.

Backups are made in the browser (`src/scripts/desk/backup.ts`): zip files of about 1 GB with every painting's largest picture and a spreadsheet, for Ari to put in Google Drive. After the first, only what is new.

Test: `tools/originals.mjs`, with the real worker and a stand-in bucket.
