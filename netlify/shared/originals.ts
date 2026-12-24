/*
 * The full-size pictures, one shelf for each painting. The files are in a private bucket behind originals/worker.js;
 * what is on the shelf (names, sizes in pixels) is kept here. The desk signs a pass for each thing a browser may do with one file.
 * This list is private too: it never goes into what is published.
 */
import { createPrivateKey, createPublicKey, generateKeyPairSync, randomBytes, sign } from "node:crypto";
import type { Store } from "@netlify/blobs";
import { slug } from "./site.ts";

/** Where originals/worker.js runs. Left empty, the desk doesn't offer full-size pictures. */
const DOOR = "https://arized-originals.arized.workers.dev";
export const door = () => (process.env.ORIGINALS_AT ?? DOOR).replace(/\/$/, "");

export type Original = { key: string; name: string; bytes: number; w: number; h: number; at: number };
export type Shelf = Record<string, Original[]>;
export const LARGEST = 2e9;
const TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", tif: "image/tiff", tiff: "image/tiff", webp: "image/webp", heic: "image/heic", heif: "image/heif", psd: "image/vnd.adobe.photoshop", psb: "image/vnd.adobe.photoshop", dng: "image/x-adobe-dng", cr2: "image/x-canon-cr2", cr3: "image/x-canon-cr3", nef: "image/x-nikon-nef", arw: "image/x-sony-arw", raf: "image/x-fuji-raf", orf: "image/x-olympus-orf", rw2: "image/x-panasonic-rw2" };
export const ending = (name: string) => /\.([a-z0-9]{2,4})$/i.exec(name)?.[1].toLowerCase() ?? "";
export const usable = (name: string) => ending(name) in TYPES;
/** A new place on a painting's shelf. Nothing is ever put over something else. */
export const place = (work: string, name: string, now = new Date()) => `${work}/${now.toISOString().slice(0, 10).replace(/-/g, "")}-${randomBytes(4).toString("hex")}-${slug(name.replace(/\.[^.]*$/, "")).slice(0, 60) || "picture"}.${ending(name)}`;
export const KEY = /^([a-z0-9-]{1,240})\/\d{8}-[0-9a-f]{8}-[a-z0-9-]{1,60}\.[a-z0-9]{2,4}$/;

/** The desk's own signing key, made the first time it is needed. */
async function signing(store: Store) {
  const have = async () => (await store.get("signing", { type: "text" })) as string | null;
  let pem = await have();
  if (!pem) { await store.set("signing", generateKeyPairSync("ed25519").privateKey.export({ type: "pkcs8", format: "pem" }) as string, { onlyIfNew: true }); pem = (await have())!; }
  return createPrivateKey(pem);
}
export const publicKey = async (store: Store) => createPublicKey(await signing(store)).export({ format: "jwk" }).x!;
/** An address that allows one thing, with one file, for a while. */
export async function pass(store: Store, op: "put" | "get" | "del", key: string, minutes: number, name = "") {
  const body = Buffer.from(JSON.stringify({ op, key, until: Date.now() + minutes * 6e4, name, type: TYPES[ending(key)] })).toString("base64url");
  return `${door()}/${key}?pass=${body}.${sign(null, Buffer.from(body), await signing(store)).toString("base64url")}`;
}

/** When Ari last put a backup somewhere safe, and every picture that has ever been in one. */
export type Backup = { at: number; keys: string[] };
export const backup = async (store: Store): Promise<Backup> => (await store.get("backup", { type: "json" })) ?? { at: 0, keys: [] };

export const shelf = async (store: Store): Promise<Shelf> => (await store.get("shelf", { type: "json" })) ?? {};
/** Change what is on one painting's shelf, taking in what another device may have saved at the same moment. */
export async function restock(store: Store, work: string, how: (list: Original[]) => Original[]): Promise<Original[]> {
  for (let i = 0; i < 6; i++) {
    const old = await store.getWithMetadata("shelf", { type: "json" }), all: Shelf = { ...(old?.data as Shelf | undefined) }, list = how(all[work] ?? []);
    if (list.length) all[work] = list; else delete all[work];
    if ((await store.setJSON("shelf", all, old?.etag ? { onlyIfMatch: old.etag } : { onlyIfNew: true })).modified) return list;
  }
  throw "That was not saved. Please try again.";
}
