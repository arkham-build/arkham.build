import {
  type Card,
  type Settings as SettingsState,
  SPECIAL_CARD_CODES,
} from "@arkham-build/shared";
import type { StateCreator } from "zustand";
import { assert } from "@/utils/assert";
import { DEFAULT_LIST_SORT_ID } from "@/utils/constants";
import type { Filter } from "@/utils/fp";
import { and, not } from "@/utils/fp";
import { parse as parseBuildQl } from "../lib/buildql/parser";
import {
  filterBacksides,
  filterPlayerCards,
  filterPreviews,
  filterType,
} from "../lib/filtering";
import { SORTING_PRESETS, sortPresetId } from "../lib/list-display";
import { DEFAULT_SEARCH_FLAGS } from "../lib/search-url";
import type { ResolvedDeck } from "../lib/types";
import { selectBuildQlInterpreter } from "../selectors/shared";
import type { StoreState } from ".";
import {
  isAssetFilter,
  isCardTypeFilter,
  isCostFilter,
  isFanMadeContentFilter,
  isInvestigatorSkillsFilter,
  isLevelFilter,
  isMultiSelectFilter,
  isOwnershipFilter,
  isPropertiesFilter,
  isRangeFilter,
  isSkillIconsFilter,
  isSubtypeFilter,
} from "./lists.type-guards";
import type {
  AssetFilter,
  CostFilter,
  FanMadeContentFilter,
  FilterKey,
  FilterMapping,
  GroupOrder,
  LevelFilter,
  LimitedAccessFilter,
  List,
  ListDisplay,
  ListDisplaySettings,
  ListsSlice,
  OwnershipFilter,
  PropertiesFilter,
  Search,
  SkillIconsFilter,
  SubtypeFilter,
} from "./lists.types";
import { cardLimit } from "@/utils/card-utils";

const SYSTEM_FILTERS: Filter[] = [
  filterBacksides,
  (card: Card) =>
    !card.hidden || card.code === SPECIAL_CARD_CODES.RANDOM_BASIC_WEAKNESS,
  // Bonded investigators
  (card: Card) =>
    card.type_code !== "investigator" ||
    !!cardLimit(card) ||
    !!card.encounter_code,
];

function getInitialList() {
  if (window.location.href.includes("/deck/create")) {
    return "create_deck";
  }

  if (window.location.href.includes("/deck/")) {
    return "editor";
  }

  return "browse";
}

