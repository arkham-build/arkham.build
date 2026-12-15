export function patchFlavorText<
  T extends { code: string; flavor?: string | null },
>(card: T): T {
  if (card.code !== "60468" || !card.flavor) return card;

  return {
    ...card,
    flavor: card.flavor.replaceAll("[", "&#91;").replaceAll("]", "&#93;"),
  };
}
