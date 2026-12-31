# arized-v2

The rebuild of [arized.art](https://arized.art): Ari's paintings first, on a classic website, with a 3D gallery to walk around in as one more way to see them.

**Direction (Ari, December 2026).** Painting is the central practice, and each painting is a complete, independent work. *Foundation Stones*, a fantasy novel begun in 2012, explores the imagined worlds through narrative, character and relationships; *The Magician's Castle* explores the philosophical questions underneath. Ouranos, the 3D gallery, is one location within a much larger imagined universe: an artwork in its own right and an experiment in exhibiting paintings online, but neither the culmination of the work nor needed to experience it. Pages should not all end by sending people there. About lets the visitor meet Ari, In the Studio lets them watch Ari work, and Philosophy lets them think with Ari. These projects inform one another and stay independent, and what comes next is open. Public copy: Australian English, no em dashes, no self-congratulation.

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

`/`, `/artworks`, `/artworks/<id>` (one per work), `/exhibitions`, `/exhibitions/<id>`, `/philosophy`, `/process` (In the Studio), `/about`, `/artist`, `/cv`, `/contact`, `/selection` (paintings a visitor has collected, kept in their browser, to save as a PDF), `/auction` (Imagined Worlds archive), `/magicians-castle` and `/magicians-castle/<chapter>` (the book; its chapters are listed in `src/lib/book.ts`).

Text pages are kept as HTML fragments in `src/content-html/`. About (`about.html`), In the Studio (`process.html`) and Philosophy (`philosophy.html`) are Ari's own text: do not reword them. `castle-ideas.html` is the older outline of the philosophy, which only Ouranos uses (blackboards, star, ponds and waiting screen), and so is `sky-theatre.html`, which was the page called Worlds; `/worlds` now leads to About.

The menu, and the previous and next at the foot of each page, come from one list in `src/lib/pages.ts`.

**Kept for later:** the name Worlds is reserved for a possible illustrated atlas of the imagined universe. Not to be built until Ari asks.
