import { ListCard } from "@/components/list-card/list-card";
import { useStore } from "@/store";
import { selectMetadata } from "@/store/selectors/shared";
import css from "./faq-entry-cards.module.css";

type Props = {
  codes: string[];
};

export function FaqEntryCards(props: Props) {
  const { codes } = props;
  const metadata = useStore(selectMetadata);

  const canonicalCodes = [
    ...new Set(
      codes.map((code) => metadata.cards[code]?.duplicate_of_code ?? code),
    ),
  ].filter((code) => metadata.cards[code]);

  if (!canonicalCodes.length) return null;

  return (
    <ul className={css["cards"]}>
      {canonicalCodes.map((code) => (
        <ListCard
          as="li"
          card={metadata.cards[code]}
          key={code}
          omitBorders
          size="sm"
          tabbableLink
        />
      ))}
    </ul>
  );
}
