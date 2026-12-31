/* What the page hands to the cloister, the studio and the sky theatre. By itself, so that the page can be built without the 3D. */
/** Pictures are for a phone, then for a computer; sizes in metres. */
export type PlaceData = { years: { id: string; name: string; year: string; place: string; img: string[] }[]; canvas: { img: string[]; w: number; h: number }; worlds: string[][] };
/** The parts of In the Studio (/process), in the order in which they hang in the studio. */
export const NOTES: [id: string, name: string][] = [["envisioning", "Envisioning"], ["drawing", "Learning to draw"], ["constructing", "Constructing a picture"], ["colours", "Four colours"], ["surface", "The surface of a painting"], ["several", "Several paintings at once"], ["story", "Where the story comes from"]];