export const createListsSlice: StateCreator<StoreState, [], [], ListsSlice> = (
  set,
  get,
) => ({
  activeList: getInitialList(),
  listDisplaySettings: {},
  lists: {},

  resetFilters() {
    set((state) => {
      const list = getActiveList(state);

      const initialValues = mergeInitialValues(
        list.initialState.filterValues,
        state.settings,
      );

      return replaceList(state, {
        ...list.initialState,
        display: getDisplaySettings(initialValues, state.settings),
        initialState: list.initialState,
        search: list.search,
      });
    });
  },

  resetFilter(id) {
    set((state) => {
      const list = getActiveList(state);

      const filterValues = { ...list.filterValues };
      assert(filterValues[id], `${list.key} has not filter ${id}.`);

      if (filterValues[id].locked) return state;

      filterValues[id] = makeFilterValue(filterValues[id].type);

      return replaceList(state, { ...list, filterValues });
    });
  },

  setActiveList(value) {
    if (value == null) {
      set({ activeList: undefined });
    } else {
      set((state) => {
        const list = state.lists[value];
        assert(list, `list ${value} not defined.`);

        const displaySettings = list.displaySettingsKey
          ? state.listDisplaySettings[list.displaySettingsKey]
          : undefined;

        if (!displaySettings) return { activeList: value };

        return {
          activeList: value,
          lists: {
            ...state.lists,
            [value]: {
              ...list,
              display: applyListDisplaySettings(
                list.initialState.display,
                displaySettings,
              ),
              displaySortSelection: displaySettings.displaySortSelection,
            },
          },
        };
      });
    }
  },

  setFilterOpen(id, open) {
    set((state) => {
      const list = getActiveList(state);

      const filterValues = { ...list.filterValues };
      assert(filterValues[id], `${list.key} has not filter ${id}.`);

      filterValues[id] = { ...filterValues[id], open };

      return replaceList(state, { ...list, filterValues });
    });
  },

  setFilterValue(id, payload) {
    set((state) => {
      const list = { ...getActiveList(state) };

      const filterValues = { ...list.filterValues };
      assert(filterValues[id], `${list.key} has not filter ${id}.`);

      if (filterValues[id].locked) return state;

      switch (filterValues[id].type) {
        case "illustrator":
        case "action":
        case "card_tags":
        case "cycle":
        case "encounter_set":
        case "trait":
        case "type":
        case "pack":
        case "faction": {
          assert(
            isMultiSelectFilter(payload),
            `filter ${id} value must be an array.`,
          );
          filterValues[id] = { ...filterValues[id], value: payload };
          break;
        }

        case "card_type": {
          assert(
            isCardTypeFilter(payload),
            `filter ${id} value must be a string.`,
          );
          filterValues[id] = { ...filterValues[id], value: payload };

          const nextDisplaySettings = getDisplaySettings(
            Object.fromEntries(
              list.filters.map(
                (filter, i) => [filter, filterValues[i].value] as const,
              ),
            ),
            state.settings,
          );

          list.initialState.display = nextDisplaySettings;

          if (list.displaySortSelection === DEFAULT_LIST_SORT_ID) {
            list.displaySortSelection = DEFAULT_LIST_SORT_ID;

            list.display = {
              ...list.display,
              sorting: nextDisplaySettings.sorting,
              grouping: nextDisplaySettings.grouping,
            };
          }

          break;
        }

        case "cost": {
          const currentValue = filterValues[id].value as CostFilter;
          const value = { ...currentValue, ...payload };

          assert(
            isCostFilter(value),
            `filter ${id} value must be a cost object.`,
          );

          filterValues[id] = { ...filterValues[id], value };
          break;
        }

        case "fan_made_content": {
          assert(
            isFanMadeContentFilter(payload),
            `filter ${id} value must be a string.`,
          );
          filterValues[id] = { ...filterValues[id], value: payload };
          break;
        }

        case "level": {
          const currentValue = filterValues[id].value as LevelFilter;
          const value = { ...currentValue, ...payload };

          assert(
            isLevelFilter(value),
            `filter ${id} value must be an level object.`,
          );

          filterValues[id] = { ...filterValues[id], value };
          break;
        }

        case "limited_access": {
          const currentValue = filterValues[id].value as LimitedAccessFilter;
          const value = { ...currentValue, ...payload };
          filterValues[id] = { ...filterValues[id], value };
          break;
        }

        case "ownership": {
          assert(
            isOwnershipFilter(payload),
            `filter ${id} value must be a string.`,
          );
          filterValues[id] = { ...filterValues[id], value: payload };
          break;
        }

        case "investigator": {
          assert(
            typeof payload === "string",
            `filter ${id} value must be a string.`,
          );
          filterValues[id] = { ...filterValues[id], value: payload };
          break;
        }

        case "taboo_set": {
          filterValues[id] = {
            ...filterValues[id],
            value: payload as number | undefined,
          };
          break;
        }

        case "subtype": {
          const currentValue = filterValues[id].value as SubtypeFilter;
          const value = { ...currentValue, ...payload };

          assert(
            isSubtypeFilter(value),
            `filter ${id} value must be a map of booleans.`,
          );

          filterValues[id] = { ...filterValues[id], value };
          break;
        }

        case "properties": {
          const currentValue = filterValues[id].value as PropertiesFilter;
          const value = { ...currentValue, ...payload };

          assert(
            isPropertiesFilter(value),
            `filter ${id} value must be a map of booleans.`,
          );

          filterValues[id] = { ...filterValues[id], value };
          break;
        }

        case "asset": {
          const currentValue = filterValues[id].value as AssetFilter;
          const value = { ...currentValue, ...payload };
          assert(
            isAssetFilter(value),
            `filter ${id} value must be an asset object.`,
          );

          filterValues[id] = { ...filterValues[id], value };
          break;
        }

        case "health":
        case "sanity": {
          assert(
            isRangeFilter(payload),
            `filter ${id} value must be an array of two numbers.`,
          );
          filterValues[id] = { ...filterValues[id], value: payload };
          break;
        }

        case "skill_icons": {
          assert(
            isSkillIconsFilter(payload),
            `filter ${id} value must be an object.`,
          );
          const currentValue = filterValues[id].value as SkillIconsFilter;
          const value = { ...currentValue, ...payload };

          filterValues[id] = { ...filterValues[id], value };
          break;
        }

        case "investigator_skills": {
          assert(
            isInvestigatorSkillsFilter(payload),
            `filter ${id} value must be an object.`,
          );
          filterValues[id] = { ...filterValues[id], value: payload };
          break;
        }

        case "investigator_card_access": {
          assert(
            isMultiSelectFilter(payload),
            `filter ${id} value must be an array.`,
          );
          filterValues[id] = { ...filterValues[id], value: payload };
          break;
        }
      }

      return replaceList(state, { ...list, filterValues });
    });
  },

  setSearchFlag(flag, value, deck) {
    let list = getActiveList(get());

    if (list.search[flag] === value) return;

    set((state) =>
      replaceList(state, {
        ...list,
        search: {
          ...list.search,
          [flag]: value,
        },
      }),
    );

    if (list.search.mode === "buildql") {
      const state = get();
      list = getActiveList(state);

      const buildQlResult = list.search.value
        ? evaluateBuildQl(state, list.search.value, deck)
        : undefined;

      set((state) =>
        replaceList(state, {
          ...list,
          search: {
            ...list.search,
            buildQlError: buildQlResult?.error,
            buildQlSearchValue: buildQlResult?.filter
              ? list.search.value
              : list.search.buildQlSearchValue,
          },
        }),
      );
    }
  },

  setSearchValue(value, deck, { clearMode } = { clearMode: false }) {
    set((state) => {
      const list = getActiveList(state);

      const { filter: buildQlSearch, error: buildQlError } = evaluateBuildQl(
        state,
        value,
        deck,
      );

      const inBuildQlMode = clearMode ? false : list.search.mode === "buildql";

      const isBuildQl = Boolean(value && (inBuildQlMode || buildQlSearch));
      const mode = isBuildQl ? "buildql" : "simple";
      const buildQlSearchValue = buildQlSearch
        ? value
        : isBuildQl
          ? list.search.buildQlSearchValue
          : undefined;

      return replaceList(state, {
        ...list,
        search: {
          ...list.search,
          mode,
          buildQlError: isBuildQl ? buildQlError : undefined,
          buildQlSearchValue,
          value,
        },
      });
    });
  },

  setFiltersEnabled(value) {
    set((state) =>
      replaceList(state, { ...getActiveList(state), filtersEnabled: value }),
    );
  },

  setListTabooSetOverride(value) {
    set((state) =>
      replaceList(state, { ...getActiveList(state), tabooSetOverride: value }),
    );
  },

  toggleListDefaultFlipped() {
    set((state) => {
      const list = getActiveList(state);
      return replaceList(state, {
        ...list,
        defaultFlipped: !list.defaultFlipped,
      });
    });
  },

  setListViewMode(viewMode) {
    set((state) => {
      const list = getActiveList(state);

      return {
        listDisplaySettings: updateListDisplaySettings(
          state.listDisplaySettings,
          list,
          { viewMode },
        ),
        ...replaceList(state, {
          ...list,
          display: {
            ...list.display,
            viewMode,
          },
        }),
      };
    });
  },

  setListSort(config) {
    set((state) => {
      const list = getActiveList(state);

      let preset: Pick<ListDisplay, "grouping" | "sorting">;

      if (config) {
        preset = {
          sorting: config.sort,
          grouping: config.group,
        };
      } else {
        preset = {
          sorting: list.initialState.display.sorting,
          grouping: list.initialState.display.grouping,
        };
      }

      const displaySortSelection = config
        ? sortPresetId(config)
        : DEFAULT_LIST_SORT_ID;

      return {
        listDisplaySettings: updateListDisplaySettings(
          state.listDisplaySettings,
          list,
          { displaySortSelection },
        ),
        ...replaceList(state, {
          ...list,
          display: {
            ...list.display,
            ...preset,
          },
          displaySortSelection,
        }),
      };
    });
  },

  addList(
    key,
    initialValues,
    opts = {
      display: undefined,
      fanMadeCardCodes: undefined,
      search: "",
      showOwnershipFilter: true,
      showInvestigatorFilter: true,
      additionalFilters: ["illustrator"],
      lockedFilters: new Set<FilterKey>(),
    },
  ) {
    set((state) => {
      const lists = { ...state.lists };

      const values = mergeInitialValues(initialValues ?? {}, state.settings);

      let display: ListDisplay = {
        ...getDisplaySettings(values, state.settings),
        ...opts.display,
      };

      let displaySortSelection = DEFAULT_LIST_SORT_ID;

      const displaySettings = opts.displaySettingsKey
        ? state.listDisplaySettings[opts.displaySettingsKey]
        : undefined;

      if (displaySettings) {
        display = applyListDisplaySettings(display, displaySettings);
        displaySortSelection = displaySettings.displaySortSelection;
      }

      lists[key] = makeList({
        fanMadeCardCodes: opts.fanMadeCardCodes,
        display,
        displaySortSelection,
        displaySettingsKey: opts.displaySettingsKey,
        filters:
          opts.filters ??
          cardsFilters({
            additionalFilters: opts.additionalFilters ?? ["illustrator"],
            showOwnershipFilter: opts.showOwnershipFilter,
            showInvestigatorsFilter: opts.showOwnershipFilter,
          }),
        groupOrder: opts.groupOrder,
        initialValues: values,
        key,
        systemFilter: and([
          ...SYSTEM_FILTERS,
          ...(state.settings.showPreviews ? [] : [not(filterPreviews)]),
          ...(opts.systemFilter ? [opts.systemFilter] : []),
        ]),
        search: {
          value: opts.search ?? "",
          mode: "simple",
          ...DEFAULT_SEARCH_FLAGS,
        },
        tabooSetOverride: opts.tabooSetOverride,
        lockedFilters: opts.lockedFilters ?? new Set<FilterKey>(),
      });

      return { lists };
    });
  },

  removeList(key) {
    set((state) => {
      if (!state.lists[key]) return state;
      const lists = { ...state.lists };
      delete lists[key];
      return { lists };
    });
  },
});

