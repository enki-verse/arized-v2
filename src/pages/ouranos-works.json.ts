/** Every painting that can hang in Ouranos. Fetched only when the exhibition has changed since the site was built. */
import { packs } from "../lib/ouranos";
export const GET = () => Response.json(packs);
