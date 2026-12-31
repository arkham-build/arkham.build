import { cx } from "@/utils/cx";
import css from "./center-layout.module.css";

type Props = {
  children: React.ReactNode;
  className?: string;
  mainClassName?: string;
  ref?: React.Ref<HTMLDivElement>;
  top?: React.ReactNode;
};

export function CenterLayout(props: Props) {
  const { children, className, mainClassName, ref, top } = props;

  return (
    <div className={cx(css["layout"], className)} ref={ref}>
      {top && <div className={css["top"]}>{top}</div>}
      <div className={cx(css["main"], mainClassName)}>{children}</div>
    </div>
  );
}
