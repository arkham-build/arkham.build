import type { Deck } from "@arkham-build/shared";
import { ArrowLeftIcon, MegaphoneIcon, XIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useSearchParams } from "wouter";
import { CardListContainer } from "@/components/card-list/card-list-container";
import { CardModalProvider } from "@/components/card-modal/card-modal-provider";
import { DeckCollection } from "@/components/deck-collection/deck-collection";
import { Filters } from "@/components/filters/filters";
import { Button } from "@/components/ui/button";
import { PageTitle } from "@/components/ui/page-title";
import { useToast } from "@/components/ui/toast.hooks";
import { ListLayout } from "@/layouts/list-layout";
import { ListLayoutContextProvider } from "@/layouts/list-layout-context-provider";
import { useImportDecksMutation } from "@/queries/mutations/decks";
import { useStore } from "@/store";
import { parseDeckJson } from "@/store/lib/deck-io";
import { selectIsInitialized } from "@/store/selectors/shared";
import { cx } from "@/utils/cx";
import { HomeHub } from "./index/home-hub";
import { LeaveBrowseHint } from "./index/leave-browse-hint";
import { RandomCardButton } from "./index/random-card-button";
import css from "./index.module.css";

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
  const { browsing, enterBrowse, leaveBrowse } = useBrowseMode(ready);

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
                      slotFlagsEnd: (
                        <Button onClick={leaveBrowse} size="sm">
                          <ArrowLeftIcon />
                          {t("home.back_to_home")}
                        </Button>
                      ),
                    }
                  : { hideFlags: true, onValueChange: onSearchValueChange }
              }
            />
          )}
        </ListLayout>
      </ListLayoutContextProvider>
      {browsing && <LeaveBrowseHint onLeave={leaveBrowse} />}
    </CardModalProvider>
  );
}

function useBrowseMode(ready: boolean) {
  const [, navigate] = useLocation();
  const [searchParams] = useSearchParams();
  const browsing = searchParams.get("view") === "browse";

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

  return { browsing, enterBrowse, leaveBrowse };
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

// oxlint-disable-next-line no-unused-vars -- unused
function PreviewBanner() {
  const seen = useStore(
    (state) => state.settings.flags?.["seen-core-2026-val-reveal"],
  );

  const toggleFlag = useStore((state) => state.toggleFlag);
  if (seen) return null;

  return (
    <div className={cx(css["banner"], "background-mystic")}>
      <MegaphoneIcon />
      <p>
        Check out{" "}
        <a
          href="https://arkham.build/deck/view/mythYWGvtWuSfhh"
          target="_blank"
          rel="noreferrer"
          onClick={() => toggleFlag("seen-core-2026-val-reveal")}
        >
          Valentin1331's <i className="icon-mystic" /> reveal
        </a>{" "}
        for this year's preview season.
      </p>
      <Button
        iconOnly
        variant="bare"
        onClick={() => toggleFlag("seen-core-2026-val-reveal")}
        size="sm"
      >
        <XIcon />
      </Button>
    </div>
  );
}

export default Index;
