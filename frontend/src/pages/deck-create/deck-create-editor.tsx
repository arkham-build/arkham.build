import type { Card, StorageProvider } from "@arkham-build/shared";
import type { TFunction } from "i18next";
import { ArrowRightLeftIcon, Settings2Icon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation } from "wouter";
import { LimitedCardPoolField } from "@/components/limited-card-pool/limited-card-pool-field";
import { SealedDeckField } from "@/components/limited-card-pool/sealed-deck-field";
import { ListCard } from "@/components/list-card/list-card";
import { TabooSelect } from "@/components/taboo-select";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import { PageTitle } from "@/components/ui/page-title";
import type { SelectOption } from "@/components/ui/select";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast.hooks";
import { useCreateDeckMutation } from "@/queries/mutations/decks";
import { useStore } from "@/store";
import { decodeSelections } from "@/store/lib/deck-meta";
import type { CardWithRelations } from "@/store/lib/types";
import {
  selectDeckCreateChecked,
  selectDeckCreateInvestigators,
  selectDeckCreateStorageProviderOptions,
} from "@/store/selectors/deck-create";
import { selectLimitedPoolPacks } from "@/store/selectors/lists";
import { selectStarterDeckForInvestigator } from "@/store/selectors/starter-decks";
import { isEmpty } from "@/utils/is-empty";
import { useGoBack } from "@/utils/use-go-back";
import { useAccentColor } from "../../utils/use-accent-color";
import { SelectionEditor } from "../deck-edit/editor/selection-editor";
import { useSaveSettings } from "../settings/use-save-settings";
import css from "./deck-create.module.css";

export function DeckCreateEditor() {
  const { t } = useTranslation();

  const deckCreate = useStore(selectDeckCreateChecked);
  const { back, investigator } = useStore(selectDeckCreateInvestigators);

  const settings = useStore((state) => state.settings);

  const setTitle = useStore((state) => state.deckCreateSetTitle);
  const setTabooSet = useStore((state) => state.deckCreateSetTabooSet);
  const setSelection = useStore((state) => state.deckCreateSetSelection);
  const setProvider = useStore((state) => state.deckCreateSetProvider);
  const setApplyUltimatumOfChaos = useStore(
    (state) => state.deckCreateSetApplyUltimatumOfChaos,
  );
  const setApplyStarterDeck = useStore(
    (state) => state.deckCreateSetApplyStarterDeck,
  );

  const starterDeck = useStore((state) =>
    selectStarterDeckForInvestigator(state, deckCreate.investigatorCode),
  );

  const onDeckCreate = useCreateDeck();

  const goBack = useGoBack();

  const setInvestigatorCode = useStore(
    (state) => state.deckCreateSetInvestigatorCode,
  );

  const onInputChange = (evt: React.ChangeEvent<HTMLInputElement>) => {
    if (evt.target instanceof HTMLInputElement) {
      setTitle(evt.target.value);
    }
  };

  const onTabooSetChange = (evt: React.ChangeEvent<HTMLSelectElement>) => {
    if (evt.target instanceof HTMLSelectElement) {
      const value = evt.target.value;
      setTabooSet(value ? Number.parseInt(value, 10) : undefined);
    }
  };

  const onInvestigatorChange = (evt: React.ChangeEvent<HTMLSelectElement>) => {
    if (evt.target instanceof HTMLSelectElement) {
      const side = evt.target.getAttribute("data-side") as "front" | "back";
      const value = evt.target.value;
      setInvestigatorCode(value, side);
    }
  };

  const onChangeSelection = (evt: React.ChangeEvent<HTMLSelectElement>) => {
    if (evt.target instanceof HTMLSelectElement) {
      const key = evt.target.dataset.field;
      const value = evt.target.value;
      if (key) setSelection(key, value);
    }
  };

  const { isPending: isSavingSettings, saveSettings } = useSaveSettings({
    settings: {
      ...settings,
      defaultStorageProvider: deckCreate.provider as StorageProvider,
    },
  });

  const onStorageDefaultChange = async () => {
    await saveSettings();
  };

  const investigatorActionRenderer = (card: Card) => (
    <Button size="sm" onClick={() => setInvestigatorCode(card.code)}>
      <ArrowRightLeftIcon />
      {t("deck_edit.config.version.switch")}
    </Button>
  );

  const selections = decodeSelections(back, deckCreate.selections);
  const cssVariables = useAccentColor(investigator.card);

  const storageProviderOptions = useStore(
    selectDeckCreateStorageProviderOptions,
  );

  const providerChanged = false;
  // XXX: when arkhamdb is stable again => deckCreate.provider !== settings.defaultStorageProvider;

  return (
    <div className={css["editor"]} style={cssVariables}>
      <PageTitle>
        {t("deck_create.title", { name: investigator.card.real_name })}
      </PageTitle>
      <Field full>
        <FieldLabel htmlFor="provider">
          {t("deck_edit.config.storage_provider.title")}
        </FieldLabel>
        <Select
          data-testid="create-provider"
          name="provider"
          options={storageProviderOptions}
          onChange={(evt) => {
            setProvider(evt.target.value as StorageProvider);
          }}
          required
          value={deckCreate.provider as string}
        />
        {providerChanged && (
          <Button
            className={css["provider-default"]}
            data-testid="create-provider-set-default"
            disabled={isSavingSettings}
            onClick={onStorageDefaultChange}
            size="xs"
            variant="primary"
          >
            <Settings2Icon />
            {t("common.set_as_default")}
          </Button>
        )}
      </Field>
      <Field full>
        <FieldLabel htmlFor="title">{t("deck_edit.config.name")}</FieldLabel>
        <input
          data-testid="create-title"
          name="title"
          onChange={onInputChange}
          type="text"
          value={deckCreate.title}
        />
      </Field>

      <Field full>
        <FieldLabel htmlFor="create-taboo">
          {t("deck_edit.config.taboo")}
        </FieldLabel>
        <TabooSelect
          id="create-taboo"
          onChange={onTabooSetChange}
          value={deckCreate.tabooSetId}
        />
      </Field>

      {investigator.relations?.parallel && (
        <div className={css["parallel-selections"]}>
          <Field full>
            <FieldLabel htmlFor="investigator-front">
              {t("deck_edit.config.sides.investigator_front")}
            </FieldLabel>
            <Select
              data-side="front"
              data-testid="create-investigator-front"
              name="investigator-front"
              onChange={onInvestigatorChange}
              options={getInvestigatorOptions(investigator, "front", t)}
              required
              value={deckCreate.investigatorFrontCode}
            />
          </Field>
          <Field full>
            <FieldLabel htmlFor="investigator-back">
              {t("deck_edit.config.sides.investigator_back")}
            </FieldLabel>
            <Select
              data-side="back"
              data-testid="create-investigator-back"
              name="investigator-back"
              onChange={onInvestigatorChange}
              options={getInvestigatorOptions(investigator, "back", t)}
              required
              value={deckCreate.investigatorBackCode}
            />
          </Field>
        </div>
      )}

      {selections && (
        <SelectionEditor
          onChangeSelection={onChangeSelection}
          selections={selections}
        />
      )}

      {!isEmpty(investigator.relations?.otherVersions) && (
        <Field>
          <FieldLabel>{t("deck_edit.config.version.title")}</FieldLabel>
          <ListCard
            card={investigator.relations.otherVersions[0].card}
            size="sm"
            omitBorders
            renderCardExtra={investigatorActionRenderer}
          />
        </Field>
      )}

      <DeckCreateCardPool investigator={investigator.card} />

      <div className={css["create-options"]}>
        <Checkbox
          checked={deckCreate.applyUltimatumOfChaos}
          data-testid="create-use-ultimatum-of-chaos"
          label={t("deck_create.use_ultimatum_of_chaos")}
          onCheckedChange={setApplyUltimatumOfChaos}
        />
        {starterDeck && (
          <Checkbox
            checked={deckCreate.applyStarterDeck}
            data-testid="create-apply-starter-deck"
            label={t("deck_create.use_starter_deck")}
            onCheckedChange={setApplyStarterDeck}
          />
        )}
      </div>

      <nav className={css["editor-nav"]}>
        <Button
          data-testid="create-save"
          onClick={onDeckCreate}
          variant="primary"
        >
          {t("deck.actions.create")}
        </Button>
        <Button onClick={goBack} type="button" variant="bare">
          {t("common.cancel")}
        </Button>
      </nav>
    </div>
  );
}

