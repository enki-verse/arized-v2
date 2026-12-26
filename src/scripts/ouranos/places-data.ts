/* What the page hands to the cloister, the studio and the sky theatre. By itself, so that the page can be built without the 3D. */
/** Pictures are for a phone, then for a computer; sizes in metres. */
export type PlaceData = { years: { id: string; name: string; year: string; place: string; img: string[] }[]; canvas: { img: string[]; w: number; h: number }; worlds: string[][] };
/** The parts of the Process page, in the order in which they hang in the studio. */
export const NOTES: [id: string, name: string][] = [["visionary", "Envisioning"], ["materials", "Materials"], ["technique", "Technique"], ["flow", "Flow"], ["symbolic", "Symbolic Language"], ["evolution", "Education"], ["meaning", "Paintings as Meaning-Generating Machines"]];
