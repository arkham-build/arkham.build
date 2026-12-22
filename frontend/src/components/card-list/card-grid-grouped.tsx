import { useEffect, useEffectEvent, useRef, useState } from "react";
import { type ListRange, Virtuoso, type VirtuosoHandle } from "react-virtuoso";
import { useStore } from "@/store";
import type {
  CardGroup as CardGroupType,
  ListState,
} from "@/store/selectors/lists";
import type { Metadata } from "@/store/slices/metadata.types";
import { cx } from "@/utils/cx";
import { Scroller } from "../ui/scroller";
import { CardGridItem } from "./card-grid";
import css from "./card-grid.module.css";
import { Grouphead } from "./grouphead";
import type { CardListImplementationProps } from "./types";

export function CardGridGrouped(
  props: CardListImplementationProps & {
    defaultFlipped: boolean;
    scanMaxColumns: number;
  },
) {
  const { data, defaultFlipped, metadata, scanMaxColumns, search, ...rest } =
    props;

  const openCardModal = useStore((state) => state.openCardModal);

  const virtuosoRef = useRef<VirtuosoHandle>(null);
  const activeGroup = useRef<string | undefined>(undefined);

  const [scrollParent, setScrollParent] = useState<HTMLElement | undefined>();
  const [currentTop, setCurrentTop] = useState<number>(-1);
  const [prevSearch, setPrevSearch] = useState(search);

  if (search !== prevSearch) {
    setPrevSearch(search);
    setCurrentTop(-1);
  }

  const onScrollChange = useEffectEvent(() => {
    setCurrentTop(-1);
  });

  const onSelectGroup = useEffectEvent((evt: Event) => {
    const key = (evt as CustomEvent).detail;
    const group = data.groups.findIndex((g) => g.key === key);

    if (group === -1) return;

    virtuosoRef.current?.scrollToIndex({
      index: group,
      behavior: "auto",
    });

    activeGroup.current = key;
  });

  const onKeyboardNavigate = useEffectEvent((evt: Event) => {
    const key = (evt as CustomEvent).detail;

    if (!data?.cards.length) return;

    if (key === "Enter" && currentTop > -1) {
      openCardModal(data.cards[currentTop].code);
    }

    if (key === "Escape") {
      setCurrentTop(-1);
    }
  });

  useEffect(() => {
    scrollParent?.addEventListener("wheel", onScrollChange, { passive: true });
    return () => {
      scrollParent?.removeEventListener("wheel", onScrollChange);
    };
  }, [scrollParent]);

  useEffect(() => {
    window.addEventListener("list-select-group", onSelectGroup);
    window.addEventListener("list-keyboard-navigate", onKeyboardNavigate);

    return () => {
      window.removeEventListener("list-select-group", onSelectGroup);
      window.removeEventListener("list-keyboard-navigate", onKeyboardNavigate);
    };
  }, []);

  const rangeChanged = (range: ListRange) => {
    activeGroup.current = data.groups[range.startIndex].key;
  };

  useEffect(() => {
    activeGroup.current = undefined;
    virtuosoRef.current?.scrollToIndex(0);
  }, [search]);

  /* oxlint-disable react/exhaustive-deps -- a change to card count should reset scroll position. */
  useEffect(() => {
    if (activeGroup.current) {
      const idx = data.groups.findIndex((g) => g.key === activeGroup.current);
      if (idx > -1) {
        virtuosoRef.current?.scrollToIndex(idx);
      } else {
        virtuosoRef.current?.scrollToIndex(0);
      }
    }
  }, [data?.cards.length]);
  /* oxlint-enable react/exhaustive-deps */

  return (
    <Scroller
      className={css["scroller"]}
      data-testid="card-list-scroller"
      padded
      ref={setScrollParent as unknown as React.RefObject<HTMLDivElement | null>}
      type="always"
      viewportClassName={css["scroll-viewport"]}
    >
      {data && (
        <Virtuoso
          customScrollParent={scrollParent}
          ref={virtuosoRef}
          data={data.groups}
          overscan={2}
          rangeChanged={rangeChanged}
          itemContent={(index, group) => (
            <CardGridGroup
              {...rest}
              group={group}
              data={data}
              defaultFlipped={defaultFlipped}
              index={index}
              metadata={metadata}
              scanMaxColumns={scanMaxColumns}
            />
          )}
        />
      )}
    </Scroller>
  );
}

function CardGridGroup(
  props: {
    group: CardGroupType;
    data: ListState;
    defaultFlipped: boolean;
    index: number;
    metadata: Metadata;
    scanMaxColumns: number;
  } & CardListImplementationProps,
) {
  const {
    group,
    data,
    defaultFlipped,
    index,
    metadata,
    scanMaxColumns,
    ...rest
  } = props;
  const { cards, groupCounts } = data;

  const counts = groupCounts[index];

  const offset =
    index > 0
      ? groupCounts.slice(0, index).reduce((acc, count) => acc + count, 0)
      : 0;

  const groupCards = cards.slice(offset, offset + counts);

  const cssVariables = {
    "--grid-columns-2": Math.min(2, scanMaxColumns),
    "--grid-columns-3": Math.min(3, scanMaxColumns),
    "--grid-columns-4": Math.min(4, scanMaxColumns),
    "--grid-columns-5": Math.min(5, scanMaxColumns),
    "--grid-columns-6": Math.min(6, scanMaxColumns),
  };

  return (
    <div className={css["group"]} key={group.key}>
      <Grouphead
        className={css["group-header"]}
        grouping={group}
        metadata={metadata}
      />
      <div
        className={cx(css["group-items"], css["grouped"])}
        style={cssVariables as React.CSSProperties}
      >
        {groupCards.map((card) => (
          <CardGridItem
            {...rest}
            card={card}
            defaultFlipped={defaultFlipped}
            key={card.code}
            packQuantity={data.packQuantities?.[card.code]}
          />
        ))}
      </div>
    </div>
  );
}
