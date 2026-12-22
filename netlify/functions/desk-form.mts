/* Every verified form on the site also lands on the studio desk. Netlify keeps its own copy and sends the email. */
import { getStore } from "@netlify/blobs";
import { file } from "../shared/desk.ts";

export default {
  async formSubmitted(event: { data: Record<string, string> }) {
    const store = getStore("desk");
    await Promise.all(file(event.data).map(({ key, value }) => store.setJSON(key, value)));
  },
};
