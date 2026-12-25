import type { School } from "./types";
import type { SchoolLevel } from "../indicators/types";
import { matchesTyping, plain } from "./nameMatch";

export interface SchoolFilters {
  name: string;
  regionCode: string | null;
  level: SchoolLevel | "all";
}

export function filterSchools(
  schools: School[],
  filters: SchoolFilters,
): School[] {
  const query = plain(filters.name);
  const inScope = schools.filter(
    (school) =>
      (!filters.regionCode || school.regionCode === filters.regionCode) &&
      (filters.level === "all" || school.level === filters.level),
  );
  // Names that contain the words as typed come first and alone. Only when there is none
  // do first consonants, an unfinished syllable or a short name count: 인천고 stays
  // 인천고등학교 and does not also bring up 인천과학고.
  const found = inScope.filter((school) => plain(school.name).includes(query));
  return (found.length ? found : inScope.filter((school) => matchesTyping(query, plain(school.name)))).sort(
    (a, b) =>
      a.name.localeCompare(b.name, "ko-KR") || a.id.localeCompare(b.id),
  );
}
