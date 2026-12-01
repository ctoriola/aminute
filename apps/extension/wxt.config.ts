import { defineConfig } from "wxt";
import { APP_NAME } from "@aminute/shared";

// See https://wxt.dev/api/reference/wxt/interfaces/inlineconfig.html
export default defineConfig({
  modules: ["@wxt-dev/module-react"],
  manifest: {
    name: APP_NAME,
    description:
      "Record online and in-person meetings, then get minutes, highlights and action points.",
  },
});
