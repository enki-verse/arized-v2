/* Monday, 7 in the morning in Western Australia: Claude's note for the week, waiting on the desk. */
import { ready } from "../shared/claude.ts";
import { writeWeek } from "../shared/week.ts";
export default async () => { if (ready()) await writeWeek(24_000); return new Response(null, { status: 204 }); };
export const config = { schedule: "0 23 * * 0" };