function getActiveList(state: StoreState) {
  assert(state.activeList, "no active list is defined.");

  const list = state.lists[state.activeList];
  assert(list, `list ${state.activeList} not defined.`);

  return list;
}

function replaceList(state: StoreState, list: List) {
  return { lists: { ...state.lists, [list.key]: list } };
}

function evaluateBuildQl(
  state: StoreState,
  value: string,
  deck?: ResolvedDeck,
) {
  try {
    const interpreter = selectBuildQlInterpreter(state, deck);
    const filter = interpreter.evaluate(parseBuildQl(value));
    filter({} as Card); // test for runtime errors
    return { filter, error: undefined };
  } catch (err) {
    return { filter: undefined, error: err as Error };
  }
}

function makeSearch(): Search {
  return {
    value: "",
    mode: "simple",
    ...DEFAULT_SEARCH_FLAGS,
  };
}

function applyListDisplaySettings(
  display: ListDisplay,
  displaySettings: ListDisplaySettings,
): ListDisplay {
  const preset = getSortPreset(displaySettings.displaySortSelection);

  return {
    ...display,
    ...(preset
      ? {
          grouping: preset.group,
          sorting: preset.sort,
        }
      : {}),
    viewMode: displaySettings.viewMode,
  };
}

function updateListDisplaySettings(
  settings: Record<string, ListDisplaySettings>,
  list: List,
  patch: Partial<ListDisplaySettings>,
) {
  if (!list.displaySettingsKey) return settings;

  const current = settings[list.displaySettingsKey] ?? {
    displaySortSelection: list.displaySortSelection,
    viewMode: list.display.viewMode,
  };

  return {
    ...settings,
    [list.displaySettingsKey]: {
      ...current,
      ...patch,
    },
  };
}

