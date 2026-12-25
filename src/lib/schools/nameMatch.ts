/**
 * Finds a school name the way people type it: by first consonants (ㅇㅊㅅㅈ), while the
 * last syllable is still being composed (신저 on the way to 신정), or by its short name
 * (인천여고). Pure, no React import and no dependency.
 *
 * After taehyeonglim/jb-edu-map's src/lib/find/match.ts (MIT), which uses es-hangul.
 */
const FIRST = [..."ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"];
/** Vowels and final consonants as the keys that type them: ㅘ is ㅗㅏ, ㄳ is ㄱㅅ. */
const VOWEL = ["ㅏ", "ㅐ", "ㅑ", "ㅒ", "ㅓ", "ㅔ", "ㅕ", "ㅖ", "ㅗ", "ㅗㅏ", "ㅗㅐ", "ㅗㅣ", "ㅛ", "ㅜ", "ㅜㅓ", "ㅜㅔ", "ㅜㅣ", "ㅠ", "ㅡ", "ㅡㅣ", "ㅣ"];
const LAST = ["", "ㄱ", "ㄲ", "ㄱㅅ", "ㄴ", "ㄴㅈ", "ㄴㅎ", "ㄷ", "ㄹ", "ㄹㄱ", "ㄹㅁ", "ㄹㅂ", "ㄹㅅ", "ㄹㅌ", "ㄹㅍ", "ㄹㅎ", "ㅁ", "ㅂ", "ㅂㅅ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];
/** Two consonants typed in a row become one letter while composing: ㄱㅅ shows as ㄳ. */
const PAIRED: Record<string, string> = { ㄳ: "ㄱㅅ", ㄵ: "ㄴㅈ", ㄶ: "ㄴㅎ", ㄺ: "ㄹㄱ", ㄻ: "ㄹㅁ", ㄼ: "ㄹㅂ", ㄽ: "ㄹㅅ", ㄾ: "ㄹㅌ", ㄿ: "ㄹㅍ", ㅀ: "ㄹㅎ", ㅄ: "ㅂㅅ" };

/** The keys of one character: 정 is ㅈㅓㅇ. */
function keysOf(char: string): string {
  const code = char.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return PAIRED[char] ?? char;
  return FIRST[Math.floor(code / 588)] + VOWEL[Math.floor((code % 588) / 28)] + LAST[code % 28];
}

/** Whether the typed keys can be followed along the syllables from `at`. A lone consonant stands for the syllable it starts. */
function follows(keys: string, units: readonly string[], at: number): boolean {
  if (!keys) return true;
  const unit = units[at];
  if (!unit) return false;
  if (unit.startsWith(keys)) return true;
  if (keys.startsWith(unit) && follows(keys.slice(unit.length), units, at + 1)) return true;
  return unit.length > 1 && keys[0] === unit[0] && follows(keys.slice(1), units, at + 1);
}

/** How the long endings of school names are shortened, where that is not simply the start of the name. */
const SHORTER: [RegExp, string][] = [
  [/여자상업고등학교$/, "여상"],
  [/여자고등학교$/, "여고"],
  [/여자중학교$/, "여중"],
  [/공업고등학교$/, "공고"],
  [/상업고등학교$/, "상고"],
  [/외국어고등학교$/, "외고"],
  [/과학고등학교$/, "과고"],
  [/예술고등학교$/, "예고"],
  [/체육고등학교$/, "체고"],
];

export const plain = (text: string) => text.normalize("NFC").toLocaleLowerCase("ko-KR").replace(/\s+/g, "");

/** `query` and `name` as `plain()` gives them. */
export function matchesTyping(query: string, name: string): boolean {
  const ending = SHORTER.find(([long]) => long.test(name));
  if (ending && name.replace(...ending).includes(query)) return true;
  const keys = [...query].map(keysOf).join("");
  const units = [...name].map(keysOf);
  return units.some((_unit, at) => follows(keys, units, at));
}
