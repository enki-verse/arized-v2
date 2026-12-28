/*
 * What appears in Vatel's library once the whole star is lit: a painting or drawing of Ari's that has never been shown, and a few words
 * from him. Until he chooses them, a marked stand-in shows where they will be.
 */
export const UNSEEN: { picture: string | null; w: number; h: number; words: string[]; placeholder: boolean } = {
  /** The picture, under public/, once Ari has chosen it; its size in metres as it should seem. */
  picture: null, w: 1.25, h: 1.6,
  /** His message, a line to an entry. */
  words: ["Placeholder: Ari's short message will be here."],
  placeholder: true,
};