function getSortPreset(id: string) {
  if (id === DEFAULT_LIST_SORT_ID) return undefined;

  const preset = SORTING_PRESETS.find((preset) => sortPresetId(preset) === id);
  assert(preset, `unknown list sort preset ${id}.`);

  return preset;
}

function makeFilterObject<K extends FilterKey>(
  type: K,
  value: FilterMapping[K],
  open = false,
  locked = false,
) {
  return {
    open,
    locked,
    type,
    value,
  };
}

function makeFilterValue(
  type: FilterKey,
  initialValue?: unknown,
  locked = false,
) {
  switch (type) {
    case "asset": {
      return makeFilterObject(
        type,
        isAssetFilter(initialValue)
          ? initialValue
          : {
              health: undefined,
              sanity: undefined,
              skillBoosts: [],
              slots: [],
              uses: [],
              healthX: false,
            },
        false,
        locked,
      );
    }

    case "card_type": {
      return makeFilterObject(
        type,
        isCardTypeFilter(initialValue) ? initialValue : "",
        false,
        locked,
      );
    }

    case "cost": {
      return makeFilterObject(
        type,
        isCostFilter(initialValue)
          ? initialValue
          : {
              range: undefined,
              even: false,
              odd: false,
              x: false,
            },
        false,
        locked,
      );
    }

    case "level": {
      return makeFilterObject(
        type,
        isLevelFilter(initialValue)
          ? initialValue
          : {
              range: undefined,
            },
        false,
        locked,
      );
    }

    case "health":
    case "sanity": {
      return makeFilterObject(
        type,
        isRangeFilter(initialValue) ? initialValue : undefined,
        false,
        locked,
      );
    }

    case "investigator_skills": {
      return makeFilterObject(
        type,
        isInvestigatorSkillsFilter(initialValue)
          ? initialValue
          : {
              agility: undefined,
              combat: undefined,
              intellect: undefined,
              willpower: undefined,
            },
        false,
        locked,
      );
    }

    case "illustrator":
    case "investigator_card_access":
    case "action":
    case "card_tags":
    case "cycle":
    case "encounter_set":
    case "pack":
    case "trait":
    case "type":
    case "faction": {
      return makeFilterObject(
        type,
        isMultiSelectFilter(initialValue) ? initialValue : [],
        false,
        locked,
      );
    }

    case "subtype": {
      return makeFilterObject(
        type,
        isSubtypeFilter(initialValue)
          ? initialValue
          : {
              none: true,
              weakness: true,
              basicweakness: true,
            },
        false,
        locked,
      );
    }

    case "ownership": {
      return makeFilterObject(
        type,
        isOwnershipFilter(initialValue) ? initialValue : "all",
        false,
        locked,
      );
    }

    case "fan_made_content": {
      return makeFilterObject(
        type,
        isFanMadeContentFilter(initialValue) ? initialValue : "all",
        false,
        locked,
      );
    }

    case "limited_access": {
      return makeFilterObject(type, {}, false, locked);
    }

    case "properties": {
      return makeFilterObject(
        type,
        isPropertiesFilter(initialValue)
          ? initialValue
          : {
              bonded: false,
              customizable: false,
              exile: false,
              exceptional: false,
              fast: false,
              healsDamage: false,
              healsHorror: false,
              multiClass: false,
              myriad: false,
              permanent: false,
              seal: false,
              specialist: false,
              succeedBy: false,
              unique: false,
              victory: false,
            },
        true,
        locked,
      );
    }

    case "investigator": {
      return makeFilterObject(
        type,
        typeof initialValue === "string" ? initialValue : undefined,
        false,
        locked,
      );
    }

    case "taboo_set": {
      return makeFilterObject(
        type,
        typeof initialValue === "number" ? initialValue : undefined,
        false,
        locked,
      );
    }

    case "skill_icons": {
      return makeFilterObject(
        "skill_icons",
        isSkillIconsFilter(initialValue)
          ? initialValue
          : {
              agility: undefined,
              combat: undefined,
              intellect: undefined,
              willpower: undefined,
              wild: undefined,
              any: undefined,
            },
        false,
        locked,
      );
    }
  }
}

