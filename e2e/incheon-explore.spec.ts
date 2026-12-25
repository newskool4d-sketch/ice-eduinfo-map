import { readFile } from "node:fs/promises";
import type { WebMercatorViewport } from "@deck.gl/core";
import type { Page } from "@playwright/test";
import { parseCsv } from "../scripts/pipeline/lib/csv";
import { BUILDINGS, buildingsAnswer, expect, requireIncheon, test } from "./fixtures";

// Improvements of 2026-12-25 (docs/planning/incheon-v1/29 §12): visible map tooltips,
// a search that a link and Back keep, CSV files, and buildings asked for by the browser.
const SCHOOL_ID = "kedi:233021302"; // 인천신정초등학교, Songdo (inside building coverage)

async function open(page: Page, address: string) {
  await page.goto(address);
  await requireIncheon(page);
  await expect(page.locator('[data-labels-ready="true"]')).toBeAttached({ timeout: 20000 });
}
const count = (page: Page) => page.getByTestId("school-result-count");
/** Whether every building tile on the screen has arrived. */
const buildingsLoaded = (page: Page) => page.evaluate(() => {
  const layers = (window.__jbmap!.deck.props.layers as unknown as { id: string; isLoaded: boolean }[]).flat().filter((layer) => layer?.id?.startsWith("buildings-"));
  return layers.length > 0 && layers.every((layer) => layer.isLoaded);
});
const search = (page: Page) => page.getByRole("searchbox", { name: "학교명 검색" });

/** School dots on the screen that nothing covers, with their place in the window. */
const visibleSchools = (page: Page) => page.evaluate(() => {
  type Dot = { name: string; lng: number; lat: number };
  const deck = window.__jbmap!.deck;
  const viewport = deck.getViewports()[0] as WebMercatorViewport;
  const layer = (deck.props.layers as unknown as { id: string; props: { data: Dot[] } }[]).flat().find((one) => one?.id === "schools")!;
  const box = document.getElementById("school-map")!.getBoundingClientRect();
  return layer.props.data.flatMap(({ name, lng, lat }) => {
    const [x, y] = viewport.project([lng, lat]);
    const at = { name, x: box.left + x, y: box.top + y };
    return document.elementFromPoint(at.x, at.y)?.id === "deckgl-overlay" ? [at] : [];
  });
});

test("the tooltip of a school opens inside the map, wherever the school is", async ({ page }) => {
  await open(page, "/?scene=flat&region=28185");
  const tooltip = page.locator(".deck-tooltip");
  const map = (await page.locator("#school-map").boundingBox())!;
  const dots = await visibleSchools(page);
  expect(dots.length).toBeGreaterThan(0);
  const outermost = [
    dots.reduce((a, b) => (b.x > a.x ? b : a)), dots.reduce((a, b) => (b.x < a.x ? b : a)),
    dots.reduce((a, b) => (b.y > a.y ? b : a)), dots.reduce((a, b) => (b.y < a.y ? b : a)),
  ];
  for (const dot of outermost) {
    await page.mouse.move(dot.x - 2, dot.y - 2);
    await page.mouse.move(dot.x, dot.y);
    await expect(tooltip).toContainText(/학생 [\d,]+명 · \d+학급/);
    await expect(tooltip).toContainText("연수구");
    await expect(tooltip).toBeInViewport({ ratio: 1 });
    const card = (await tooltip.boundingBox())!;
    expect(card.x).toBeGreaterThanOrEqual(map.x);
    expect(card.y).toBeGreaterThanOrEqual(map.y);
    expect(card.x + card.width).toBeLessThanOrEqual(map.x + map.width + 0.5);
    expect(card.y + card.height).toBeLessThanOrEqual(map.y + map.height + 0.5);
  }
  // Pinning deck.gl's widget box must leave its buttons where they were, and usable.
  const zoomIn = page.getByRole("button", { name: "확대", exact: true });
  const button = (await zoomIn.boundingBox())!;
  expect(button.y + button.height).toBeLessThanOrEqual(map.y + map.height);
  const zoom = () => page.evaluate(() => window.__jbmap!.deck.getViewports()[0].zoom);
  const before = await zoom();
  await zoomIn.click();
  await expect.poll(zoom).toBeGreaterThan(before + 0.5);
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test("a tap leaves no tooltip standing", async ({ page }) => {
    await open(page, "/?scene=flat&region=28185");
    const [dot] = await visibleSchools(page);
    if (dot) await page.touchscreen.tap(dot.x, dot.y);
    await page.waitForTimeout(500);
    await expect(page.locator(".deck-tooltip")).toBeHidden();
  });
});

test("a search is part of the address: a refresh, a school picked right after typing and Back all keep it", async ({ page }) => {
  await open(page, "/?scene=flat");
  await search(page).fill("신정");
  await expect(count(page)).toContainText("검색 결과 2개");
  await page.getByRole("group", { name: "학교급 필터" }).getByRole("button", { name: "초", exact: true }).click();
  await expect(count(page)).toContainText("검색 결과 1개");
  await expect(page).toHaveURL((url) => url.searchParams.get("q") === "신정" && url.searchParams.get("schoolLevel") === "elem");
  await page.reload();
  await expect(count(page)).toContainText("검색 결과 1개");
  await expect(search(page)).toHaveValue("신정");

  // The click comes while the last letters are still on their way to the address.
  await search(page).fill("인천신정초");
  await page.getByRole("list", { name: "학교 목록" }).getByRole("button").first().click();
  await expect(page).toHaveURL((url) => url.searchParams.get("school") === SCHOOL_ID);
  await page.goBack();
  await expect(page).toHaveURL((url) => url.searchParams.get("school") === null && url.searchParams.get("q") === "인천신정초");
  await expect(search(page)).toHaveValue("인천신정초");

  await page.getByRole("button", { name: "초기화" }).click();
  await expect(count(page)).toContainText("검색 결과 562개");
  await expect(page).not.toHaveURL(/[?&](q|schoolLevel)=/);
  await page.goBack();
  await expect(count(page)).toContainText("검색 결과 1개");
});

