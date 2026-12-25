import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";

/**
 * The closed frame that brings the buildings, in the engines of Safari and Firefox.
 * CI runs it as its own job (closed-frame); locally it needs
 * `npx playwright install firefox webkit` first.
 */
export default defineConfig({
  ...base,
  testMatch: "closed-frame.spec.ts",
  projects: [
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["iPhone 15"] } },
  ],
});
