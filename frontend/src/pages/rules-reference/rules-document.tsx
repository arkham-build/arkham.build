import { XIcon } from "lucide-react";
import { useDeferredValue, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { cx } from "@/utils/cx";
import { useHotkey } from "@/utils/use-hotkey";
import css from "./rules-document.module.css";

type RulesDocumentView = {
  content: React.ReactNode;
  panel: React.ReactNode;
  status?: React.ReactNode;
};

type Props = {
  panelActive?: boolean;
  panelIcon: React.ReactNode;
  panelLabel: string;
  render: (search: string) => RulesDocumentView;
  searchPlaceholder?: string;
};

export function RulesDocument({
  panelActive,
  panelIcon,
  panelLabel,
  render,
  searchPlaceholder,
}: Props) {
  const { t } = useTranslation();

  const [searchInput, setSearchInput] = useState("");
  const [panelOpen, setPanelOpen] = useState(false);

  const search = useDeferredValue(searchInput);
  const searchEnabled = !!searchPlaceholder;
  const view = render(search);

  const searchRef = useRef<HTMLInputElement>(null);

  const onClosePanel = () => {
    setPanelOpen(false);
  };

  const onSearchChange = (value: string) => {
    setSearchInput(value);
    window.scrollTo({ top: 0 });
  };

  useEffect(() => {
    const onHashChange = () => {
      setPanelOpen(false);
      setTimeout(() => {
        const hash = window.location.hash.slice(1);
        const el = document.getElementById(hash);
        if (el) el.scrollIntoView({ behavior: "auto" });
      });
    };

    window.addEventListener("hashchange", onHashChange);

    return () => {
      window.removeEventListener("hashchange", onHashChange);
    };
  }, []);

  useHotkey("/", () => {
    if (!searchEnabled) return;
    searchRef.current?.focus();
  });

  useHotkey("escape", onClosePanel, { disabled: !panelOpen });

  return (
    <div className={css["document"]}>
      <main className={css["main"]}>
        <div
          className={cx(css["toolbar"], !searchEnabled && css["panel-only"])}
        >
          {searchEnabled && (
            <SearchInput
              className={css["search"]}
              id="rules-search"
              inputClassName={css["search-input"]}
              keybind="/"
              label={searchPlaceholder}
              onValueChange={onSearchChange}
              placeholder={searchPlaceholder}
              ref={searchRef}
              value={searchInput}
            />
          )}
          <Button
            aria-expanded={panelOpen}
            aria-label={panelLabel}
            className={css["panel-toggle"]}
            iconOnly
            onClick={() => setPanelOpen(true)}
            size="lg"
            tooltip={panelLabel}
          >
            {panelIcon}
            {panelActive && <span className={css["panel-active"]} />}
          </Button>
        </div>

        {searchEnabled && <div className={css["status"]}>{view.status}</div>}

        <div className={css["content"]}>{view.content}</div>
      </main>

      <aside
        aria-label={panelLabel}
        className={cx(css["panel"], panelOpen && css["open"])}
      >
        <div className={css["panel-header"]}>
          <Button
            aria-label={t("rules.close_panel")}
            iconOnly
            onClick={onClosePanel}
            variant="bare"
          >
            <XIcon />
          </Button>
        </div>
        <div className={css["panel-scroll"]}>{view.panel}</div>
      </aside>

      {panelOpen && (
        <button
          aria-label={t("rules.close_panel")}
          className={css["backdrop"]}
          onClick={onClosePanel}
          type="button"
        />
      )}
    </div>
  );
}
