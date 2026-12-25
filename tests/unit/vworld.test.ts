import { describe, expect, it, vi } from "vitest";
import { buildingSource, fetchBuildingTile, type Ask } from "@/lib/buildings/vworld";
import { buildingCoverage, tileBounds } from "@/lib/buildings/tiles";
import { makeBuildingLayer } from "@/components/map/layers/buildingLayer";
import { PROFILES } from "@/lib/profiles";

// After taehyeonglim/jb-edu-map's tests/unit/buildings.test.ts (MIT).
const row = (id: number) => ({ type: "Feature", id, geometry: { type: "Polygon", coordinates: [[[127, 35], [127.001, 35], [127, 35.001], [127, 35]]] }, properties: { height: "0", grnd_flr: "2" } });
const page = (current = 1, total = 1, pages = 1, rows = [row(current)]) => JSON.stringify({ response: { status: "OK", record: { total, current: rows.length }, page: { current, total: pages }, result: { featureCollection: { features: rows } } } });
const { minX: x, minY: y } = buildingCoverage(PROFILES.incheon)!.range;
/** VWorld, giving these answers one after the other. */
const vworld = (...answers: string[]) => { const ask = vi.fn<Ask>(); for (const answer of answers) ask.mockResolvedValueOnce(answer); return ask; };
const from = (ask: Ask) => ({ key: "public-key", domain: "https://map.example", ask });
const untilAborted = () => vi.fn<Ask>((_address, signal) => new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(signal.reason))));

describe("a building tile, asked for by the browser", () => {
  it("names the tile, the public key, the address it is registered for and only what the map draws", async () => {
    const ask = vworld(page());
    await fetchBuildingTile(x, y, from(ask));
    const address = new URL(ask.mock.calls[0][0]);
    expect(address.origin + address.pathname).toBe("https://api.vworld.kr/req/data");
    expect(Object.fromEntries(address.searchParams)).toEqual({
      service: "data", request: "GetFeature", version: "2.0", data: "LT_C_BLDGINFO", format: "json", crs: "EPSG:4326",
      size: "1000", page: "1", columns: "grnd_flr,height", geomFilter: `BOX(${tileBounds(x, y).join(",")})`,
      key: "public-key", domain: "https://map.example",
    });
  });

  it("reads all pages and keeps the shapes", async () => {
    const ask = vworld(page(1, 2, 2), page(2, 2, 2));
    const tile = await fetchBuildingTile(x, y, from(ask));
    expect(ask.mock.calls.map(([address]) => new URL(address).searchParams.get("page"))).toEqual(["1", "2"]);
    expect(tile.features.map((feature) => feature.geometry)).toEqual([row(1).geometry, row(2).geometry]);
    expect(tile.metadata.complete).toBe(true);
    expect(tile.byteLength).toBe((page(1, 2, 2).length + page(2, 2, 2).length) * 4);
  });

  it.each([
    ["fewer buildings than announced", [page(1, 2, 1)]],
    ["more pages than one tile may take", [page(1, 9000, 9)]],
    ["the same page twice", [page(1, 2, 2), page(1, 2, 2)]],
    ["a refusal", [JSON.stringify({ response: { status: "ERROR", error: { code: "INCORRECT_KEY" } } })]],
    ["a building without a shape", [page(1, 1, 1, [{ ...row(1), geometry: null as never }])]],
    ["something else", [JSON.stringify("busy")]],
    ["nothing", ["null"]],
    ["half an answer", ['{"response": {']],
  ])("shows no tile after %s", async (_what, answers) => {
    await expect(fetchBuildingTile(x, y, from(vworld(...answers)))).rejects.toThrow();
  });

  it("is complete and empty where VWorld has no buildings", async () => {
    const tile = await fetchBuildingTile(x, y, from(vworld(JSON.stringify({ response: { status: "NOT_FOUND" } }))));
    expect(tile).toMatchObject({ features: [], metadata: { complete: true } });
  });

  it("gives up at the deadline, and at once when the tile leaves the screen", async () => {
    await expect(fetchBuildingTile(x, y, { ...from(untilAborted()), timeoutMs: 10 })).rejects.toThrow("VWorld took too long");
    const left = new AbortController();
    const tile = fetchBuildingTile(x, y, { ...from(untilAborted()), signal: left.signal });
    left.abort(new Error("gone"));
    await expect(tile).rejects.toThrow("gone");
    const ask = vworld(page());
    await expect(fetchBuildingTile(x, y, { ...from(ask), signal: AbortSignal.abort(new Error("gone")) })).rejects.toThrow("gone");
    expect(ask).not.toHaveBeenCalled();
  });
});

describe("tiles that have arrived", () => {
  const room = { tiles: 3, bytes: Infinity };
  it("are not asked for again, but failed ones are", async () => {
    const ask = vworld("null", page());
    const load = buildingSource(from(ask));
    await expect(load(x, y, room)).rejects.toThrow();
    const tile = await load(x, y, room);
    expect(await load(x, y, room)).toBe(tile);
    expect(ask).toHaveBeenCalledTimes(2);
  });

  it("make room by number and by size, the longest unused first", async () => {
    const ask = vi.fn<Ask>(async () => page());
    const byNumber = buildingSource(from(ask));
    for (const column of [0, 1, 2, 0, 3]) await byNumber(x + column, y, room);
    ask.mockClear();
    for (const column of [0, 2, 3]) await byNumber(x + column, y, room);
    expect(ask).not.toHaveBeenCalled();
    await byNumber(x + 1, y, room);
    expect(ask).toHaveBeenCalledTimes(1);

    const bySize = buildingSource(from(ask));
    const two = { tiles: 99, bytes: page().length * 4 * 2 };
    for (const column of [0, 1, 2]) await bySize(x + column, y, two);
    ask.mockClear();
    for (const column of [1, 2]) await bySize(x + column, y, two);
    expect(ask).not.toHaveBeenCalled();
    await bySize(x, y, two);
    expect(ask).toHaveBeenCalledTimes(1);
  });
});

it("the layer takes its tiles from the source and reports how that went, except for tiles off the screen", async () => {
  const tile = { type: "FeatureCollection", features: [], metadata: { fetchedAt: "2026-12-25T00:00:00Z" } };
  const source = vi.fn(), onStatus = vi.fn();
  const layer = makeBuildingLayer({ mobile: true, issueActive: false, retry: 0, source, onStatus });
  const get = async (signal: AbortSignal) => layer.props.getTileData!({ index: { x: 3, y: 5, z: 16 }, id: "3-5-16", signal } as never);
  const on = new AbortController().signal, left = AbortSignal.abort();
  source.mockResolvedValueOnce(tile);
  expect(await get(on)).toBe(tile);
  expect(source).toHaveBeenCalledWith(3, 5, { tiles: 32, bytes: 24 * 1024 * 1024 }, on);
  expect(onStatus.mock.calls).toEqual([["3-5-16", false, "2026-12-25T00:00:00Z"]]);
  source.mockRejectedValueOnce(new Error("no"));
  await expect(get(on)).rejects.toThrow("no");
  expect(onStatus).toHaveBeenLastCalledWith("3-5-16", true);
  onStatus.mockClear();
  source.mockRejectedValueOnce(new Error("gone"));
  await expect(get(left)).rejects.toThrow("gone");
  expect(onStatus).not.toHaveBeenCalled();
});
