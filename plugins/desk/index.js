/*
 * Before each build: fetch what Ari has published from the desk (changes to paintings, exhibitions and the sale) and
 * the exhibition now hanging in Ouranos, and leave them in src/data/desk.json for src/lib/data.ts.
 * If they can't be read the build stops, so the site that is up stays up rather than losing the changes.
 */
import { writeFile } from "node:fs/promises";
import { getStore } from "@netlify/blobs";

export const onPreBuild = async ({ utils }) => {
  try {
    const store = getStore("site"), keys = async (prefix) => (await store.list({ prefix })).blobs.map((b) => b.key).sort();
    const newest = (await keys("publish/")).at(-1), edits = newest ? await store.get(newest, { type: "json" }) : null;
    if (newest && !edits) throw new Error(`${newest} could not be read`);
    const hangs = await Promise.all((await keys("hang/")).map(async (k) => ({ id: k.slice(5), ...(await store.get(k, { type: "json" })) }))), now = Date.now();
    const hang = hangs.filter((h) => h.plan && h.opens !== null && h.opens <= now).sort((a, b) => b.opens - a.opens)[0] ?? null;
    await writeFile("src/data/desk.json", JSON.stringify({ published: newest ? Number(newest.slice(8)) : 0, edits, hang }));
    console.log(newest ? `Desk: taking in ${newest}` : "Desk: nothing published yet", hang ? `· hanging: ${hang.id}` : "");
  } catch (error) {
    utils.build.failBuild("The changes from the desk could not be read", { error });
  }
};
