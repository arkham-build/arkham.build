import { type Id, SPECIAL_CARD_CODES } from "@arkham-build/shared";
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  CopyIcon,
  DicesIcon,
  EllipsisIcon,
  ExternalLinkIcon,
  FolderInputIcon,
  ImportIcon,
  PencilIcon,
  ShareIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react";
import { useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Link, useLocation, useSearch } from "wouter";
import { DeckConflictPanel } from "@/components/deck-conflict/deck-conflict-panel";
import { DeckInvestigator } from "@/components/deck-investigator/deck-investigator";
import { MoveDecksDialog } from "@/components/folders/move-decks-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { DropdownButton, DropdownMenu } from "@/components/ui/dropdown-menu";
import { Notice } from "@/components/ui/notice";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useToast } from "@/components/ui/toast.hooks";
import { UpgradeModal } from "@/pages/deck-view/upgrade-modal";
import { useImportSharedDeckMutation } from "@/queries/mutations/decks";
import { useStore } from "@/store";
import { isSyncedStorageProvider } from "@/store/lib/sync";
import type { ResolvedDeck } from "@/store/lib/types";
import { selectDeckCreateStorageProviderOptions } from "@/store/selectors/deck-create";
import type { History } from "@/store/selectors/decks";
import { selectDeckHasConflict } from "@/store/selectors/sync";
import { localizeArkhamDBBaseUrl } from "@/utils/arkhamdb";
import { cx } from "@/utils/cx";
import { useHotkey } from "@/utils/use-hotkey";
import { DeckDetail, DeckDetails } from "../deck-details";
import { DeckInvestigatorModal } from "../deck-investigator/deck-investigator-modal";
import { SuziStandaloneSetup } from "../suzi-standalone-setup/suzi-standalone-setup";
import { CopyToClipboard } from "../ui/copy-to-clipboard";
import { HotkeyTooltip } from "../ui/hotkey";
import type { DeckDisplayType } from "./deck-display";
import { LatestUpgrade } from "./deck-history/latest-upgrade";
import {
  useChangeArchiveStatus,
  useDeleteDeck,
  useDeleteUpgrade,
  useDuplicateDeck,
  useExportJson,
  useExportText,
  useUploadDeckToProvider,
} from "./hooks";
import css from "./sidebar.module.css";
import type { DeckOrigin } from "./types";

type Props = {
  className?: string;
  history?: History;
  innerClassName?: string;
  origin: DeckOrigin;
  deck: ResolvedDeck;
  type: DeckDisplayType;
};

const uploadProviders = ["account", "arkhamdb"] as const;
type UploadProvider = (typeof uploadProviders)[number];

export function Sidebar(props: Props) {
  const { className, history, innerClassName, origin, deck, type } = props;

  return (
    <div className={className}>
      <div className={cx(css["container"], innerClassName)}>
        <DeckInvestigator deck={deck} size="tooltip" titleLinks="dialog" />
        <DialogContent>
          <DeckInvestigatorModal deck={deck} readonly />
        </DialogContent>

        <SidebarActions
          deck={deck}
          history={history}
          origin={origin}
          type={type}
        />
        <DeckDetails deck={deck} />
        {origin === "local" && <SidebarUpgrade deck={deck} />}
        <Sharing deck={deck} type={type} />
      </div>
    </div>
  );
}

function SidebarUpgrade(props: { deck: ResolvedDeck }) {
  const { deck } = props;
  const { t } = useTranslation();

  if (!deck.previous_deck) return null;

  return (
    <section data-testid="view-latest-upgrade">
      <DeckDetail
        as="div"
        icon={<i className="icon-upgrade" />}
        label={t("deck.latest_upgrade.title")}
      >
        <LatestUpgrade deck={deck} readonly />
      </DeckDetail>
    </section>
  );
}

