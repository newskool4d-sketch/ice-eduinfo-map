import { test as base, expect, type Page } from "@playwright/test";

// A minimal valid 1x1 PNG (68 bytes, signature-verified) — stands in for
// every real VWorld WMTS tile response below. Real VWorld tiles are
// publicly reachable with no key validation at the CORS layer (bad keys
// return 200 + an XML ExceptionReport, not a 4xx — see task-C-brief.md's
// "검증된 사실"), but e2e should never depend on the network OR on
// `.env.local`'s real key existing in whatever environment runs this suite.
const PNG_1X1_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
const PNG_1X1 = Buffer.from(PNG_1X1_BASE64, "base64");

/** Where the app asks VWorld for buildings (src/lib/buildings/vworld.ts). */
export const BUILDINGS = "**/api.vworld.kr/req/data**";
/** VWorld's answer to such a question: a script that calls the function named in the address (src/lib/buildings/frame.ts). */
export function buildingsAnswer(address: string, features: object[] = []) {
  const count = String(features.length);
  const response = features.length
    ? { status: "OK", record: { total: count, current: count }, page: { total: "1", current: "1", size: "1000" }, result: { featureCollection: { type: "FeatureCollection", features } } }
    : { status: "NOT_FOUND" };
  return {
    contentType: "application/javascript;charset=UTF-8",
    body: `${new URL(address).searchParams.get("callback")}(${JSON.stringify({ response })})`,
  };
}

/** Stub VWorld so browser tests do not depend on its availability or keys. The route added last is asked first. */
export const test = base.extend<object>({
  page: async ({ page }, use) => {
    await page.route("**/api.vworld.kr/**", (route) =>
      route.fulfill({
        status: 200,
        contentType: "image/png",
        headers: { "access-control-allow-origin": "*" },
        body: PNG_1X1,
      }),
    );
    await page.route(BUILDINGS, (route) => route.fulfill(buildingsAnswer(route.request().url())));
    // Content-Security-Policy (next.config.ts): a violation fails the test that caused
    // it, so a new outside origin or an inline handler cannot ship unnoticed. Chrome
    // reports every violation as a console error naming the directive.
    const cspViolations: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error" && /Content Security Policy/i.test(message.text())) cspViolations.push(message.text().slice(0, 300));
    });
    // Playwright's own fixture-callback convention — this `use` is the
    // fixture-teardown callback (Playwright's `TestFixture` param), not a
    // React hook; eslint-plugin-react-hooks flags it purely because of the
    // name.
    // eslint-disable-next-line react-hooks/rules-of-hooks
    await use(page);
    expect(cspViolations, "Content-Security-Policy violations").toEqual([]);
  },
});

export { expect };

/**
 * Diagnostic screenshot for local runs only. On CI (headless Chromium on
 * swiftshader software GL) a full-page WebGL capture costs ~10 s each —
 * trace analysis of run 35578948946 showed two of them consuming 20–22 s of
 * a test's 30 s budget, which is what actually made select-region flake
 * (not the Escape assertion). CI already keeps `screenshot: "only-on-failure"`
 * and records a trace from the first retry onward (playwright.config.ts
 * `trace: "on-first-retry"`), so nothing is lost there.
 */
export async function docShot(page: Page, name: string): Promise<void> {
  if (process.env.CI) return;
  await page.screenshot({ path: `test-results/${name}.png` });
}

/** Panels/settings now start collapsed to give the thematic map room. */
export async function openPanel(page: Page) {
  await expect(page.locator('[data-map-ready="true"]')).toBeAttached({ timeout: 20000 });
  const opener = page.getByRole("button", { name: /^(학교 찾기|학교·통계)$/ });
  if (await opener.isVisible()) await opener.click();
}
/** Incheon: 큰 글씨 and 화면 밝기 sit behind the "보기 설정" button. */
export async function setViewSettings(page: Page, { large, color }: { large?: boolean; color?: "라이트" | "다크" | "기기 설정" }) {
  const details = page.locator("details.ice-view-settings");
  if (!(await details.evaluate((element) => element.hasAttribute("open")))) await details.locator("summary").click();
  const textSize = page.getByRole("button", { name: "큰 글씨" });
  if (large !== undefined && (await textSize.getAttribute("aria-pressed")) !== String(large)) await textSize.click();
  if (color) await page.getByRole("radio", { name: color }).check();
  await page.keyboard.press("Escape");
  await expect(details).not.toHaveAttribute("open");
}
export async function openMapSettings(page: Page) {
  const summary = page.locator("summary").filter({ hasText: "지도 설정" });
  await expect(summary).toBeVisible();
  if (!(await summary.locator("..").getAttribute("open"))) {
    // Boolean open attributes serialize as an empty string; use DOM presence.
    if (!(await summary.locator("..").evaluate(el => el.hasAttribute("open")))) await summary.click();
  }
}

/**
 * Incheon-only specs: skip on the Jeonbuk profile, but FAIL (not skip) when the
 * run was started for Incheon and the Incheon header is missing — otherwise the
 * CI e2e-incheon job could go green with every test skipped (code review round 3).
 */
export async function requireIncheon(page: Page) {
  // Right after goto the Suspense skeleton (no .ice-header) may still be up, so an
  // immediate count raced: it used to skip Incheon tests at random. Dashboard's
  // <main> only mounts once data is ready, by which time the header is rendered.
  await page.locator("main").first().waitFor({ state: "attached", timeout: 30_000 });
  const present = (await page.locator(".ice-header").count()) > 0;
  if (process.env.NEXT_PUBLIC_EDU_MAP_PROFILE === "incheon") {
    expect(present, "Incheon profile run but .ice-header is missing").toBe(true);
    return;
  }
  test.skip(!present, "Incheon profile only");
}
