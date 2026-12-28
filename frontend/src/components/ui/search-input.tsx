import { SearchIcon, XIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx } from "@/utils/cx";
import { Button } from "./button";
import { Keybind } from "./hotkey";
import css from "./search-input.module.css";

interface Props extends React.ComponentProps<"input"> {
  className?: string;
  error?: Error;
  iconSlotSize?: number;
  iconSlot?: React.ReactNode;
  inputClassName?: string;
  keybind?: string;
  label?: string;
  omitSearchIcon?: boolean;
  onValueChange: (value: string) => void;
  id: string;
  value: string;
}

export function SearchInput({
  className,
  error,
  iconSlot,
  iconSlotSize,
  inputClassName,
  id,
  keybind,
  label,
  omitSearchIcon,
  onValueChange,
  ref,
  value,
  ...rest
}: Props) {
  const { t } = useTranslation();

  const showKeybind = !!keybind && !value;

  const onClear = () => {
    onValueChange("");
  };

  const onChange = (evt: React.ChangeEvent<HTMLInputElement>) => {
    if (evt.target instanceof HTMLInputElement) {
      onValueChange(evt.target.value);
    }
  };

  const cssVariables = {
    "--icon-slot-size": iconSlotSize ? `${iconSlotSize}px` : "0px",
  } as React.CSSProperties;

  return (
    <div
      className={cx(
        css["search"],
        !omitSearchIcon && css["has-icon"],
        error && css["has-error"],
        className,
      )}
      style={cssVariables}
    >
      {!omitSearchIcon && (
        <label htmlFor={id} title={label}>
          <SearchIcon className={css["icon_search"]} />
        </label>
      )}
      <input
        {...rest}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        className={cx(css["input"], inputClassName)}
        id={id}
        onChange={onChange}
        ref={ref}
        type="text"
        value={value}
      />
      {(!!iconSlot || !!value || showKeybind) && (
        <div className={css["icon_clear"]}>
          {iconSlot}
          {showKeybind && (
            <span
              aria-hidden="true"
              className={css["keybind"]}
              title={t("lists.actions.focus_search")}
            >
              <Keybind keybind={keybind} />
            </span>
          )}
          {!!value && (
            <Button
              data-testid="search-clear"
              iconOnly
              onClick={onClear}
              variant="bare"
              size="sm"
            >
              <XIcon />
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
