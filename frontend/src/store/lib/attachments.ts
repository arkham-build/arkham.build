import type { Attachments, Card, Deck } from "@arkham-build/shared";
import { cardLimit } from "@/utils/card-utils";
import type { AttachmentQuantities } from "../slices/deck-edits.types";
import type { Metadata } from "../slices/metadata.types";
import { filterAttribute } from "./filtering";
import type { ResolvedDeck } from "./types";

export function getAttachableCards(deck: Deck, metadata: Metadata) {
  const attachableCards: Record<string, Attachments> = {};

  const slots = {
    ...deck.slots,
    [deck.investigator_code]: 1,
  };

  for (const [code, quantity] of Object.entries(slots)) {
    if (quantity > 0) {
      const card = metadata.cards[code];
      if (card?.attachments) {
        attachableCards[code] = card.attachments;
      }
    }
  }

  return attachableCards;
}

export function canAttach(card: Card, definition: Attachments) {
  const traitsMatch =
    !definition.traits?.length ||
    definition.traits.some((trait) => card.real_traits?.includes(trait));

  const filtersMatch =
    definition.filters?.every((attributeFilter) =>
      filterAttribute(attributeFilter)(card),
    ) ?? true;

  return (
    definition.code !== card.code &&
    traitsMatch &&
    filtersMatch &&
    !card.permanent
  );
}

export function attachmentLimit(card: Card, quantityInDeck: number) {
  return Math.min(quantityInDeck, cardLimit(card));
}

export function attachmentDefinitionLimit(
  card: Card,
  quantityInDeck: number,
  attachmentDefinitionLimit: number | undefined | null,
) {
  return Math.min(
    attachmentLimit(card, quantityInDeck),
    attachmentDefinitionLimit ?? Number.MAX_SAFE_INTEGER,
  );
}

export function clampAttachmentQuantity(
  edits: AttachmentQuantities | undefined,
  attachments: AttachmentQuantities,
  code: string,
  inDeck: number,
) {
  const next = structuredClone(edits ?? {});

  let totalCount = 0;

  for (const [targetCode, entries] of Object.entries(attachments)) {
    for (const [attachmentCode, quantity] of Object.entries(entries)) {
      if (attachmentCode === code) {
        if (quantity + totalCount >= inDeck) {
          const attached = Math.max(0, inDeck - totalCount);
          totalCount += attached;
          next[targetCode] ??= {};
          next[targetCode][attachmentCode] = attached;
        } else {
          totalCount += quantity;
        }
      }
    }
  }

  return next;
}

/** Upgrade attached copies first and downgrade them last. */
export function moveAttachments(
  edits: AttachmentQuantities | undefined,
  deck: ResolvedDeck,
  from: string,
  to: Card,
  delta: number,
) {
  const next = structuredClone(edits ?? {});
  const current = deck.slots[to.code] ?? 0;
  const quantity = attachmentLimit(to, current + Math.abs(delta));

  const attachedTo = (targetCode: string, code: string) =>
    next[targetCode]?.[code] ?? deck.attachments?.[targetCode]?.[code] ?? 0;

  const capacity = Object.keys({ ...deck.attachments, ...next }).reduce(
    (acc, targetCode) => acc - attachedTo(targetCode, to.code),
    quantity,
  );
  let available = Math.min(quantity - current, capacity);

  for (const definition of deck.availableAttachments) {
    if (!canAttach(to, definition)) continue;

    const original = deck.attachments?.[definition.code]?.[from] ?? 0;
    const movable =
      delta > 0 ? original : original - attachedTo(definition.code, from);

    const attached = attachedTo(definition.code, to.code);

    const moved = Math.min(
      movable,
      available,
      attachmentDefinitionLimit(to, quantity, definition.limit) - attached,
    );

    if (moved <= 0) continue;

    next[definition.code] ??= {};
    if (delta > 0) next[definition.code][from] = original - moved;
    next[definition.code][to.code] = attached + moved;
    available -= moved;
  }

  return next;
}