function SidebarActions(props: {
  origin: DeckOrigin;
  deck: ResolvedDeck;
  history?: History;
  type: DeckDisplayType;
}) {
  const { history, origin, deck, type } = props;

  const { t } = useTranslation();
  const [, navigate] = useLocation();
  const search = useSearch();
  const toast = useToast();

  const [actionsOpen, setActionsOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);

  const hasSyncConflict = useStore((state) =>
    selectDeckHasConflict(state, deck.id),
  );

  const [upgradeModalOpen, setUpgradeModalOpen] = useState(
    origin === "local" &&
      search.includes("upgrade") &&
      !deck.next_deck &&
      !hasSyncConflict,
  );

  const deleteDeck = useDeleteDeck();

  const onDelete = () => deleteDeck(deck.id);

  const deleteUpgrade = useDeleteUpgrade();

  const onDeleteUpgrade = () => deleteUpgrade(deck.id);

  const onDeleteLatest = () => {
    if (deck.previous_deck) {
      void deleteUpgrade(deck.id).catch(console.error);
    } else {
      void onDelete().catch(console.error);
    }
  };

  const exportJson = useExportJson();

  const onExportJson = () => exportJson(deck.originalDeck);

  const exportText = useExportText();

  const onExportText = () => exportText(deck);

  const duplicateDeck = useDuplicateDeck();

  const onDuplicate = () => {
    setActionsOpen(false);
    void duplicateDeck(deck.id).catch(console.error);
  };

  const uploadDeckToProvider = useUploadDeckToProvider();

  const onUpload = (provider: UploadProvider) => {
    setActionsOpen(false);
    void uploadDeckToProvider(deck.id, provider);
  };

  const onUpgradeModalOpenChange = (val: boolean) => {
    setUpgradeModalOpen(val);
    if (!val && window.location.hash.includes("upgrade")) {
      window.history.replaceState(null, "", " ");
    }
  };

  const onOpenUpgradeModal = () => {
    if (hasSyncConflict) return;
    setUpgradeModalOpen(true);
  };

  const onEdit = () => {
    navigate(`/deck/edit/${deck.id}`);
  };

  const importSharedDeckMutation = useImportSharedDeckMutation();

  const { isArchived, toggleArchived } = useChangeArchiveStatus(deck.id);

  const onImport = async () => {
    try {
      const id = await importSharedDeckMutation.mutateAsync({ deck, type });

      navigate(`/deck/view/${id}`);
    } catch (err) {
      toast.show({
        children: t("deck_view.import_failed", {
          error: (err as Error).message,
        }),
        variant: "error",
      });
    }
  };

  const isReadOnly = !!deck.next_deck;
  const isLocal = origin === "local";
  const isLocalOnly = isLocal && !deck.source;

  const storageProviderOptions = useStore(
    selectDeckCreateStorageProviderOptions,
  );
  const availableUploadProviders = uploadProviders.filter((provider) =>
    storageProviderOptions.some((option) => option.value === provider),
  );

  useHotkey("e", onEdit, {
    disabled: hasSyncConflict || isReadOnly || !isLocal,
  });
  useHotkey("u", onOpenUpgradeModal, {
    disabled: hasSyncConflict || isReadOnly || !isLocal,
  });
  useHotkey("cmd+a", toggleArchived, { disabled: !isLocal });
  useHotkey("cmd+backspace", onDelete, { disabled: isReadOnly || !isLocal });
  useHotkey("cmd+shift+backspace", onDeleteLatest, {
    disabled: hasSyncConflict || isReadOnly || !isLocal,
  });
  useHotkey("cmd+i", onImport, { disabled: isLocal });
  useHotkey("cmd+d", onDuplicate, { disabled: !isLocal });

  const originPrefix = origin !== "share" ? `/${type}/view/` : "/share/";

  const nextDeck = isReadOnly ? `${originPrefix}${deck.next_deck}` : undefined;

  const latestId = history?.[0]?.id;
  const latestDeck =
    latestId && deck.id !== latestId ? `${originPrefix}${latestId}` : undefined;

  return (
    <>
      {(nextDeck || latestDeck) && (
        <Notice variant="info">
          {nextDeck && (
            <Trans
              t={t}
              i18nKey="deck_view.newer_version"
              components={{ a: <Link href={nextDeck} /> }}
            />
          )}
          {latestDeck && (
            <>
              {" "}
              <Trans
                t={t}
                i18nKey="deck_view.latest_version"
                components={{ a: <Link href={latestDeck} /> }}
              />
            </>
          )}
        </Notice>
      )}
      {hasSyncConflict && <DeckConflictPanel deckId={deck.id} />}
      <div className={css["actions"]}>
        {origin === "local" ? (
          <>
            <Link to={`/deck/edit/${deck.id}`} asChild>
              <HotkeyTooltip keybind="e" description={t("deck.actions.edit")}>
                <Button
                  data-testid="view-edit"
                  disabled={isReadOnly || hasSyncConflict}
                  as="a"
                  full
                  tooltip={
                    hasSyncConflict
                      ? t("deck_sync.conflict.edit_locked")
                      : undefined
                  }
                >
                  <PencilIcon /> {t("deck.actions.edit_short")}
                </Button>
              </HotkeyTooltip>
            </Link>
            <Dialog
              onOpenChange={onUpgradeModalOpenChange}
              open={upgradeModalOpen}
            >
              <HotkeyTooltip
                keybind="u"
                description={t("deck.actions.upgrade")}
              >
                <DialogTrigger asChild>
                  <Button
                    data-testid="view-upgrade"
                    disabled={hasSyncConflict || isReadOnly}
                    full
                    tooltip={
                      hasSyncConflict
                        ? t("deck_sync.conflict.edit_locked")
                        : undefined
                    }
                  >
                    <i className="icon-xp-bold" />{" "}
                    {t("deck.actions.upgrade_short")}
                  </Button>
                </DialogTrigger>
              </HotkeyTooltip>
              <DialogContent>
                <UpgradeModal deck={deck} />
              </DialogContent>
            </Dialog>
          </>
        ) : (
          <HotkeyTooltip
            keybind="cmd+i"
            description={t("deck_view.actions.import")}
          >
            <Button full onClick={onImport} data-testid="share-import">
              <ImportIcon /> {t("deck_view.actions.import")}
            </Button>
          </HotkeyTooltip>
        )}
        <Dialog>
          <Popover
            modal
            placement="bottom-start"
            open={actionsOpen}
            onOpenChange={setActionsOpen}
          >
            <PopoverTrigger asChild>
              <Button
                variant="bare"
                data-testid="view-more-actions"
                aria-label={t("common.more_actions")}
              >
                <EllipsisIcon />
              </Button>
            </PopoverTrigger>
            <PopoverContent>
              <DropdownMenu>
                {deck.investigatorBack.card.code ===
                  SPECIAL_CARD_CODES.SUZI && (
                  <>
                    <DialogTrigger asChild>
                      <DropdownButton
                        data-testid="view-suzi-chaos-mode"
                        onClick={() => setActionsOpen(false)}
                      >
                        <DicesIcon />
                        {t("suzi_standalone_setup.title_short")}
                      </DropdownButton>
                    </DialogTrigger>

                    <hr />
                  </>
                )}
                {origin === "local" && (
                  <>
                    <DropdownButton
                      hotkey="cmd+d"
                      data-testid="view-duplicate"
                      onClick={onDuplicate}
                    >
                      <CopyIcon />
                      {t("deck.actions.duplicate_short")}
                    </DropdownButton>
                    {isLocalOnly &&
                      availableUploadProviders.map((provider) => (
                        <DropdownButton
                          key={provider}
                          data-testid={`view-upload-${provider}`}
                          onClick={() => onUpload(provider)}
                        >
                          <UploadIcon />
                          {provider === "account"
                            ? t("deck_view.actions.upload_account")
                            : t("deck_view.actions.upload", {
                                provider: t(
                                  `deck_edit.config.storage_provider.${provider}`,
                                ),
                              })}
                        </DropdownButton>
                      ))}
                    <DropdownButton
                      data-testid="view-move"
                      disabled={isReadOnly}
                      onClick={() => {
                        setActionsOpen(false);
                        setMoveOpen(true);
                      }}
                    >
                      <FolderInputIcon />
                      {t("deck.actions.move")}
                    </DropdownButton>
                    <DropdownButton
                      data-testid="view-archive"
                      hotkey="cmd+a"
                      onClick={toggleArchived}
                    >
                      {isArchived ? (
                        <>
                          <ArchiveRestoreIcon />
                          {t("deck.actions.unarchive")}
                        </>
                      ) : (
                        <>
                          <ArchiveIcon />
                          {t("deck.actions.archive")}
                        </>
                      )}
                    </DropdownButton>
                    <hr />
                  </>
                )}
                <DropdownButton
                  data-testid="view-export-json"
                  onClick={onExportJson}
                >
                  {t("deck.actions.export_json")}
                </DropdownButton>
                <DropdownButton
                  data-testid="view-export-text"
                  onClick={onExportText}
                >
                  {t("deck.actions.export_text")}
                </DropdownButton>
                {origin === "local" && (
                  <>
                    <hr />
                    {!!deck.previous_deck && (
                      <DropdownButton
                        data-testid="view-delete-upgrade"
                        disabled={hasSyncConflict || isReadOnly}
                        hotkey="cmd+shift+backspace"
                        onClick={onDeleteUpgrade}
                        tooltip={
                          hasSyncConflict
                            ? t("deck_sync.conflict.edit_locked")
                            : undefined
                        }
                      >
                        <i className="icon-xp-bold" />{" "}
                        {t("deck.actions.delete_upgrade")}
                      </DropdownButton>
                    )}
                    <DropdownButton
                      data-testid="view-delete"
                      disabled={isReadOnly}
                      hotkey="cmd+backspace"
                      onClick={onDelete}
                    >
                      <Trash2Icon /> {t("deck.actions.delete")}
                    </DropdownButton>
                  </>
                )}
              </DropdownMenu>
            </PopoverContent>
          </Popover>
          {deck.investigatorBack.card.code === SPECIAL_CARD_CODES.SUZI && (
            <DialogContent>
              <SuziStandaloneSetup deck={deck} />
            </DialogContent>
          )}
        </Dialog>
        <MoveDecksDialog
          deckIds={[deck.id]}
          onOpenChange={setMoveOpen}
          open={moveOpen}
        />
      </div>
    </>
  );
}

