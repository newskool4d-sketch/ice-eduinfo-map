import { describe, expect, it } from "vitest";
import { filterSchools } from "@/lib/schools/filter";
import type { School } from "@/lib/schools/types";
const school = (
  id: string,
  name: string,
  regionCode: string,
  level: School["level"],
  lat: number | null = 35,
): School => ({
  id,
  name,
  regionCode,
  level,
  lat,
  lng: lat === null ? null : 127,
  students: null,
  classes: null,
  teachers: null,
  studentsPerClass: null,
  small: false,
  branch: false,
  status: "운영",
});
const schools = [
  school("b", "나초등학교", "52110", "elem"),
  school("a", "가초등학교", "52110", "elem"),
  school("c", "가중학교", "52130", "mid"),
  school("d", "특수학교", "52110", "special", null),
];
describe("학교 탐색 필터", () => {
  it("combines name, region and school level without changing the source order", () => {
    expect(
      filterSchools(schools, {
        name: " 초등 ",
        regionCode: "52110",
        level: "elem",
      }).map((s) => s.id),
    ).toEqual(["a", "b"]);
    expect(schools[0].id).toBe("b");
    expect(
      filterSchools(schools, { name: "가", regionCode: "52110", level: "mid" }),
    ).toEqual([]);
  });
  describe("the way names are typed", () => {
    const names = ["인천신정초등학교", "인천신정중학교", "인천고등학교", "인천과학고등학교", "인천여자고등학교", "내가초등학교", "각사초등학교"]
      .map((name, i) => school(String(i), name, "52110", "elem"));
    const find = (name: string) => filterSchools(names, { name, regionCode: null, level: "all" }).map((s) => s.name);
    it.each([
      ["ㅇㅊㅅㅈㅊ", ["인천신정초등학교"]],
      ["신ㅈ", ["인천신정중학교", "인천신정초등학교"]],
      ["신저", ["인천신정중학교", "인천신정초등학교"]],
      ["신정 초", ["인천신정초등학교"]],
      ["인천여고", ["인천여자고등학교"]],
      ["인천과고", ["인천과학고등학교"]],
      // The next syllable's first consonant shows up as a final one while composing: 가 + ㅊ is 갗, 각 + ㅅ is 갃.
      ["갗", ["내가초등학교"]],
      ["갃", ["각사초등학교"]],
      ["없는학교", []],
    ])("finds %s", (typed, expected) => {
      expect(find(typed)).toEqual(expected);
    });
    it("keeps to names that contain the words as typed, as long as there are any", () => {
      expect(find("인천고")).toEqual(["인천고등학교"]);
    });
    it("answers at once for a long name of digits that does not fit", () => {
      const digits = [school("d", "1".repeat(60), "52110", "elem")];
      expect(filterSchools(digits, { name: `${"1".repeat(59)}2`, regionCode: null, level: "all" })).toEqual([]);
    });
    it("shows every school for an empty search", () => {
      expect(find("  ")).toHaveLength(names.length);
    });
  });
  it("keeps schools without coordinates searchable", () => {
    expect(
      filterSchools(schools, {
        name: "특수",
        regionCode: null,
        level: "all",
      }).map((s) => s.id),
    ).toEqual(["d"]);
  });
});