type MakeListOptions = {
  fanMadeCardCodes?: ReadonlySet<string>;
  display: ListDisplay;
  displaySettingsKey?: string;
  displaySortSelection?: string;
  filters: FilterKey[];
  groupOrder?: GroupOrder;
  initialValues?: Partial<Record<FilterKey, unknown>>;
  key: string;
  lockedFilters?: Set<FilterKey>;
  search?: Search;
  systemFilter?: Filter;
  tabooSetOverride?: number | null;
};

function makeList({
  fanMadeCardCodes,
  key,
  filters,
  display,
  displaySettingsKey,
  displaySortSelection = DEFAULT_LIST_SORT_ID,
  groupOrder,
  systemFilter,
  initialValues,
  search,
  tabooSetOverride,
  lockedFilters = new Set<FilterKey>(),
}: MakeListOptions): List {
  const list = {
    defaultFlipped: false,
    tabooSetOverride,
    fanMadeCardCodes,
    filters,
    filterValues: filters.reduce<List["filterValues"]>((acc, curr, i) => {
      const locked = lockedFilters.has(curr);
      acc[i] = makeFilterValue(curr, initialValues?.[curr], locked);
      return acc;
    }, {}),
    filtersEnabled: true,
    groupOrder,
    display,
    displaySettingsKey,
    displaySortSelection,
    key,
    systemFilter,
    search: search ?? makeSearch(),
  };

  return {
    ...list,
    initialState: { ...list },
  };
}

