import type { Deck } from "@arkham-build/shared";
import { ArrowLeftIcon, HouseIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useSearchParams } from "wouter";
import { CardListContainer } from "@/components/card-list/card-list-container";
import { CardModalProvider } from "@/components/card-modal/card-modal-provider";
import { DeckCollection } from "@/components/deck-collection/deck-collection";
import { Filters } from "@/components/filters/filters";
import { Button } from "@/components/ui/button";
import { HotkeyTooltip } from "@/components/ui/hotkey";
import { PageTitle } from "@/components/ui/page-title";
import { useToast } from "@/components/ui/toast.hooks";
import { ListLayout } from "@/layouts/list-layout";
import { ListLayoutContextProvider } from "@/layouts/list-layout-context-provider";
import { useImportDecksMutation } from "@/queries/mutations/decks";
import { useStore } from "@/store";
import { parseDeckJson } from "@/store/lib/deck-io";
import { selectIsInitialized } from "@/store/selectors/shared";
import { useHotkey } from "@/utils/use-hotkey";
import { BROWSE_HOTKEY } from "@/utils/constants";
import { HomeHub } from "./index/home-hub";
import { LeaveBrowseHint } from "./index/leave-browse-hint";
import { RandomCardButton } from "./index/random-card-button";
import { useSaveHomeView } from "./index/use-save-home-view";

function Index() {
  const { t } = useTranslation();

  usePasteDeckImport();

  const activeListId = useStore((state) => state.activeList);
  const isInitalized = useStore(selectIsInitialized);
  const setActiveList = useStore((state) => state.setActiveList);

  useEffect(() => {
    setActiveList("index");
  }, [setActiveList]);

  const ready = isInitalized && !!activeListId?.startsWith("index");
  const { browsing, classic, enterBrowse, leaveBrowse } = useBrowseMode(ready);

  useHotkey(BROWSE_HOTKEY, browsing ? leaveBrowse : enterBrowse, {
    disabled: !ready || classic,
  });

  if (!ready) return null;

  const onSearchValueChange = (value: string) => {
    if (value) enterBrowse();
  };

  return (
    <CardModalProvider>
      <PageTitle>{t("browse.title")}</PageTitle>
      <ListLayoutContextProvider>
        <ListLayout
          filters={browsing ? <Filters targetDeck={undefined} /> : undefined}
          mastheadNav={<RandomCardButton />}
          sidebar={<DeckCollection />}
          sidebarWidthMax="var(--sidebar-width-one-col)"
        >
          {(props) => (
            <CardListContainer
              {...props}
              replacementContent={
                browsing ? undefined : <HomeHub onBrowse={enterBrowse} />
              }
              searchProps={
                browsing
                  ? {
                      slotFlagsEnd: classic ? (
                        <SwitchToHubButton onSwitch={leaveBrowse} />
                      ) : (
                        <HotkeyTooltip
                          keybind={BROWSE_HOTKEY}
                          description={t("home.back_to_home")}
                        >
                          <Button onClick={leaveBrowse} size="sm">
                            <ArrowLeftIcon />
                            {t("home.back_to_home")}
                          </Button>
                        </HotkeyTooltip>
                      ),
                    }
                  : { hideFlags: true, onValueChange: onSearchValueChange }
              }
            />
          )}
        </ListLayout>
      </ListLayoutContextProvider>
      {browsing && !classic && <LeaveBrowseHint onLeave={leaveBrowse} />}
    </CardModalProvider>
  );
}

function SwitchToHubButton({ onSwitch }: { onSwitch: () => void }) {
  const { t } = useTranslation();
  const saveHub = useSaveHomeView("hub");
  const label = t("home.switch_to_hub");

  return (
    <Button
      aria-label={label}
      iconOnly
      onClick={() => {
        onSwitch();
        return saveHub();
      }}
      tooltip={label}
      variant="bare"
    >
      <HouseIcon />
    </Button>
  );
}

function useBrowseMode(ready: boolean) {
  const [, navigate] = useLocation();
  const [searchParams] = useSearchParams();
  const classic = useStore((state) => state.settings.homeView === "classic");
  const browsing = classic || searchParams.get("view") === "browse";

  const resetFilters = useStore((state) => state.resetFilters);
  const setSearchValue = useStore((state) => state.setSearchValue);
  const previousModeRef = useRef<"browse" | "hub">(undefined);

  useEffect(() => {
    if (!ready) return;

    if (!browsing && previousModeRef.current !== "hub") {
      resetFilters();
      setSearchValue("");
    }

    previousModeRef.current = browsing ? "browse" : "hub";
  }, [browsing, ready, resetFilters, setSearchValue]);

  const enterBrowse = () => {
    if (!browsing) navigate("/?view=browse");
  };

  const leaveBrowse = () => {
    navigate("/");
  };

  return { browsing, classic, enterBrowse, leaveBrowse };
}

function usePasteDeckImport() {
  const { t } = useTranslation();
  const toast = useToast();
  const { mutate: importDecks } = useImportDecksMutation();

  useEffect(() => {
    function onPaste(event: ClipboardEvent) {
      if (pasteTargetIsEditable(event)) return;

      const deck = parsePastedDeck(
        event.clipboardData?.getData("text/plain") ?? "",
      );
      if (!deck) return;

      event.preventDefault();
      importDecks([deck], {
        onError(error) {
          toast.show({
            children: t("deck_collection.import_error", {
              error: error instanceof Error ? error.message : "Unknown error",
            }),
            variant: "error",
          });
        },
      });
    }

    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [importDecks, t, toast]);
}

function pasteTargetIsEditable(event: ClipboardEvent) {
  return event
    .composedPath()
    .some(
      (target) =>
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        (target instanceof HTMLElement && target.isContentEditable),
    );
}

function parsePastedDeck(text: string): Deck | undefined {
  try {
    return parseDeckJson(text);
  } catch {
    return undefined;
  }
}

export default Index;
