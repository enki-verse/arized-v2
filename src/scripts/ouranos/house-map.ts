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
/** And the sides with a small tree in a trough. */
export const HOUSE_TREES = [2, 4, 6, 8, 10, 12];
/** A place on one of the room's sides, in the house's own directions: x along the wall, and the way it faces. */
export const onSide = (k: number, x = 0, off = 0) => { const a = (k * Math.PI * 2) / GREAT.sides, r = GREAT.wall + RECESS.d - 0.03 - off; return { x: Math.sin(a) * r - Math.cos(a) * x, z: Math.cos(a) * r + Math.sin(a) * x, turn: a + Math.PI }; };
