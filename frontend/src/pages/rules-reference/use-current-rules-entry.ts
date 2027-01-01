import { useEffect, useSyncExternalStore } from "react";

const READING_LINE = 150;

let currentEntryId: string | undefined;
const listeners = new Set<() => void>();

function setCurrentEntryId(id: string | undefined) {
  if (id === currentEntryId) return;
  currentEntryId = id;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useIsCurrentRulesEntry(id: string) {
  return useSyncExternalStore(subscribe, () => currentEntryId === id);
}

export function useTrackCurrentRulesEntry() {
  useEffect(() => {
    let frame = 0;

    const update = () => {
      frame = 0;
      let id: string | undefined;

      for (const element of document.querySelectorAll<HTMLElement>(
        "[data-rules-entry]",
      )) {
        if (element.getBoundingClientRect().top > READING_LINE) break;
        id = element.dataset["rulesEntry"];
      }

      setCurrentEntryId(id);
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      setCurrentEntryId(undefined);
    };
  }, []);
}
