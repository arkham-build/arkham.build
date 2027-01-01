import type {
  Campaign,
  Cycle,
  EncounterSet,
  Pack,
  Scenario,
  StorageProvider,
  TabooSet,
} from "@arkham-build/shared";
import i18next from "i18next";
import { createSelector } from "reselect";
import i18n from "@/utils/i18n";
import { LOCALES } from "./constants";

export function capitalize(s: string | number) {
  const str = s.toString();
  if (!str.length) return str;

  return `${str[0].toUpperCase()}${str.slice(1)}`;
}

function dateLocale() {
  const locale = LOCALES[i18n.language.toLocaleLowerCase()];
  return locale?.displayValue ?? locale?.value ?? i18n.language;
}

// Date-only ISO strings are parsed as UTC midnight. Format them in UTC to keep the calendar day.
function dateTimeZone(date: string | number) {
  return typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? "UTC"
    : undefined;
}

// `toLocaleDateString()` is slow, memoize it.
export const formatDate = createSelector(
  (date: string | number) => date,
  () => dateLocale(),
  (date, locale) =>
    new Date(date).toLocaleDateString(locale, {
      dateStyle: "medium",
      timeZone: dateTimeZone(date),
    }),
);

export function formatRecentDate(date: string | number, now = new Date()) {
  const value = new Date(date);

  return new Intl.DateTimeFormat(dateLocale(), {
    day: "numeric",
    month: "short",
    year: value.getFullYear() === now.getFullYear() ? undefined : "numeric",
  }).format(value);
}

export function formatMonth(date: string | number) {
  return new Intl.DateTimeFormat(dateLocale(), {
    month: "short",
    timeZone: dateTimeZone(date),
    year: "numeric",
  }).format(new Date(date));
}

// `toLocaleString()` is slow, memoize it.
export const formatDateTime = createSelector(
  (date: string | number) => date,
  () => dateLocale(),
  (date, locale) =>
    new Date(date).toLocaleString(locale, {
      dateStyle: "short",
      timeStyle: "short",
    }),
);

export const formatTabooSet = createSelector(
  (tabooSet: TabooSet) => tabooSet,
  (tabooSet) => {
    const formattedDate = formatDate(tabooSet.date);
    return `${capitalize(tabooSet.name)} (${formattedDate})`;
  },
);

export function formatRelationTitle(id: string) {
  return i18next.t(`common.relations.${id}`);
}

export function formatUpgradeXP(
  xp: number | null,
  adjustment: number | null,
  spent: number | null,
) {
  const text = i18next.t("deck_view.history.upgrade_xp", {
    xp: xp ?? 0,
    spent: spent ?? 0,
    adjustment: adjustment
      ? `(${adjustment >= 0 ? "+" : "-"}${Math.abs(adjustment)})`
      : "",
  });

  return <span>{text}</span>;
}

export function formatGroupingType(type: string) {
  return i18n.t(`lists.categories.${type}`);
}

export function formatSlots(slots: string) {
  const slotStrs = slots.split(".");

  const formatted = slotStrs
    .map((slot) => i18n.t(`common.slot.${slot.trim().toLowerCase()}`))
    .join(". ");
  return `${formatted}${slotStrs.length > 1 ? "." : ""}`;
}

export function formatProviderName(name: StorageProvider) {
  switch (name) {
    case "arkhamdb": {
      return "ArkhamDB";
    }

    default: {
      return capitalize(name ?? "local");
    }
  }
}

export function displayPackName(
  pack: Pack | Cycle | EncounterSet | Scenario | Campaign,
) {
  return pack?.name ?? pack?.real_name ?? "";
}

export function shortenPackName(pack: Pack) {
  return displayPackName(pack)
    .replace(i18n.t("common.packs_new_format.encounter"), "")
    .replace(i18n.t("common.packs_new_format.player"), "")
    .trim();
}

export function formatDeckOptionString(str: string | undefined) {
  const key = `common.deck_options.${str}`;
  return i18n.exists(key) ? i18n.t(key) : (str ?? "");
}

export function dataLanguage() {
  return LOCALES[i18n.language.toLocaleLowerCase()]?.displayValue;
}
