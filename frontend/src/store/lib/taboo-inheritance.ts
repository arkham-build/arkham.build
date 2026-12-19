import type { Taboo, TabooSet } from "@arkham-build/shared";

const INHERITED_TABOO_SET_ID = 10;

export function addInheritedTaboos(
  taboos: Record<string, Taboo>,
  tabooSets: TabooSet[],
) {
  const inheritedTaboos = Object.values(taboos).filter(
    (taboo) => taboo.taboo_set_id === INHERITED_TABOO_SET_ID,
  );

  for (const tabooSet of tabooSets) {
    if (tabooSet.id <= INHERITED_TABOO_SET_ID) continue;

    for (const taboo of inheritedTaboos) {
      taboos[`${taboo.code}-${tabooSet.id}`] ??= taboo;
    }
  }
}
