import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { parseCsv } from "../../scripts/pipeline/lib/csv";
import { toCsv } from "@/lib/export";
import type { DataBundle } from "@/lib/data/types";
import type { School, SchoolsFile } from "@/lib/schools/types";

describe("toCsv", () => {
  it("opens as Korean text in Excel, keeps numbers as numbers and leaves missing values empty", () => {
    expect(toCsv([["학교명", "학생수"], ["가초", 12.5], ["나초", null], ["다초", -3], ["라초", NaN]]))
      .toBe('\uFEFF"학교명","학생수"\r\n"가초",12.5\r\n"나초",\r\n"다초",-3\r\n"라초",\r\n');
  });

  it.each(["=1+1", "+82", "-1", "@SUM(A1)", "  =1", "\t=1", "\r=1", "\uFEFF=1"])("does not let %j run as a formula", (text) => {
    expect(toCsv([[text]])).toBe(`\uFEFF"'${text}"\r\n`);
  });

  it("keeps quotes, commas and line breaks inside one cell", () => {
    expect(parseCsv(toCsv([['가 "나", 다\n라', "마"]]))).toEqual([['가 "나", 다\n라', "마"]]);
  });
});

/** The published package, read through the Incheon profile as the site does. */
describe("Incheon files", () => {
  beforeEach(() => { vi.stubEnv("NEXT_PUBLIC_EDU_MAP_PROFILE", "incheon"); vi.resetModules(); });
  afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });
  const data = <T,>(name: string) => JSON.parse(readFileSync(`public/data/incheon/${name}`, "utf8")) as T;
  const table = (csv: string) => {
    const [head, ...rows] = parseCsv(csv);
    return rows.map((cells) => Object.fromEntries(head.map((name, i) => [name, cells[i]])));
  };

  it("lists every school with its figures, conditions and limits", async () => {
    const { schoolCsv, conditionsText } = await import("@/lib/export");
    const file = data<SchoolsFile>("schools.json");
    const conditions = conditionsText({ name: " 신정 ", level: "elem", regionCode: "28185" });
    expect(conditions).toBe("학교명 '신정' · 초등학교 · 연수구");
    expect(conditionsText({ name: "", level: "all", regionCode: null })).toBe("전체");
    const rows = table(schoolCsv(file.schools, file, conditions));
    expect(rows).toHaveLength(562);
    expect(rows.reduce((sum, row) => sum + Number(row["학생수(명)"]), 0)).toBe(file.schools.reduce((sum: number, s: School) => sum + (s.students ?? 0), 0));
    expect(rows.filter((row) => row["소규모학교(본교 중 학생 60명 이하, 이 지도의 기준)"] === "해당")).toHaveLength(33);
    const school = rows.find((row) => row["학교명"] === "서운고등학교")!;
    expect(school).toMatchObject({ 학교급: "고등학교", "군·구": "계양구", "본교·분교": "본교", "학생수(명)": "548", "학급당 학생수(명)": "23.83", "교원 1인당 학생수(명)": "10.34", "통계 기준일": "2026-04-01", "적용 조건": conditions });
    expect(school["안내"]).toContain("공식 배포 자료가 아닙니다");
    expect(school["안내"]).toContain("각종학교");
    expect(school["안내"]).toContain("교육청 학교현황과 차이");
    // Closed-for-now branches report 0 pupils and 0 classes: there is no ratio to give.
    const branch = rows.find((row) => row["학교명"] === "인천삼목초등학교장봉분교장")!;
    expect(branch).toMatchObject({ "본교·분교": "분교", "학생수(명)": "0", "학급당 학생수(명)": "", "교원 1인당 학생수(명)": "" });
    // 16 places were added from 학교알리미 (manifest.json lists it as a source of its own).
    expect(school).toMatchObject({ "위치 출처": "전국 학교 위치 표준데이터", "위치 기준일": "2026-03-20" });
    const added = rows.filter((row) => row["위치 출처"].startsWith("학교알리미"));
    expect(added).toHaveLength(16);
    expect(added.find((row) => row["학교명"] === "인천혜광학교")).toMatchObject({ "위치 기준일": "2026-09-23 확인", "위도": "37.4795402483" });
    expect(added.every((row) => row["위치 출처 주소"].startsWith("https://www.schoolinfo.go.kr/"))).toBe(true);
  });

  it("puts all eight indicators of the eleven districts beside the whole of Incheon", async () => {
    const { regionCsv } = await import("@/lib/export");
    const { INDICATORS } = await import("@/lib/indicators/registry");
    const indicators = Object.fromEntries(INDICATORS.map((def) => [def.id, data<DataBundle["indicators"][string]>(`indicators/${def.id}.json`)]));
    const rows = table(regionCsv({ indicators, series: {}, manifest: data<DataBundle["manifest"]>("manifest.json") }));
    expect(rows.map((row) => row["군·구"])).toEqual(["인천 전체", "제물포구", "영종구", "미추홀구", "연수구", "남동구", "부평구", "계양구", "서해구", "검단구", "강화군", "옹진군"]);
    expect(rows[0]).toMatchObject({ "학생수(명)": "297660", "행정구역 코드": "28000", "통계 기준일": "2026-04-01", "행정구역 기준일": "2026-07-01" });
    expect(rows.slice(1).reduce((sum, row) => sum + Number(row["학생수(명)"]), 0)).toBe(297660);
    expect(Object.keys(rows[0]).filter((name) => /\((명|교|학급|명\/학급|명\/교원|%)\)$/.test(name))).toHaveLength(8);
    expect(Object.values(rows[4]).every((cell) => cell !== "")).toBe(true);
    // 555 main schools here, 562 records in the list of schools: the file has to say why.
    expect(rows[0]["학교수(교)"]).toBe("555");
    expect(rows[0]["안내"]).toContain("본교만 세고(분교 제외)");
    expect(rows[0]["안내"]).toContain("휴직 포함, 강사 제외");
  });
});
