/* Gathers the week from the desk's stores, has the note written, and keeps it. */
import { getStore } from "@netlify/blobs";
import { weekNote, type Note } from "./claude.ts";
import { numbers, today } from "./numbers.ts";

export async function writeWeek(timeout: number): Promise<Note & { key: string }> {
  const desk = getStore({ name: "desk", consistency: "strong" }), keys = (await desk.list({ prefix: "enquiry/" })).blobs.map((b) => b.key).sort().reverse().slice(0, 40);
  const [counted, edits, enquiries] = await Promise.all([numbers(getStore("ouranos-numbers")), getStore({ name: "site", consistency: "strong" }).get("edits", { type: "json" }), Promise.all(keys.map((k) => desk.get(k, { type: "json" })))]);
  const text = await weekNote({ ...counted, edits, enquiries: enquiries.filter(Boolean), from: today(7), before: today(14) }, timeout), note: Note = { at: Date.now(), text }, key = `note/${note.at}`;
  await desk.setJSON(key, note);
  return { key, ...note };
}
