/**
 * Value checks for the committed Incheon package, used by validate-incheon.ts.
 * Pure functions returning the problems found, so tests can feed them altered
 * data. The 2026-12-16 audit changed values in nine ways and the previous checks
 * passed eight of them: any indicator could be 100 times too large, and no
 * history figure was compared with anything.
 */
import type { FeatureCollection, MultiPolygon, Polygon } from "geojson";
import type { HistoryPoint, HistorySchoolLevel, IncheonHistory } from "../../../src/lib/data/incheonHistory";
import type { IndicatorRow } from "../../../src/lib/indicators/types";
import type { School } from "../../../src/lib/schools/types";
import { pointInPolygon } from "./point-in-polygon";

/** schools.json rows carry the district of the April survey besides the current one. */
export type PackageSchool = School & { sourceRegionName?: string };
type Regions = FeatureCollection<Polygon | MultiPolygon, { code: string; name: string }>;

const COUNTS = ["students", "teachers", "classes", "schools"] as const;
type Counts = Record<(typeof COUNTS)[number], number>;
const LEVELS: HistorySchoolLevel[] = ["elem", "mid", "high", "special"];
const same = (a: number | null, b: number | null) => a === b || (a !== null && b !== null && Math.abs(a - b) < 1e-9);
const ratio = (a: number | null, b: number | null) => (a === null || !b ? null : a / b);

function totals(list: readonly PackageSchool[]): Counts {
  const sum = (field: "students" | "teachers" | "classes") => list.reduce((total, school) => total + (school[field] ?? 0), 0);
  return { students: sum("students"), teachers: sum("teachers"), classes: sum("classes"), schools: list.filter((school) => !school.branch).length };
}

/** What each published indicator must equal for a list of schools; null when the denominator is 0. */
const INDICATOR_RULES: Record<string, (list: readonly PackageSchool[]) => number | null> = {
  students_total: (l) => totals(l).students,
  schools_total: (l) => totals(l).schools,
  classes_total: (l) => totals(l).classes,
  teachers_total: (l) => totals(l).teachers,
  small_schools: (l) => l.filter((school) => school.small).length,
  students_per_class: (l) => ratio(totals(l).students, totals(l).classes),
  students_per_teacher: (l) => ratio(totals(l).students, totals(l).teachers),
  // The only percentage: published on a 0-100 scale (formatPercent adds just the sign).
  small_school_share: (l) => {
    const share = ratio(l.filter((school) => school.small).length, totals(l).schools);
    return share === null ? null : share * 100;
  },
};

/** Every row (base and each school level, all regions and the aggregate) recomputed from schools.json. */
export function checkIndicatorValues(
  id: string, rows: readonly IndicatorRow[], schools: readonly PackageSchool[], codes: readonly string[], province: string,
): string[] {
  const rule = INDICATOR_RULES[id];
  if (!rule) return [`no recompute rule for indicator ${id}`];
  const problems: string[] = [];
  const levels = [...new Set(schools.map((school) => school.level))];
  for (const code of [...codes, province]) for (const level of [undefined, ...levels]) {
    const name = `indicators/${id}.json ${code}/${level ?? "base"}`;
    const row = rows.find((r) => r.regionCode === code && r.level === level);
    if (!row) { problems.push(`${name} is missing`); continue; }
    const expected = rule(schools.filter((school) => (code === province || school.regionCode === code) && (!level || school.level === level)));
    if (!same(row.value, expected)) problems.push(`${name} = ${row.value} != recomputed ${expected}`);
  }
  return problems;
}

/** Derived fields, and each position inside exactly the region the school is counted in. */
export function checkSchools(schools: readonly PackageSchool[], regions: Regions): string[] {
  const problems: string[] = [];
  for (const school of schools) {
    if (!same(school.studentsPerClass, ratio(school.students, school.classes))) {
      problems.push(`schools.json ${school.name} studentsPerClass ${school.studentsPerClass} != students / classes`);
    }
    if (school.small !== (!school.branch && school.students !== null && school.students <= 60)) {
      problems.push(`schools.json ${school.name} small = ${school.small} with ${school.students} students`);
    }
    if (school.lat === null || school.lng === null) continue; // reported by validate-incheon.ts (4)
    const point = [school.lng, school.lat] as const;
    const inside = regions.features.filter((feature) => pointInPolygon(point, feature.geometry)).map((feature) => feature.properties.code);
    if (inside.length !== 1 || inside[0] !== school.regionCode) {
      problems.push(`schools.json ${school.name} is counted in ${school.regionCode} but lies in ${inside.join(", ") || "no region"}`);
    }
  }
  return problems;
}

