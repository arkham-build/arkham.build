import type { Cycle, EncounterSet, Pack } from "@arkham-build/shared";
import { ChevronDownIcon, ChevronRightIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { createSelector } from "reselect";
import { Link } from "wouter";
import EncounterIcon from "@/components/icons/encounter-icon";
import PackIcon from "@/components/icons/pack-icon";
import { Scroller } from "@/components/ui/scroller";
import { Select } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTabUrlState } from "@/components/ui/tabs.hooks";
import { useStore } from "@/store";
import { sortByEncounterSet } from "@/store/lib/sorting";
import {
  groupCyclesByChapter,
  selectCyclesAndPacks,
} from "@/store/selectors/lists";
import {
  selectLocaleSortingCollator,
  selectLookupTables,
  selectMetadata,
} from "@/store/selectors/shared";
import type { StoreState } from "@/store/slices";
import { assert } from "@/utils/assert";
import { official } from "@/utils/card-utils";
import { cx } from "@/utils/cx";
import { displayPackName } from "@/utils/formatting";
import { isEmpty } from "@/utils/is-empty";
import css from "./set-tree.module.css";

type TreeItemBase = {
  children?: TreeItem[];
  type: TreeItemType;
};

type TreeItemType = "cycle" | "pack" | "encounter_set" | "none";

type TreeItem = TreeItemBase &
  (
    | {
        data: Cycle;
        type: "cycle";
      }
    | {
        data: Pack;
        type: "pack";
      }
    | {
        data: EncounterSet;
        type: "encounter_set";
      }
    | {
        data: { name: string; code: string };
        type: "none";
      }
  );

type Tree = TreeItem[];

type FormatChoice = "old" | "new";

export type ChapterTab = "all" | "1" | "2" | "fan-made";

type SetTreeProps = {
  activeCode?: string;
  activeType?: TreeItemType;
  chapterTab: ChapterTab;
  onChapterTabChange: (value: ChapterTab) => void;
};

export function SetTree({
  activeCode,
  activeType,
  chapterTab,
  onChapterTabChange,
}: SetTreeProps) {
  const [formatSelection, setFormatSelection] = useTabUrlState<FormatChoice>(
    "new",
    "format",
  );

  const { t } = useTranslation();

  const hasFanMadeCycles = useStore(selectHasFanMadeCycles);

  const cardSetTree = useStore((state) =>
    selectCardSetTree(state, formatSelection, chapterTab),
  );

  const activeKey = activeType ? `${activeType}-${activeCode}` : "none-all";

  const onFormatChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const value = event.target.value;
    assert(value === "new" || value === "old", "Invalid pack format");
    setFormatSelection(value);
  };

  useEffect(() => {
    const activeElement = document.getElementById(activeKey);
    if (activeElement) {
      activeElement.scrollIntoView({ block: "center" });
    }
  }, [activeKey]);

  return (
    <Scroller className={css["tree"]}>
      <Tabs
        className={css["chapter-tabs"]}
        value={chapterTab}
        onValueChange={(value) => onChapterTabChange(value as ChapterTab)}
      >
        <TabsList className={css["chapter-tabs-list"]}>
          <TabsTrigger className={css["chapter-tabs-item"]} value="all">
            <span>{t("filters.all")}</span>
          </TabsTrigger>
          <TabsTrigger className={css["chapter-tabs-item"]} value="1">
            <span>{t("settings.collection.chapter", { number: 1 })}</span>
          </TabsTrigger>
          <TabsTrigger className={css["chapter-tabs-item"]} value="2">
            <span>{t("settings.collection.chapter", { number: 2 })}</span>
          </TabsTrigger>
          {hasFanMadeCycles && (
            <TabsTrigger className={css["chapter-tabs-item"]} value="fan-made">
              <span>{t("fan_made_content.short_title")}</span>
            </TabsTrigger>
          )}
        </TabsList>
      </Tabs>
      <SetTreeNode
        key={activeKey}
        activeKey={activeKey}
        item={cardSetTree}
        depth={0}
        rootHeader={
          <div className={css["sets-header"]}>
            <span className={css["sets-label"]}>{t("browse.sets")}</span>
            {(chapterTab === "all" || chapterTab === "1") && (
              <Select
                aria-label={t("browse.sets")}
                onChange={onFormatChange}
                options={[
                  {
                    label: t("settings.collection.new_format"),
                    value: "new",
                  },
                  {
                    label: t("settings.collection.old_format"),
                    value: "old",
                  },
                ]}
                required
                value={formatSelection}
                variant="compressed"
              />
            )}
          </div>
        }
      />
    </Scroller>
  );
}