test("schools are found by first consonants and short names", async ({ page }) => {
  await open(page, "/?scene=flat");
  const names = page.getByRole("list", { name: "학교 목록" }).getByRole("button");
  await search(page).fill("인천여고");
  await expect(names).toHaveCount(1);
  await expect(names.first()).toContainText("인천여자고등학교");
  await search(page).fill("ㅇㅊㅅㅈㅊ");
  await expect(names.filter({ hasText: "인천신정초등학교" })).toHaveCount(1);
  expect(await names.count()).toBeLessThan(20);
});

test("the list and the comparison are saved as CSV with their date and conditions", async ({ page }) => {
  await open(page, "/?scene=flat&region=28185&schoolLevel=high");
  const total = Number(/검색 결과 (\d+)개/.exec((await count(page).textContent())!)![1]);
  const save = async (name: string) => {
    const started = page.waitForEvent("download");
    await page.getByRole("button", { name }).click();
    const file = await started;
    const [head, ...rows] = parseCsv(await readFile(await file.path(), "utf8"));
    return { name: file.suggestedFilename(), rows: rows.map((cells) => Object.fromEntries(head.map((title, i) => [title, cells[i]]))) };
  };
  const schools = await save("목록 CSV 저장");
  expect(schools.name).toBe("인천_학교목록_2026-04-01.csv");
  expect(schools.rows).toHaveLength(total);
  expect(schools.rows.every((row) => row["군·구"] === "연수구" && row["학교급"] === "고등학교" && row["적용 조건"] === "고등학교 · 연수구")).toBe(true);

  await page.getByRole("tab", { name: "지역 비교" }).click();
  const districts = await save("전체 지표 비교표 CSV 저장");
  expect(districts.name).toBe("인천_군구비교_2026-04-01.csv");
  expect(districts.rows).toHaveLength(12);
  expect(districts.rows.find((row) => row["군·구"] === "연수구")).toMatchObject({ "학생수(명)": "51679", "통계 기준일": "2026-04-01" });
});

test("the visitor's browser gets the buildings from VWorld, in a closed frame and without our server", async ({ page }) => {
  const asked: URL[] = [];
  const ours: string[] = [];
  page.on("request", (request) => { if (request.url().includes("/api/buildings/")) ours.push(request.url()); });
  await page.route(BUILDINGS, (route) => {
    const address = route.request().url();
    asked.push(new URL(address));
    return route.fulfill(buildingsAnswer(address, [{
      type: "Feature", id: "demo", properties: { height: "18", grnd_flr: "6" },
      geometry: { type: "Polygon", coordinates: [[[126.646, 37.402], [126.647, 37.402], [126.647, 37.403], [126.646, 37.403], [126.646, 37.402]]] },
    }]));
  });
  await open(page, `/?scene=city&school=${encodeURIComponent(SCHOOL_ID)}`);
  await expect(page.getByText(/건물 조회:/)).toBeVisible({ timeout: 20000 });
  await expect(page.getByText(/일부 건물 정보를 불러오지 못했습니다/)).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => {
    const deck = window.__jbmap!.deck as unknown as { layerManager: { getLayers: () => { id: string }[] } };
    return deck.layerManager.getLayers().filter((layer) => layer.id.endsWith("-volume")).length;
  })).toBeGreaterThan(0);
  expect(asked.length).toBeGreaterThan(0);
  expect(asked[0].searchParams.get("callback")).toBe("answer");
  expect(asked[0].searchParams.get("domain")).toBe("https://ice-eduinfo-map.vercel.app");
  expect(ours).toEqual([]);
  await expect(page.locator("iframe")).toHaveCount(0);
});

test("buildings that fail can be asked for again, and only those", async ({ page }) => {
  let fail = true;
  let asked = 0;
  await page.route(BUILDINGS, (route) => { asked++; return fail ? route.fulfill({ status: 502 }) : route.fulfill(buildingsAnswer(route.request().url())); });
  await open(page, `/?scene=city&school=${encodeURIComponent(SCHOOL_ID)}`);
  const problem = page.getByText(/일부 건물 정보를 불러오지 못했습니다/);
  await expect(problem).toBeVisible({ timeout: 20000 });
  fail = false;
  await page.getByRole("button", { name: "재시도", exact: true }).click();
  await expect(problem).toHaveCount(0);
  await expect(page.getByText(/건물 조회:/)).toBeVisible();
  // What has arrived stays: another look at the same place asks nothing.
  await expect.poll(() => buildingsLoaded(page)).toBe(true);
  const settled = asked;
  await page.getByText("지도 설정", { exact: true }).click();
  await page.getByRole("radio", { name: "평면", exact: true }).click();
  await page.getByRole("radio", { name: "입체 현황판" }).click();
  await expect(page.getByText(/건물 조회:/)).toBeVisible();
  await expect.poll(() => buildingsLoaded(page)).toBe(true);
  expect(asked).toBe(settled);
});