function useCreateDeck() {
  const { t } = useTranslation();
  const toast = useToast();
  const [, navigate] = useLocation();
  const createDeckMutation = useCreateDeckMutation();

  return async () => {
    const toastId = toast.show({
      children: t("deck_create.loading"),
      variant: "loading",
    });

    try {
      const id = await createDeckMutation.mutateAsync();
      navigate(`/deck/edit/${id}`, { replace: true });
      toast.dismiss(toastId);
    } catch (err) {
      toast.dismiss(toastId);
      toast.show({
        children: t("deck_create.error", { error: (err as Error).message }),
        variant: "error",
      });
    }
  };
}

function getInvestigatorOptions(
  investigator: CardWithRelations,
  type: "front" | "back",
  t: TFunction,
): SelectOption[] {
  return [
    {
      value: investigator.card.code,
      label: t(`deck_edit.config.sides.original_${type}`),
    },
    {
      value: investigator.relations?.parallel?.card.code as string,
      label: t(`deck_edit.config.sides.parallel_${type}`),
    },
  ];
}

function DeckCreateCardPool({ investigator }: { investigator: Card }) {
  const { t } = useTranslation();

  const setCardPool = useStore((state) => state.deckCreateSetCardPool);
  const setSealedDeck = useStore((state) => state.deckCreateSetSealed);

  const deckCreate = useStore((state) => state.deckCreate);

  const sealedDeck = deckCreate?.sealed
    ? {
        name: deckCreate.sealed.name,
        cards: deckCreate.sealed.cards,
      }
    : undefined;

  const selectedPacks = useStore((state) =>
    selectLimitedPoolPacks(state, deckCreate?.cardPool),
  );

  const selectedItems = selectedPacks.map((p) => p.code);

  return (
    <Field className={css["card-pool"]} full>
      <FieldLabel>{t("deck_edit.config.card_pool.section_title")}</FieldLabel>
      <LimitedCardPoolField
        investigator={investigator}
        onValueChange={setCardPool}
        selectedItems={selectedItems}
      />
      <SealedDeckField onValueChange={setSealedDeck} value={sealedDeck} />
    </Field>
  );
}
