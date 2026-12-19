import type { Taboo } from "@arkham-build/shared";
import type { Metadata } from "../slices/metadata.types";

const INHERITED_TABOO_SET_ID = 10;

export function lookupTaboo(
  metadata: Metadata,
  code: string,
  tabooSetId: number,
): Taboo | undefined {
  const taboo = metadata.taboos[`${code}-${tabooSetId}`];
  if (
    taboo ||
    tabooSetId <= INHERITED_TABOO_SET_ID ||
    !metadata.tabooSets[tabooSetId]
  ) {
    return taboo;
  }

  return metadata.taboos[`${code}-${INHERITED_TABOO_SET_ID}`];
}
