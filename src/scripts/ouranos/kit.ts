/* What the first island lends to whatever is built later: its materials, its plants and the way it lays stone. */
import type * as THREE from "three";
import type { Ground } from "./baked";
import type { Edge } from "./mason";

type Height = (x: number, z: number) => number;
export type Kit = {
  scene: THREE.Scene;
  /** A computer's version, with more of everything, rather than a phone's. */
  fancy: boolean;
  sun: THREE.Vector3;
  segs: { ax: number; az: number; bx: number; bz: number; r: number }[];
  circs: { x: number; z: number; r: number }[];
  /** Doors: in the way only while they are shut, and never to someone finding a way. */
  gates: { ax: number; az: number; bx: number; bz: number; r: number; shut: boolean }[];
  mats: Record<"marble" | "stone" | "gold" | "whitewash" | "wall" | "rock", THREE.MeshStandardMaterial>;
  dice: (seed: number) => () => number;
  nm: <T extends THREE.Material>(name: string, m: T) => T;
  surface: (m: THREE.MeshStandardMaterial, kind: "marble" | "plaster" | "rock" | "ground") => THREE.MeshStandardMaterial;
  scan: (name: string, color?: boolean) => THREE.Texture;
  picture: (size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, fine?: boolean) => THREE.CanvasTexture;
  shadowed: <T extends THREE.Object3D>(o: T) => T;
  pierced: (ri: number, ro: number, h: number, n: number, w: number, wh: number, y0: number) => { outer: THREE.BufferGeometry; inner: THREE.BufferGeometry };
  arched: (w: number, h: number, depth: number, ow: number, oh: number, band?: number) => THREE.BufferGeometry;
  wallWith: (w: number, h: number, thick: number, holes: [number, number, number, number][]) => THREE.BufferGeometry;
  mason: (height: Height, rnd: () => number, skip: (x: number, z: number) => boolean, edges?: Edge[]) => {
    SW: number; SD: number; ms: THREE.Matrix4[]; cs: THREE.Color[]; cut: { pos: number[]; nor: number[]; uv: number[]; col: number[] };
    lay: (x: number, z: number, turn: number, w: number, d: number, sink?: number, fill?: boolean, more?: Edge[]) => void; round: (cx: number, cz: number, r0: number, r1: number) => void;
  };
  paving: (ms: THREE.Matrix4[], cs: THREE.Color[], cut: { pos: number[]; nor: number[]; uv: number[]; col: number[] }, on?: Ground) => THREE.Mesh[];
  /** Sow grass over a field a little in each frame; the answer thins it as the visitor moves. */
  grass: (field: { on: Ground; rnd: () => number; reach: number; edge: Height; height: Height; bare: (x: number, z: number) => boolean; tall: Height; gone: number; tint?: (x: number, z: number, c: THREE.Color) => void }) => Promise<(cam: THREE.Vector3) => void>;
  flowers: (count: number, meadow: { on: Ground; rnd: () => number; spot: () => readonly [number, number]; height: Height; drift: (x: number, z: number) => boolean; one: (x: number, z: number) => boolean }) => unknown;
  /** Plant more of the trees that the island already has. */
  grow: (trees: Partial<Record<"olive" | "fig" | "pine" | "laurel", THREE.Matrix4[]>>) => void;
  /** Plant the violet trees, which grow only on the second land. */
  blossom: (ms: THREE.Matrix4[]) => Promise<void>;
  /** Plant the weeping willow by the pond. */
  willow: (ms: THREE.Matrix4[]) => Promise<void>;
  /** Plant the cedars of the cloister. */
  cedar: (ms: THREE.Matrix4[]) => Promise<void>;
  /** Make small plants sway in the wind: how far, at what height. */
  sway: (m: THREE.MeshStandardMaterial, amount: number, height: number) => THREE.MeshStandardMaterial;
  /** Whether the visitor asked for less movement. */
  calm: () => boolean;
  /** Wait for a frame between two large pieces of work; on a phone, long enough to let go of what is held twice. */
  rest: (ms?: number) => Promise<void>;
  /** The pictures on every surface asked for so far have come, or have had a fair time to: until then those surfaces show black. */
  pictures: () => Promise<unknown>;
  /** Do a large piece of work: at once on a computer; on a phone after any other that was begun, so that it never holds the makings of two. A job never waits for another inside it. */
  alone: <T>(job: () => Promise<T>) => Promise<T>;
  /** Scanned boulders at these places. */
  boulders: (ms: THREE.Matrix4[], cs: THREE.Color[]) => Promise<unknown>;
  /** The first island's ground, for the model of it in the library. */
  homeGround: Height;
  /** A picture of everything around a point, for glass and water: taken once, without what moves. */
  around: (centre: THREE.Vector3, size: number) => THREE.CubeTexture;
  /** Draw the sun's shadows again, once something that throws one has come or gone. */
  reshade: () => void;
  /** Where things grow, for the light bake. */
  planted: Record<string, THREE.Matrix4[]>;
};
