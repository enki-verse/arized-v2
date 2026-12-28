/*
 * What appears in Vatel's library once the whole star is lit: a painting or drawing of Ari's that has never been shown, with a few words.
 * Until Ari chooses one, a sign asks the visitor to subscribe.
 */
export const UNSEEN: { picture: string | null; w: number; h: number; words: string[] } = {
  /** The picture, under public/, once Ari has chosen it; its size in metres as it should seem. */
  picture: null, w: 1.45, h: 1.45,
  /** Ari's message beneath the picture, a line to an entry. */
  words: [],
};
/** The sign that stands there while there is no picture. */
export const SIGN = { title: "Subscribe", words: ["and I will let you know", "when there is more world", "to explore"], by: "Ari" };
