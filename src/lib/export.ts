/**
 * CSV files of what is on screen, for reports. Every row carries its date, source,
 * conditions and limits, so a sheet cut out of the file still says what it is.
 * No React import.
 */
import type { DataBundle } from "./data/types";
import { PROVINCE_CODE, REGION_CODES, REGION_UNIT, regionName, type RegionCode } from "./geo/regions";
import { INDICATORS } from "./indicators/registry";
import { ACTIVE_PROFILE } from "./profiles";
import type { SchoolFilters } from "./schools/filter";
import type { School, SchoolsFile } from "./schools/types";
import { SCHOOL_LEVEL_NAMES } from "./schoolVisuals";
import { displayLabel, valueMap } from "./stats";

type CsvCell = string | number | null;

/** Numbers stay numbers, null is an empty cell, and text can never start a spreadsheet formula. */
export function toCsv(rows: CsvCell[][]): string {
  const cell = (value: CsvCell) => {
    if (value === null) return "";
    if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
    const safe = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/u.test(value) ? `'${value}` : value;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  // Excel reads UTF-8 Korean only with the byte order mark.
  return `\uFEFF${rows.map((row) => `${row.map(cell).join(",")}\r\n`).join("")}`;
}

const round = (value: number | null | undefined) => (value == null ? null : Math.round(value * 100) / 100);
const ratio = (a: number | null, b: number | null) => (a !== null && b ? round(a / b) : null);

const INCHEON = ACTIVE_PROFILE.id === "incheon";
const LIMITS = [
  INCHEON ? "인천광역시교육청 공식 배포 자료가 아닙니다." : "",
  ACTIVE_PROFILE.excludedSchools ?? "",
  INCHEON ? "학생수는 KESS 기준이며 교육청 학교현황과 차이가 있는 학교가 있습니다. 교원은 정규·기간제 합계(휴직 포함, 강사 제외)입니다." : "",
  "빈 칸은 자료 없음 또는 계산 불가이며 0이 아닙니다.",
].filter(Boolean).join(" ");
/** Totals of a district: the number of schools leaves out the branches whose pupils are counted. */
const COUNTED = "학교수와 소규모학교는 본교만 세고(분교 제외), 학생·학급·교원은 분교를 포함합니다.";

/** "학교명 '신정' · 초등학교 · 연수구", or "전체". */
export function conditionsText({ name, level, regionCode }: SchoolFilters, topic?: string): string {
  return [
    topic,
    name.trim() && `학교명 '${name.trim()}'`,
    level !== "all" && SCHOOL_LEVEL_NAMES[level],
    regionCode && regionName(regionCode as RegionCode),
  ].filter(Boolean).join(" · ") || "전체";
}

/** One row per school, in the order of the list. */
export function schoolCsv(schools: readonly School[], file: SchoolsFile, conditions: string): string {
  const { stats, location } = file.source;
  // Some places do not come from the standard data: their row has to name its own source.
  const place = ({ lat, lng, locationSource }: School): CsvCell[] =>
    lat === null || lng === null ? ["위치 자료 없음", "", ""]
      : locationSource ? [INCHEON ? "학교알리미 보완 좌표(좌표 기준일 미확인)" : "학교 공식 위치 안내", `${locationSource.verifiedAt} 확인`, locationSource.url]
      : [location.name, location.referenceDate, location.url];
  return toCsv([
    ["학교명", "학교급", REGION_UNIT, "본교·분교", "학생수(명)", "학급수(학급)", "교원수(명)", "학급당 학생수(명)", "교원 1인당 학생수(명)",
      "소규모학교(본교 중 학생 60명 이하, 이 지도의 기준)", "KEDI 코드", "통계 기준일", "통계 출처", "통계 출처 주소", "위도", "경도", "위치 출처", "위치 기준일", "위치 출처 주소", "적용 조건", "안내"],
    ...schools.map((school): CsvCell[] => [
      school.name, SCHOOL_LEVEL_NAMES[school.level], regionName(school.regionCode as RegionCode), school.branch ? "분교" : "본교",
      school.students, school.classes, school.teachers, ratio(school.students, school.classes), ratio(school.students, school.teachers),
      school.small && !school.branch ? "해당" : "해당 없음", school.kediCode ?? "",
      file.referenceDate.stats, stats.name, stats.url, school.lat, school.lng, ...place(school), conditions, LIMITS,
    ]),
  ]);
}

/** One row per district with every indicator, the whole province first. */
export function regionCsv(bundle: Pick<DataBundle, "indicators" | "series" | "manifest">): string {
  const files = INDICATORS.map((def) => bundle.indicators[def.id]);
  const values = files.map(valueMap);
  const unique = (texts: string[]) => [...new Set(texts)].join(" / ");
  const { geographyDate } = bundle.manifest as { geographyDate?: string };
  return toCsv([
    [REGION_UNIT, "행정구역 코드", ...INDICATORS.map((def) => `${displayLabel(def, bundle.series)}(${def.unit})`), "통계 기준일", "행정구역 기준일", "출처", "출처 주소", "안내"],
    ...[PROVINCE_CODE, ...REGION_CODES].map((code): CsvCell[] => [
      code === PROVINCE_CODE ? `${ACTIVE_PROFILE.province.shortName} 전체` : regionName(code), code,
      ...values.map((map) => round(map.get(code))),
      unique(files.map((file) => file.referenceDate)), geographyDate ?? "", unique(files.map((file) => file.source.name)), unique(files.map((file) => file.source.url)), `${COUNTED} ${LIMITS}`,
    ]),
  ]);
}

export function downloadCsv(filename: string, content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
