import { CheckIcon, MinusIcon } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { cx } from "@/utils/cx";
import css from "./checkbox.module.css";

interface Props extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "label" | "onChange"
> {
  boxClassName?: string;
  className?: string;
  "data-testid"?: string;
  hideLabel?: boolean;
  id?: string;
  indeterminate?: boolean;
  ref?: React.Ref<HTMLLabelElement>;
  label: React.ReactNode;
  onCheckedChange?: (checked: boolean) => void;
}

export function Checkbox(props: Props) {
  const {
    boxClassName,
    className,
    "data-testid": testid,
    id,
    hideLabel,
    indeterminate = false,
    label,
    onCheckedChange,
    ref,
    ...rest
  } = props;

  const handleChange = (evt: React.ChangeEvent<HTMLInputElement>) => {
    onCheckedChange?.(evt.target.checked);
  };

  const inputRef = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    if (inputRef.current) inputRef.current.indeterminate = indeterminate;
  }, [indeterminate]);

  return (
    <label className={cx(css["checkbox"], className)} ref={ref}>
      <span className={css["control"]}>
        <input
          {...rest}
          id={id}
          ref={inputRef}
          type="checkbox"
          className={cx(css["input"], "sr-only")}
          onChange={handleChange}
        />
        <span data-testid={testid} className={cx(css["box"], boxClassName)}>
          {indeterminate ? <MinusIcon /> : <CheckIcon />}
        </span>
      </span>
      <span className={cx(css["label"], hideLabel && "sr-only")}>{label}</span>
    </label>
  );
}
