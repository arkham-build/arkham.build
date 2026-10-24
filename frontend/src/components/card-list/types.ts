import type { Card, Slots } from "@arkham-build/shared";
import type { ResolvedDeck } from "@/store/lib/types";
import type { TargetDeck } from "@/store/selectors/cards";
import type { ListState } from "@/store/selectors/lists";
import type { ListDisplay, Search } from "@/store/slices/lists.types";
import type { Metadata } from "@/store/slices/metadata.types";
import type { Props as ListCardProps } from "../list-card/list-card";

type FilteredListCardProps = Omit<ListCardProps, "card" | "quantity">;
export type FilteredListCardPropsGetter = (card: Card) => FilteredListCardProps;

export type CardListProps = {
  className?: string;
  getListCardProps?: FilteredListCardPropsGetter;
  quantities?: Slots;
  showPackQuantities?: boolean;
  slotLeft?: React.ReactNode;
  slotRight?: React.ReactNode;
  targetDeck?: TargetDeck;
};

export type CardListImplementationProps = Omit<
  CardListProps,
  "className" | "showPackQuantities" | "targetDeck" | "slotLeft" | "slotRight"
> & {
  data: ListState;
  listMode?: "single" | "grouped";
  listDisplay: ListDisplay;
  metadata: Metadata;
  resolvedDeck?: ResolvedDeck;
  search?: Search;
};

export type CardListItemProps = {
  listCardProps?: FilteredListCardProps;
};