function Sharing(props: { deck: ResolvedDeck; type: DeckDisplayType }) {
  const { deck, type } = props;
  const { t } = useTranslation();
  const toast = useToast();

  const devModeEnabled = useStore((state) => state.settings.devModeEnabled);
  const storageProviderOptions = useStore(
    selectDeckCreateStorageProviderOptions,
  );

  const isSynced = isSyncedStorageProvider(deck.source);

  const availableUploadProviders = uploadProviders.filter((provider) =>
    storageProviderOptions.some((option) => option.value === provider),
  );

  const uploadDeckToProvider = useUploadDeckToProvider();

  const onUpload = (provider: UploadProvider) => {
    void uploadDeckToProvider(deck.id, provider);
  };

  const onAccountDeckArkhamDBUpload = () => {
    toast.show({
      children: t("deck.toasts.upload_requires_duplicate"),
      variant: "error",
    });
  };

  const canUploadAccountDeckToArkhamDB =
    deck.source === "account" && availableUploadProviders.includes("arkhamdb");

  return (
    <section className={css["details"]} data-testid="share">
      <DeckDetail
        as="div"
        icon={<ShareIcon />}
        label={t("deck_view.sharing.title")}
      >
        {isSynced ? (
          <div className={css["share"]}>
            <ShareInfo deck={deck} path={`/${type}/view/${deck.id}`} />
            <nav className={css["share-actions"]}>
              {devModeEnabled && (
                <DevModeApiLinkButton id={deck.id} type={type} />
              )}
              {canUploadAccountDeckToArkhamDB && (
                <Button
                  data-testid="share-upload-arkhamdb"
                  onClick={onAccountDeckArkhamDBUpload}
                  size="sm"
                >
                  <UploadIcon />
                  {t("deck_view.actions.upload", {
                    provider: t("deck_edit.config.storage_provider.arkhamdb"),
                  })}
                </Button>
              )}
              {deck.source === "arkhamdb" && (
                <Button
                  as="a"
                  href={`${localizeArkhamDBBaseUrl()}/${type}/view/${deck.id}`}
                  size="sm"
                  rel="noreferrer"
                  target="_blank"
                >
                  {t("deck_view.sharing.view_on_arkhamdb")}
                </Button>
              )}
            </nav>
          </div>
        ) : (
          <div className={css["share-empty"]}>
            <p>{t("deck_view.sharing.description")}</p>
            {availableUploadProviders.length > 0 && (
              <nav className={css["share-actions"]}>
                {availableUploadProviders.map((provider) => (
                  <Button
                    key={provider}
                    onClick={() => onUpload(provider)}
                    disabled={
                      provider !== "account" &&
                      !!(deck.previous_deck || deck.next_deck)
                    }
                    size="sm"
                  >
                    <UploadIcon />
                    {provider === "account"
                      ? t("deck_view.actions.upload_account")
                      : t("deck_view.actions.upload", {
                          provider: t(
                            `deck_edit.config.storage_provider.${provider}`,
                          ),
                        })}
                  </Button>
                ))}
              </nav>
            )}
          </div>
        )}
      </DeckDetail>
    </section>
  );
}

