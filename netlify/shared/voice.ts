/* A few words from Ari beside a painting. `voice/<painting>` holds the sound; what is known about it travels with it. */
export type Voice = { secs: number; on: boolean; at: number; words: string };
export const WORK = /^[a-z0-9-]{1,240}$/;
export const MOST = 90; // seconds
type Shelf = { list(o: { prefix: string }): Promise<{ blobs: { key: string }[] }>; get(k: string, o: { type: "json" }): Promise<any> };
/** Notes are kept apart from the sound (`about/<painting>`), since words can be longer than what a blob can carry with it. */
export async function voices(store: Shelf): Promise<Record<string, Voice>> {
  const keys = (await store.list({ prefix: "about/" })).blobs.map((b) => b.key);
  return Object.fromEntries((await Promise.all(keys.map(async (k) => [k.slice(6), await store.get(k, { type: "json" })] as const))).filter(([, v]) => v));
}
