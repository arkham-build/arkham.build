import { prepareNeedle } from "@/utils/fuzzy";

const CJK_CHARACTER =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

export function isRulesSearchActive(search: string) {
  const query = search.trim();
  return query.length > 2 || (query.length > 0 && CJK_CHARACTER.test(query));
}

export function getRulesSearchNeedle(search: string) {
  return isRulesSearchActive(search) ? prepareNeedle(search) : null;
}
