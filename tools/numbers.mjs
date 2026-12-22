// The counting, against a pretend store with two visitors leaving at once, and with rubbish sent to it. node --experimental-strip-types tools/numbers.mjs
import assert from "node:assert/strict";
import { record, add, addPage } from "../netlify/functions/ouranos-numbers.mts";
const kept = new Map(); let tag = 0; const wait = () => new Promise((r) => setTimeout(r, Math.random() * 6));
const store = {
  async getWithMetadata(k) { await wait(); const v = kept.get(k); return v ? { data: structuredClone(v.data), etag: v.etag } : null; },
  async setJSON(k, data, o) { await wait(); const v = kept.get(k); if (o.onlyIfNew ? v : v?.etag !== o.onlyIfMatch) return { modified: false }; kept.set(k, { data: structuredClone(data), etag: String(++tag) }); return { modified: true }; },
};
const none = () => ({ visits: 0, phones: 0, tours: 0, enquiries: 0, shares: 0, looks: {} });
const ok = await Promise.all(Array.from({ length: 5 }, () => record(store, "d", (old) => add(old ?? none(), { visits: 1, phones: 1, looks: { temple: [1, 12] } }))));
assert.deepEqual(ok, Array(5).fill(true)); assert.deepEqual(kept.get("d").data, { visits: 5, phones: 5, tours: 0, enquiries: 0, shares: 0, looks: { temple: [5, 60] } });
assert.deepEqual(add(none(), { visits: 999, tours: -4, shares: "x", looks: { "<b>": [1, 1], __proto__: [1, 1], constructor: [1, 1e9], a: 3 } }), { ...none(), visits: 1, looks: { constructor: [1, 1800] } });
assert.deepEqual(add(none(), { looks: "no" }), none());
const site = () => ({ views: 0, visits: 0, pages: {}, from: {}, lands: {} }), day = site();
addPage(day, { page: "/artworks/", first: true, from: "l.instagram.com" }, "AU"); addPage(day, { page: "/artworks", first: false, from: "x.com" }, "AU");
addPage(day, { page: "/", first: true, from: "<script>" }, "nowhere"); addPage(day, { page: "javascript:1", first: true }); addPage(day, { page: "/__proto__", first: "yes" });
assert.deepEqual(day, { views: 4, visits: 2, pages: { "/artworks": 2, "/": 1, "/__proto__": 1 }, from: { "instagram.com": 1, "": 1 }, lands: { AU: 1, "": 1 } });
console.log("numbers ok");
