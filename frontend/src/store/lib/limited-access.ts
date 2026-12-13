import type { DeckOption } from "@arkham-build/shared";
import i18n from "@/utils/i18n";
import type { LimitedAccessFilter } from "../slices/lists.types";
import type { LimitedSlotOccupation } from "./limited-slots";

const UNNAMED_LIMITED_ACCESS_KEY = "limited_slots";
export const UNLIMITED_ACCESS_KEY = "unlimited";

type LimitedAccessGroup = {
  key: string;
  label: string;
  limit: number;
  total: number;
};

function limitedAccessKey(option: DeckOption) {
  return option.name ?? UNNAMED_LIMITED_ACCESS_KEY;
}

export function isUnlimitedAccessShown(
  limitedAccess: LimitedAccessFilter | undefined,
) {
  return limitedAccess?.[UNLIMITED_ACCESS_KEY] !== false;
}

export function isDeckOptionShown(
  option: DeckOption,
  limitedAccess: LimitedAccessFilter | undefined,
) {
  if (option.not) return true;
  const key = option.limit ? limitedAccessKey(option) : UNLIMITED_ACCESS_KEY;
  return limitedAccess?.[key] !== false;
}

export function formatLimitedAccessLabel(key: string) {
  if (key === UNLIMITED_ACCESS_KEY) {
    return i18n.t("filters.limited_access.unlimited");
  }

  if (key === UNNAMED_LIMITED_ACCESS_KEY) return i18n.t("deck.limited_slots");

  const translationKey = `deck.limited_decks.${key}`;
  return i18n.exists(translationKey) ? i18n.t(translationKey) : key;
}

export function groupLimitedSlotOccupation(
  limitedSlots: LimitedSlotOccupation[] | undefined,
  investigatorOptions: DeckOption[] | null | undefined,
) {
  const groups = new Map<string, LimitedAccessGroup>();

  const ownOptions = new Set(investigatorOptions ?? []);
  const isCardAdded = (slot: LimitedSlotOccupation) =>
    Number(!ownOptions.has(slot.option));

  const sorted = (limitedSlots ?? []).toSorted(
    (a, b) => isCardAdded(a) - isCardAdded(b),
  );

  for (const { option, entries } of sorted) {
    const key = limitedAccessKey(option);

    const group = groups.get(key) ?? {
      key,
      label: formatLimitedAccessLabel(key),
      limit: 0,
      total: 0,
    };

    group.limit += option.limit ?? 0;
    group.total += entries.reduce((acc, curr) => acc + curr.quantity, 0);

    groups.set(key, group);
  }

  return Array.from(groups.values());
}
