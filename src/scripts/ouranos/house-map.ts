/* Where the house on the hill stands and how the great room in it is laid out: numbers only, for all who need them. */
/** The house on the hill, turned to face the stairs that climb to it. */
export const HOUSE = { x: -50, z: -200, y: 24, r: 22, turn: Math.atan2(15.5, 16.5) };
/** The house stands on five rings of steps. */
export const HOUSE_STEPS = { n: 5, up: 0.17, from: HOUSE.r, run: 0.42 };
/**
 * The great room inside the house, in metres from its middle; angles go round from the front door (0), towards +x of the house.
 * `wall`: the room's flat sides. Behind them, in the thickness of the house, a stair climbs from `foot` to `head`, and from there a balcony
 * runs on round to `end`, over the door. Stair and balcony never lie above anything that can be walked on, so every place has one floor.
 */
export const GREAT = { wall: 11.7, sides: 14, stair: [12.35, 14.2], from: 0.332, foot: 0.55, head: 1.876, end: 6.09, floor: 0.85, balcony: 10.56, door: 1.65 } as const;
export const inHouse = (x: number, z: number) => { const a = x - HOUSE.x, b = z - HOUSE.z, c = Math.cos(HOUSE.turn), s = Math.sin(HOUSE.turn); return [a * c - b * s, a * s + b * c] as const; };
/** How bright the light in the great room looks once the eye has settled: white walls hold their shade, and it stays soft under the dome. */
export const EYE = "(2.4 / sqrt(max(dot(irradiance, vec3(0.333)), 0.09)))";
/** Recess: how wide, how tall for a tree, how tall for a painting, how far above the floor, how deep. */
export const RECESS = { w: 3.4, h: 6.2, low: 4.5, y: 0.35, d: 0.4 };
/** The sides that hold paintings, in the order one meets them going round from the door. */
export const HOUSE_SIDES = [3, 5, 7, 9, 11, 13];
/** And the sides with a small tree in a trough. In the recess of the one that is left hangs a large blackboard. */
export const HOUSE_TREES = [2, 4, 6, 8, 10];
/** A place on one of the room's sides, in the house's own directions: x along the wall, and the way it faces. */
export const onSide = (k: number, x = 0, off = 0) => { const a = (k * Math.PI * 2) / GREAT.sides, r = GREAT.wall + RECESS.d - 0.03 - off; return { x: Math.sin(a) * r - Math.cos(a) * x, z: Math.cos(a) * r + Math.sin(a) * x, turn: a + Math.PI }; };

/**
 * The two wings, one room each. Their own directions: u outward from the drum, v towards the front. x, z: the middle in the house's directions.
 * `front` and `back`: where the long walls run into the drum. `door`: the arch that opens on the terrace.
 */
export const WING = { x: 22.2, z: -2.6, tilt: 0.16, end: 6.5, half: 4, thick: 0.5, front: -6.6, back: -9.9, top: 6.3, door: { u: -2.7, w: 2, h: 3.6 } } as const;
/** From a wing's own directions to the house's. `e` is 1 for the wing on the house's +x side, -1 for the other. */
export const fromWing = (e: number, u: number, v: number) => { const c = Math.cos(WING.tilt), s = Math.sin(WING.tilt); return [e * (WING.x + u * c - v * s), WING.z + u * s + v * c] as const; };
/** And back: which wing, u and v. Takes the house's directions. */
export const toWing = (lx: number, lz: number) => { const e = lx < 0 ? -1 : 1, c = Math.cos(WING.tilt), s = Math.sin(WING.tilt), a = e * lx - WING.x, b = lz - WING.z; return [e, a * c + b * s, b * c - a * s] as const; };
/** Metres outside a wing's walls, negative inside them. */
export const offWing = (x: number, z: number) => { const [, u, v] = toWing(...inHouse(x, z)); return Math.max(Math.abs(v) - WING.half, u - WING.end, -9 - u); };
/** The seven ideas, in the order of the star's points in the library. */
export const IDEAS = ["ground", "castle", "magician", "theatre", "avatars", "transformation", "imagination"];
/** The blackboards. `idea`: which part of the philosophy. In a wing: the middle of the board, along the back wall or (`end`) on the end wall. */
export const BOARD = { w: 3.3, h: 2, y: 0.98 };
export const BOARDS: { idea: string; e: number; u: number; v: number; end?: boolean }[] = [
  { idea: "reality", e: 1, u: -4.75, v: -3.5 }, { idea: "ground", e: 1, u: -0.85, v: -3.5 }, { idea: "castle", e: 1, u: 3.05, v: -3.5 }, { idea: "magician", e: 1, u: 6, v: -0.9, end: true },
  { idea: "theatre", e: -1, u: 6, v: -0.9, end: true }, { idea: "avatars", e: -1, u: 3.05, v: -3.5 }, { idea: "transformation", e: -1, u: -0.85, v: -3.5 }, { idea: "imagination", e: -1, u: -4.75, v: -3.5 },
];
/** One more in the great room, as tall as a door and wider, in the second recess to the right of the way in: which side, and its size. `y` is its foot above the floor. */
export const GREAT_BOARD = { idea: "bridge", k: 12, w: 2.9, h: 3.5, y: 0.74 };
