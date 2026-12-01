import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

export default defineConfig({
  ...base,
  testMatch: "meta-pixel-payment.spec.ts",
  workers: 1,
  use: { ...base.use, baseURL: "http://localhost:2001" },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:2001",
    reuseExistingServer: !process.env.CI,
  },
});