/**
 * history.json: ratios follow from the counts, districts and levels add up to
 * their totals in every year, and the latest year equals schools.json. Schools
 * that closed since are only in the totals, so for past years the linked schools
 * may add up to less than the province, never to more.
 */
export function checkHistory(history: IncheonHistory, schools: readonly PackageSchool[]): string[] {
  const problems: string[] = [];
  const latest = history.years[history.years.length - 1];
  const at = (points: readonly HistoryPoint[] | undefined, year: number) => points?.find((point) => point.year === year);

  const checkRatios = (name: string, points: readonly HistoryPoint[]) => {
    for (const point of points) {
      if (!same(point.studentsPerClass, ratio(point.students, point.classes))) problems.push(`${name} ${point.year} studentsPerClass != students / classes`);
      if (!same(point.studentsPerTeacher, ratio(point.students, point.teachers))) problems.push(`${name} ${point.year} studentsPerTeacher != students / teachers`);
    }
  };
  const checkCounts = (name: string, point: HistoryPoint | undefined, expected: Counts) => {
    for (const field of COUNTS) if (point?.[field] !== expected[field]) problems.push(`${name} ${field} = ${point?.[field]} != ${expected[field]}`);
  };
  const checkSum = (name: string, whole: readonly HistoryPoint[] | undefined, parts: (readonly HistoryPoint[] | undefined)[]) => {
    for (const year of history.years) {
      const sum = (field: (typeof COUNTS)[number]) => parts.reduce((total, part) => total + (at(part, year)?.[field] ?? 0), 0);
      checkCounts(`${name} ${year}`, at(whole, year), { students: sum("students"), teachers: sum("teachers"), classes: sum("classes"), schools: sum("schools") });
    }
  };

  const names = Object.keys(history.regions);
  const missing = LEVELS.filter((level) => !history.byLevel?.[level]);
  for (const level of missing) problems.push(`history.byLevel.${level} is missing`);
  for (const level of [undefined, ...LEVELS.filter((l) => !missing.includes(l))]) {
    const scope = level ? history.byLevel![level] : history;
    const name = `history.${level ?? "all"}`;
    const list = level ? schools.filter((school) => school.level === level) : schools;
    checkRatios(`${name}.province`, scope.province);
    checkSum(`${name}.province vs districts`, scope.province, names.map((region) => scope.regions[region]));
    checkCounts(`${name}.province ${latest} vs schools.json`, at(scope.province, latest), totals(list));
    for (const region of names) {
      checkRatios(`${name}.${region}`, scope.regions[region] ?? []);
      checkCounts(`${name}.${region} ${latest} vs schools.json`, at(scope.regions[region], latest), totals(list.filter((school) => school.sourceRegionName === region)));
    }
  }
  if (missing.length === 0) {
    checkSum("history.province vs levels", history.province, LEVELS.map((level) => history.byLevel![level].province));
    for (const region of names) checkSum(`history.${region} vs levels`, history.regions[region], LEVELS.map((level) => history.byLevel![level].regions[region]));
  }

  for (const school of schools) {
    const points = history.schools[school.id]?.points;
    if (!points) continue; // reported by validate-incheon.ts (5b)
    checkRatios(`history.schools ${school.name}`, points);
    checkCounts(`history.schools ${school.name} ${latest} vs schools.json`, at(points, latest), totals([school]));
  }
  for (const year of history.years) for (const field of COUNTS) {
    const linked = Object.values(history.schools).reduce((total, school) => total + (at(school.points, year)?.[field] ?? 0), 0);
    const whole = at(history.province, year)?.[field] ?? 0;
    if (linked > whole) problems.push(`history.schools ${year} ${field} add up to ${linked}, more than the province total ${whole}`);
  }
  return problems;
}
