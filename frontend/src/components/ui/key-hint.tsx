import { createPortal } from "react-dom";
import css from "./key-hint.module.css";

type Props = {
  children: React.ReactNode;
  durationMs: number;
};

export function KeyHint(props: Props) {
  const { children, durationMs } = props;

  return createPortal(
    <output
      className={css["hint"]}
      style={{ "--duration": `${durationMs}ms` } as React.CSSProperties}
    >
      {children}
    </output>,
    document.body,
  );
}