function SetTreeNode({
  activeKey,
  item,
  depth,
  rootHeader,
}: {
  activeKey: string;
  item: TreeItem;
  depth: number;
  rootHeader?: React.ReactNode;
}) {
  const id = `${item.type}-${item.data.code}`;

  const isActive = activeKey === id;
  const [packExpanded, setPackExpanded] = useState(false);
  const hasChildren = !isEmpty(item.children);
  const hasActiveChild =
    item.children?.some(
      (child) => `${child.type}-${child.data.code}` === activeKey,
    ) ?? false;
  const expanded =
    depth < 2 ||
    hasActiveChild ||
    (item.type === "pack" && isActive && packExpanded);

  return (
    <div
      className={cx(
        css["node"],
        isActive && css["active"],
        css[`depth-${depth}`],
      )}
    >
      <Link
        aria-current={isActive ? "page" : undefined}
        aria-expanded={
          item.type === "pack" && hasChildren && (isActive || hasActiveChild)
            ? expanded
            : undefined
        }
        className={css["node-link"]}
        id={id}
        onClick={
          item.type === "pack" && hasChildren && isActive
            ? (event: React.MouseEvent<HTMLAnchorElement>) => {
                event.preventDefault();
                setPackExpanded((open) => !open);
              }
            : undefined
        }
        to={
          item.type === "none"
            ? `/browse${window.location.search}`
            : `/browse/${item.type}/${item.data.code}${window.location.search}`
        }
      >
        {item.type === "none" && (
          <>
            <i className="icon-cards" />
            {item.data.name}
          </>
        )}
        {item.type === "cycle" && (
          <>
            <PackIcon className={css["node-icon"]} code={item.data.code} />
            {displayPackName(item.data)}
          </>
        )}
        {item.type === "pack" && (
          <>
            <PackIcon className={css["node-icon"]} code={item.data.code} />
            <span className={css["pack-label"]}>
              {displayPackName(item.data)}
            </span>
            {hasChildren &&
              (isActive || hasActiveChild) &&
              (expanded ? (
                <ChevronDownIcon className={css["pack-expander"]} />
              ) : (
                <ChevronRightIcon className={css["pack-expander"]} />
              ))}
          </>
        )}
        {item.type === "encounter_set" && (
          <>
            <EncounterIcon code={item.data.code} />
            {displayPackName(item.data)}
          </>
        )}
      </Link>
      {rootHeader}
      {expanded && hasChildren && (
        <SetTreeChildren
          activeKey={activeKey}
          // oxlint-disable-next-line typescript/no-non-null-assertion -- checked implicitly
          items={item.children!}
          depth={depth + 1}
        />
      )}
    </div>
  );
}

function SetTreeChildren({
  activeKey,
  items,
  depth,
}: {
  activeKey: string;
  items: TreeItem[];
  depth: number;
}) {
  return (
    <ol className={css["children"]}>
      {items.map((item) => (
        <li key={item.data.code}>
          <SetTreeNode activeKey={activeKey} item={item} depth={depth} />
        </li>
      ))}
    </ol>
  );
}

const selectHasFanMadeCycles = createSelector(selectCyclesAndPacks, (cycles) =>
  cycles.some((c) => !official(c)),
);

const selectCardSetTree = createSelector(
  selectCyclesAndPacks,
  selectMetadata,
  selectLookupTables,
  selectLocaleSortingCollator,
  (_: StoreState, formatChoice: FormatChoice) => formatChoice,
  (_: StoreState, __: FormatChoice, chapterTab: ChapterTab) => chapterTab,
  (cycles, metadata, lookupTables, collator, formatChoice, chapterTab) => {
    const filteredCycles =
      chapterTab === "all"
        ? cycles
        : chapterTab === "fan-made"
          ? cycles.filter((c) => !official(c))
          : filterByChapter(
              cycles.filter((c) => official(c)),
              chapterTab,
            );

    const tree: Tree = filteredCycles.map((c) => {
      const targetPacks = [];

      const useReprints = formatChoice === "new" && !isEmpty(c.reprintPacks);

      if (!useReprints || c.code === "core") {
        targetPacks.push(...c.packs);
      }

      if (useReprints || c.code === "core") {
        targetPacks.push(...c.reprintPacks);
      }

      return {
        data: c,
        type: "cycle",
        children: targetPacks.map((pack) => {
          const encounterSets = Object.keys(
            lookupTables.encounterCodesByPack[pack.code] ?? {},
          ).map((code) => metadata.encounterSets[code]);

          encounterSets.sort((a, b) =>
            sortByEncounterSet(metadata, collator)(a.code, b.code),
          );

          return {
            data: pack,
            type: "pack",
            children: encounterSets.map((data) => ({
              data,
              type: "encounter_set" as const,
            })),
          };
        }),
      };
    });

    return {
      data: {
        code: "all",
        name: "All cards",
      },
      type: "none" as const,
      children: tree,
    };
  },
);

function filterByChapter(
  cycles: ReturnType<typeof selectCyclesAndPacks>,
  chapterTab: ChapterTab,
) {
  const chapter = Number.parseInt(chapterTab, 10);
  const grouped = groupCyclesByChapter(cycles);
  const entry = grouped.find(([key]) => Number.parseInt(key, 10) === chapter);
  return entry ? entry[1] : [];
}