function ShareInfo(props: { deck: ResolvedDeck; path: string }) {
  const { deck, path } = props;
  const { t } = useTranslation();

  return (
    <>
      <p>
        <Trans
          t={t}
          i18nKey="deck_view.sharing.description_present"
          values={{
            provider: t(
              `deck_edit.config.storage_provider.${deck.source || "account"}`,
            ),
          }}
          components={{
            a: (
              // oxlint-disable-next-line jsx-a11y/anchor-has-content -- interpolation.
              <a
                data-testid="share-link"
                href={path}
                target="_blank"
                rel="noreferrer"
              />
            ),
          }}
        />
        <CopyToClipboard
          className={css["share-copy"]}
          text={`${window.location.origin}${path}`}
          variant="bare"
        />
      </p>
      <p>
        {t("deck.id")}: <code>{deck.id}</code>
        <CopyToClipboard
          className={css["share-copy"]}
          text={`${deck.id}`}
          variant="bare"
        />
      </p>
    </>
  );
}

function DevModeApiLinkButton({ id, type }: { id: Id; type: DeckDisplayType }) {
  const { t } = useTranslation();

  const url = new URL(`${import.meta.env.VITE_API_URL}/v1/public/share/${id}`);

  if (type === "decklist") {
    url.searchParams.set("type", "decklist");
  }

  return (
    <Button
      as="a"
      data-testid="share-api-link"
      href={url.toString()}
      rel="noreferrer"
      target="_blank"
      size="sm"
    >
      <ExternalLinkIcon />
      {t("deck_view.sharing.api_link")}
    </Button>
  );
}
