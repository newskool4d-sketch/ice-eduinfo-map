import { expect, test, type Page } from "@playwright/test";
import { askInFrame } from "../src/lib/buildings/frame";
import { BUILDINGS, buildingsAnswer } from "./fixtures";

// The buildings come as a script from VWorld that runs in a closed srcdoc frame. Such a
// frame inherits the page's Content-Security-Policy (next.config.ts), and browsers differ
// in details like that. No WebGL is needed here, so Firefox and WebKit run it on CI too
// (playwright.cross-browser.config.ts). Not the shared fixture: it fails a test on any CSP
// report, and here the policy has to stop something.
const ADDRESS = "https://api.vworld.kr/req/data?service=data&key=e2e-test";

/** Runs the app's own function in the page, on a page that needs no map. */
async function ask(page: Page): Promise<string> {
  await page.goto("/about");
  return page.evaluate(`(() => {
    const MOST = 16 * 1024 * 1024;
    const askInFrame = ${askInFrame.toString()};
    return askInFrame(${JSON.stringify(ADDRESS)}, new AbortController().signal).then((text) => text, (error) => "failed: " + error.message);
  })()`);
}

test("VWorld's answer gets through the closed frame under this site's policy", async ({ page }) => {
  await page.route(BUILDINGS, (route) => route.fulfill(buildingsAnswer(route.request().url())));
  expect(JSON.parse(await ask(page))).toEqual({ response: { status: "NOT_FOUND" } });
  await expect(page.locator("iframe")).toHaveCount(0);
});

test("an error page instead of the script is a failure at once", async ({ page }) => {
  await page.route(BUILDINGS, (route) => route.fulfill({ contentType: "text/html", body: "<html>점검 중</html>" }));
  expect(await ask(page)).toBe("failed: VWorld gave no answer");
});

test("the script reaches neither the page nor another server, and is not told which page asks", async ({ page }) => {
  let elsewhere = 0;
  let referer: string | undefined;
  await page.route("https://elsewhere.example/**", (route) => { elsewhere++; return route.fulfill({ headers: { "access-control-allow-origin": "*" }, body: "" }); });
  await page.route(BUILDINGS, async (route) => {
    referer = (await route.request().allHeaders()).referer;
    // After taehyeonglim/jb-edu-map's e2e/city-buildings.spec.ts (MIT).
    await route.fulfill({ contentType: "application/javascript;charset=UTF-8", body: `(() => {
      const out = [], attempt = (name, what) => { try { out.push(what() === false ? name : name + " REACHED"); } catch { out.push(name); } };
      attempt("page", () => parent.document.title);
      attempt("storage", () => localStorage.length);
      attempt("cookies", () => document.cookie.includes("own"));
      attempt("navigation", () => { top.location.href = "about:blank"; });
      attempt("network", () => { const ask = new XMLHttpRequest(); ask.open("GET", "https://elsewhere.example/", false); ask.send(); });
      answer(out);
    })()` });
  });
  await page.goto("/about");
  await page.evaluate(() => { document.cookie = "own=1"; });
  expect(JSON.parse(await ask(page))).toEqual(["page", "storage", "cookies", "navigation", "network"]);
  expect(elsewhere).toBe(0);
  expect(referer).toBeUndefined();
  await expect(page).toHaveURL(/\/about$/);
});
