import { XIcon } from "lucide-react";
import { useDeferredValue, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { SearchInput } from "@/components/ui/search-input";
import { cx } from "@/utils/cx";
import { useHotkey } from "@/utils/use-hotkey";
import { useMedia } from "@/utils/use-media";
import css from "./rules-document.module.css";
import { isRulesSearchActive } from "./rules-search";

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
  const [returnFocus, setReturnFocus] = useState(true);

  const floatingPanel = useMedia("(width < 52rem)");
  if (panelOpen && !floatingPanel) setPanelOpen(false);

  const search = useDeferredValue(searchInput);
  const searchEnabled = !!searchPlaceholder;
  const view = render(search);

  const searchRef = useRef<HTMLInputElement>(null);

  const onPanelOpenChange = (open: boolean) => {
    if (open) setReturnFocus(true);
    setPanelOpen(open);
  };

  const onClosePanel = () => {
    setPanelOpen(false);
  };

  const onDrawerClick = (evt: React.MouseEvent) => {
    if (evt.target instanceof Element && evt.target.closest('a[href^="#"]')) {
      setReturnFocus(false);
      setPanelOpen(false);
    }
  };

  const onSearchChange = (value: string) => {
    if (isRulesSearchActive(value) || isRulesSearchActive(searchInput)) {
      window.scrollTo({ top: 0 });
    }

    setSearchInput(value);
  };

  useEffect(() => {
    const onHashChange = () => {
      setReturnFocus(false);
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

  useHotkey("/", () => searchRef.current?.focus(), {
    disabled: !searchEnabled,
  });

  return (
    <Dialog onOpenChange={onPanelOpenChange} open={panelOpen}>
      <div className={css["document"]}>
        {!floatingPanel && (
          <aside aria-label={panelLabel} className={css["panel"]}>
            <div className={css["panel-scroll"]}>{view.panel}</div>
          </aside>
        )}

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
            <DialogTrigger asChild>
              <Button
                aria-expanded={panelOpen}
                aria-label={panelLabel}
                className={css["panel-toggle"]}
                iconOnly
                size="lg"
                tooltip={panelLabel}
              >
                {panelIcon}
                {panelActive && <span className={css["panel-active"]} />}
              </Button>
            </DialogTrigger>
          </div>

          {searchEnabled && <div className={css["status"]}>{view.status}</div>}

          <div className={css["content"]}>{view.content}</div>
        </main>

        {floatingPanel && (
          <DialogContent
            aria-label={panelLabel}
            className={css["drawer"]}
            onClick={onDrawerClick}
            overlayClassName={css["overlay"]}
            returnFocus={returnFocus}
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
          </DialogContent>
        )}
      </div>
    </Dialog>
  );
}
