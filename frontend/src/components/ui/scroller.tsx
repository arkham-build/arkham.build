import { cx } from "@/utils/cx";
import { useMedia } from "@/utils/use-media";
import css from "./scroller.module.css";

type ScrollType = "always" | "auto" | "hover" | "scroll";

interface Props extends React.HTMLAttributes<HTMLDivElement> {
  bleed?: boolean;
  children: React.ReactNode;
  padded?: boolean;
  ref?: React.Ref<HTMLDivElement>;
  type?: ScrollType;
  viewportClassName?: string;
}

export function Scroller(props: Props) {
  const {
    bleed,
    children,
    className,
    padded,
    ref,
    type,
    viewportClassName,
    ...rest
  } = props;

  const touchDevice = useMedia("(hover: none)");
  const scrollerType =
    touchDevice && type === "hover" ? "scroll" : (type ?? "scroll");

  return (
    <div
      {...rest}
      className={cx(
        css["scroller"],
        padded && css["padded"],
        bleed && css["bleed"],
        className,
      )}
    >
      <div
        ref={ref}
        tabIndex={-1}
        className={cx(
          css["viewport"],
          css[`viewport-${scrollerType}`],
          viewportClassName,
        )}
      >
        {children}
      </div>
    </div>
  );
}
