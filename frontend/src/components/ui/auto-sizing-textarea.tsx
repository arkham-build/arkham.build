import { cx } from "@/utils/cx";
import css from "./auto-sizing-textarea.module.css";

type TextareaProps = React.ComponentProps<"textarea">;

export function AutoSizingTextarea(props: TextareaProps) {
  const { className, ...rest } = props;

  return <textarea {...rest} className={cx(css["textarea"], className)} />;
}
