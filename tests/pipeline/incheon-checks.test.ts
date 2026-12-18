import { readFile } from "node:fs/promises";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";

import { checkHistory, checkIndicatorValues, checkSchools, type PackageSchool } from "../../scripts/pipeline/lib/incheon-checks";
import type { IncheonHistory } from "../../src/lib/data/incheonHistory";
import type { IndicatorFile } from "../../src/lib/indicators/types";
import { incheonProfile } from "../../src/lib/profiles/incheon";

// The committed package must pass, and the alterations made in the 2026-12-16 audit must not.
const read = async <T>(name: string): Promise<T> =>
  JSON.parse(await readFile(path.join(process.cwd(), "public/data/incheon", name), "utf8")) as T;
const codes = incheonProfile.regions.map((region) => region.code);
const indicator = (id: string) => read<IndicatorFile>(`indicators/${id}.json`);
let schools: PackageSchool[];
const check = (file: IndicatorFile) => checkIndicatorValues(file.id, file.rows, schools, codes, "28000");

beforeEach(async () => {
  schools = (await read<{ schools: PackageSchool[] }>("schools.json")).schools;
});

describe("Incheon indicator values", () => {
  it("accepts every committed indicator", async () => {
    for (const id of incheonProfile.indicatorIds!) expect(check(await indicator(id))).toEqual([]);
  });

  it("rejects a count or ratio that is 100 times too large", async () => {
    const students = await indicator("students_total");
    const nonZero = students.rows.filter((row) => row.value !== 0).length;
    for (const row of students.rows) row.value = row.value! * 100;
    expect(check(students)).toHaveLength(nonZero);
    const perClass = await indicator("students_per_class");
    perClass.rows[0].value = perClass.rows[0].value! * 100;
    expect(check(perClass)).toHaveLength(1);
  });

  it("rejects a share stored as a fraction", async () => {
    const share = await indicator("small_school_share");
    for (const row of share.rows) if (row.value !== null) row.value /= 100;
    expect(check(share).length).toBeGreaterThan(0);
  });

  it("rejects an indicator without a rule", () => {
    expect(checkIndicatorValues("new_indicator", [], schools, codes, "28000")).toEqual(["no recompute rule for indicator new_indicator"]);
  });
});

describe("Incheon schools", () => {
  it("accepts the committed schools and rejects a wrong position or derived field", async () => {
    const regions = await read<Parameters<typeof checkSchools>[1]>("regions.geojson");
    expect(checkSchools(schools, regions)).toEqual([]);
    const elsewhere = schools.find((school) => school.regionCode !== schools[0].regionCode)!;
    schools[0] = { ...schools[0], lat: elsewhere.lat, lng: elsewhere.lng };
    schools[1] = { ...schools[1], studentsPerClass: 999 };
    schools[2] = { ...schools[2], small: !schools[2].small };
    expect(checkSchools(schools, regions)).toHaveLength(3);
  });
});

describe("Incheon history", () => {
  let history: IncheonHistory;
  beforeEach(async () => { history = await read<IncheonHistory>("history.json"); });

  it("accepts the committed history", () => {
    expect(checkHistory(history, schools)).toEqual([]);
  });

  it.each<[string, (h: IncheonHistory) => void]>([
    ["a wrong latest province total", (h) => { h.province.at(-1)!.students = 1; }],
    ["a wrong past district figure", (h) => { h.regions["연수구"][0].students! *= 10; }],
    ["a wrong past level figure", (h) => { h.byLevel!.mid.regions["남동구"][1].teachers! += 1; }],
    ["a wrong latest figure of one school", (h) => { Object.values(h.schools)[0].points.at(-1)!.students = 99999; }],
    ["a wrong past figure of one school", (h) => { Object.values(h.schools)[0].points[0].students = 99999; }],
    ["a ratio that does not follow from its counts", (h) => { h.province[0].studentsPerClass = 1; }],
    ["a missing level", (h) => { delete (h.byLevel as Partial<NonNullable<IncheonHistory["byLevel"]>>).high; }],
  ])("rejects %s", (_name, alter) => {
    alter(history);
    expect(checkHistory(history, schools).length).toBeGreaterThan(0);
  });
});
