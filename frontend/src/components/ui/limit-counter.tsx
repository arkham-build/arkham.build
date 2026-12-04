import { cx } from "@/utils/cx";
import css from "./limit-counter.module.css";

type Props = {
  className?: string;
  limit: number;
  variant?: "neutral" | "success" | "error";
  value: number;
};

export function LimitCounter(props: Props) {
  const { className, limit, variant = "neutral", value } = props;

  return (
    <span
      className={cx(
        css["counter"],
        variant === "success" && css["success"],
        variant === "error" && css["error"],
        className,
      )}
    >
      <span>{value}</span>
      <span>/</span>
      <span>{limit}</span>
    </span>
  );
}
