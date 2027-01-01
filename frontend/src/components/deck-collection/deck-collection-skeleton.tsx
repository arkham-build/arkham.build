import { cx } from "@/utils/cx";
import css from "./deck-collection-skeleton.module.css";

const TITLE_WIDTHS = ["62%", "48%", "70%", "54%", "66%", "44%"];
const SUBTITLE_WIDTHS = ["38%", "44%", "34%", "40%", "30%", "42%"];

type Props = {
  className?: string;
};

export function DeckCollectionSkeleton(props: Props) {
  return (
    <div
      aria-hidden="true"
      className={cx(css["skeleton"], props.className)}
      data-testid="deck-collection-skeleton"
    >
      {TITLE_WIDTHS.map((titleWidth, index) => (
        <div className={css["deck"]} key={titleWidth}>
          <div className={css["header"]}>
            <span className={css["thumbnail"]} />
            <span className={css["lines"]}>
              <span className={css["title"]} style={{ width: titleWidth }} />
              <span
                className={css["subtitle"]}
                style={{ width: SUBTITLE_WIDTHS[index] }}
              />
            </span>
          </div>
          <div className={css["tags"]}>
            <span className={css["tag"]} />
            <span className={cx(css["tag"], css["tag-short"])} />
          </div>
        </div>
      ))}
    </div>
  );
}
