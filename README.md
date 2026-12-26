# arized-v2

The rebuild of [arized.art](https://arized.art): a classic website first, with the Enkiverse worlds (3D gallery, games, accounts) to be built on top.

- **Framework:** [Astro](https://astro.build), static output, deployed by Netlify.
- **Data:** `src/data/artworks.json` and `src/data/documentation.json` are copied from the original `arized-website` repo. `src/lib/data.ts` cleans them (merges duplicate ids, marks auction sales as sold).
- **Images:** still stored in `enki-verse/arized-website` and served through Netlify Image CDN (`/.netlify/images`), so this repo stays small. Change `IMAGE_ORIGIN` in `src/lib/data.ts` when they move to storage.
- **Full-size pictures:** the largest file Ari has of each painting, for prints, in a private Cloudflare bucket that only the desk can open (`originals/README.md`). `src/data/picture-sizes.json` holds the pixel sizes of the pictures in arized-website, so the desk can say which paintings only have a small one.
- **Forms:** `newsletter` (footer) and `contact` are Netlify Forms. Submissions show in Netlify under Forms. Turn on form detection for the project.
- **Letters:** people who join go onto the studio desk's list (`/desk`, Letters), which also holds the welcome email and the newsletters. Resend delivers them once `RESEND_API_KEY` (full access) is set in Netlify and arized.art is verified there. Addresses live only in Netlify Blobs and Resend, never in this repo.
- **Phones and addresses:** the sign-up form takes an optional mobile, which counts as a yes to texts about openings. Numbers and postal addresses also come across from a Mailchimp export, without a yes to texts until Ari ticks it. They stay on the desk (Letters): Resend and Claude never get them. Nothing here sends texts.
- **Claude:** Claude can work at the desk from any chat, through `/mcp`. Ari connects it once (desk, Claude), with the desk's password, and ticks what it may do. It has its own keys, and changing the desk's password ends them. It can't send letters to the list, see who is on it, answer an enquiry or delete anything. What it can do is in `netlify/shared/tools.ts`, how it gets in is in `netlify/shared/connect.ts`. Test: `tools/claude.mjs`.
- **Old URLs:** redirected in `netlify.toml`.

## Develop

```sh
npm install
npm run dev      # images load straight from GitHub in dev
npm run build
```

## Pages

`/`, `/artworks`, `/artworks/<id>` (one per work), `/exhibitions`, `/exhibitions/<id>`, `/worlds`, `/philosophy`, `/process`, `/about`, `/artist`, `/cv`, `/contact`, `/selection` (paintings a visitor has collected, kept in their browser, to save as a PDF), `/auction` (Imagined Worlds archive), `/magicians-castle` and `/magicians-castle/<chapter>` (the book; its chapters are listed in `src/lib/book.ts`).

Text pages are kept as HTML fragments in `src/content-html/`, extracted from the original site.
