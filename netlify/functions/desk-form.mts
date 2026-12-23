/* Every verified form on the site also lands on the studio desk. Netlify keeps its own copy and sends the email. New people on the letters list get the welcome, once Ari has switched it on. */
import { getStore } from "@netlify/blobs";
import { file, type Letter } from "../shared/desk.ts";
import { isEmail } from "../shared/letters.ts";
import { canMail, greet, join, settings } from "../shared/list.ts";

export default {
  async formSubmitted(event: { data: Record<string, string> }) {
    const store = getStore({ name: "desk", consistency: "strong" });
    await Promise.all(file(event.data).map(async ({ key, value }) => {
      if (!key.startsWith("letter/")) { await store.setJSON(key, value); return; }
      if (!isEmail(value.email)) return;
      const p = await join(store, key, value as Letter), { welcome } = await settings(store);
      if (p && welcome.on && canMail()) await greet(store, p, welcome);
    }));
  },
};
