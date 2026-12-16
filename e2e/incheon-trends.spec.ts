import { expect, test, requireIncheon } from "./fixtures";

// Code review 2026-11-07 #5: history.json uses the April source-era districts,
// so the four districts drawn on 2026-07-01 have no trend history. The panel
// falls back to province-wide figures and must say so.
test("trends tab explains the fallback for a district drawn on 2026-07-01", async ({ page }) => {
  await page.goto("/?scene=flat&view=trends&region=28125");
  await requireIncheon(page);
  await expect(page.locator('[data-map-ready="true"]')).toBeAttached({ timeout: 20000 });
  await expect(page.getByRole("tab", { name: "추세" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("note").filter({ hasText: "제물포구: 2026년 7월 행정구역 개편으로 새로 정해진 구역" })).toBeVisible();
  await expect(page.locator(".ice-trends-place")).toContainText("인천 전체");
});

test("trends tab shows no fallback note for a district with history", async ({ page }) => {
  await page.goto("/?scene=flat&view=trends&region=28185");
  await requireIncheon(page);
  await expect(page.locator('[data-map-ready="true"]')).toBeAttached({ timeout: 20000 });
  await expect(page.locator(".ice-trends-place")).toContainText("연수구");
  await expect(page.getByText("과거 추세 자료가 없습니다")).toHaveCount(0);
});

// Audit 2026-12-16: the tab was blank when history.json failed, and a slow
// history.json held back the whole map.
test("a failed trend file says so and can be retried without touching the map", async ({ page }) => {
  let fail = true;
  await page.route("**/data/incheon/history.json", (route) => fail ? route.fulfill({ status: 500, body: "" }) : route.continue());
  await page.goto("/?scene=flat&view=trends");
  await requireIncheon(page);
  await expect(page.locator('[data-map-ready="true"]')).toBeAttached({ timeout: 20000 });
  const alert = page.getByRole("tabpanel").getByRole("alert");
  await expect(alert).toContainText("추세 자료를 불러오지 못했습니다");
  fail = false;
  await alert.getByRole("button", { name: "다시 시도" }).click();
  await expect(page.locator(".ice-trends-place")).toContainText("인천 전체");
});

test("the map does not wait for the trend file", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/data/incheon/history.json", async (route) => { await held; await route.continue(); });
  await page.goto("/?scene=flat&view=trends");
  await requireIncheon(page);
  await expect(page.locator('[data-map-ready="true"]')).toBeAttached({ timeout: 20000 });
  await expect(page.getByRole("tabpanel").getByRole("status")).toContainText("추세 자료 불러오는 중");
  release();
  await expect(page.locator(".ice-trends-place")).toContainText("인천 전체");
});