function investigatorFilters({
  additionalFilters = [] as FilterKey[],
  showOwnershipFilter = false,
}) {
  const filters: FilterKey[] = ["faction", "investigator_skills"];

  if (showOwnershipFilter) {
    filters.push("ownership");
  }

  filters.push(
    "card_tags",
    "fan_made_content",
    "pack",
    "investigator_card_access",
    "trait",
    "health",
    "sanity",
    ...additionalFilters,
  );

  return filters;
}

function cardsFilters({
  additionalFilters = [] as FilterKey[],
  showLimitedAccessFilter = false,
  showOwnershipFilter = false,
  showInvestigatorsFilter = false,
}) {
  const filters: FilterKey[] = ["card_type", "faction"];

  if (showLimitedAccessFilter) {
    filters.push("limited_access");
  }

  filters.push("type", "level", "cost", "trait");

  if (showOwnershipFilter) {
    filters.push("ownership");
  }

  filters.push("card_tags", "fan_made_content");

  if (showInvestigatorsFilter) {
    filters.push("investigator");
  }

  filters.push(
    "asset",
    "skill_icons",
    "properties",
    "action",
    "subtype",
    "pack",
    "encounter_set",
    "taboo_set",
    ...additionalFilters,
  );

  return filters;
}

function properties() {
  return [
    "customizable",
    "exile",
    "exceptional",
    "fast",
    "healsDamage",
    "healsHorror",
    "multiClass",
    "myriad",
    "permanent",
    "seal",
    "specialist",
    "succeedBy",
    "unique",
    "victory",
  ];
}

export function makeLists(
  settings: SettingsState,
  _initialValues?: Partial<Record<FilterKey, unknown>>,
) {
  const initialValues = mergeInitialValues(_initialValues ?? {}, settings);

  const systemFilters = [...SYSTEM_FILTERS];

  if (!settings.showPreviews) {
    systemFilters.push(not(filterPreviews));
  }

  const systemFilter = and(systemFilters);

  return {
    create_deck: makeList({
      display: {
        grouping: settings.lists.investigator.group,
        sorting: settings.lists.investigator.sort,
        viewMode: settings.lists.investigator.viewMode,
      },
      systemFilter: and([
        systemFilter,
        filterType(["investigator"]),
        filterPlayerCards,
      ]),
      initialValues,
      key: "create_deck",
      filters: investigatorFilters({
        showOwnershipFilter: true,
      }),
    }),
    editor: makeList({
      display: getDisplaySettings(initialValues, settings),
      initialValues,
      key: "editor",
      systemFilter,
      filters: cardsFilters({
        showLimitedAccessFilter: true,
        showOwnershipFilter: true,
        showInvestigatorsFilter: false,
      }),
    }),
    index: makeList({
      display: getDisplaySettings(initialValues, settings),
      initialValues,
      key: "index",
      systemFilter,
      filters: cardsFilters({
        additionalFilters: ["illustrator"],
        showOwnershipFilter: true,
        showInvestigatorsFilter: true,
      }),
    }),
  };
}

function mergeInitialValues(
  initialValues: Partial<Record<FilterKey, unknown>>,
  settings: SettingsState,
) {
  return {
    ...initialValues,
    card_type: initialValues.card_type ?? "player",
    fan_made_content:
      initialValues.fan_made_content ??
      getInitialFanMadeContentFilter(settings),
    ownership: initialValues.ownership ?? getInitialOwnershipFilter(settings),
  };
}

function getInitialFanMadeContentFilter(
  settings: SettingsState,
): FanMadeContentFilter {
  return settings.cardListsDefaultContentType ?? "all";
}

function getInitialOwnershipFilter(settings: SettingsState): OwnershipFilter {
  return settings.showAllCards ? "all" : "owned";
}

function getDisplaySettings(
  values: Partial<Record<FilterKey, unknown>>,
  settings: SettingsState,
) {
  switch (values.card_type) {
    case "player": {
      return {
        grouping: settings.lists.player.group,
        sorting: settings.lists.player.sort,
        viewMode: settings.lists.player.viewMode,
        properties: properties(),
      };
    }

    case "encounter": {
      return {
        grouping: settings.lists.encounter.group,
        sorting: settings.lists.encounter.sort,
        viewMode: settings.lists.encounter.viewMode,
        properties: properties(),
      };
    }

    default: {
      return {
        grouping: settings.lists.mixed.group,
        sorting: settings.lists.mixed.sort,
        viewMode: settings.lists.mixed.viewMode,
        properties: properties(),
      };
    }
  }
}
