import { useRef, useState } from "react";
import { useStore } from "@/store";
import type { CardFormat } from "./cards-to-markdown";
import {
  type CardOrigin,
  NotesRichTextEditorContext,
  type ToolbarPopover,
} from "./notes-rte-context";

export function NotesRichTextEditorContextProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const { defaultOrigin, defaultFormat } = useStore(
    (state) => state.settings.notesEditor,
  );

  const [cardOrigin, setCardOrigin] = useState<CardOrigin>(defaultOrigin);
  const [cardFormat, setCardFormat] = useState<CardFormat>(defaultFormat);
  const [popoverOpen, setPopoverOpen] = useState<ToolbarPopover | undefined>(
    undefined,
  );

  const insertTextAtCaret = (text: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    if (document.activeElement !== textarea) {
      textarea.focus();
    }

    // oxlint-disable-next-line typescript/no-deprecated -- only API that keeps the native undo stack.
    document.execCommand("insertText", false, text);

    textarea.dispatchEvent(
      new Event("input", {
        bubbles: true,
        cancelable: true,
      }),
    );

    setTimeout(() => {
      if (document.activeElement !== textarea) {
        textarea.focus();
      }
    });
  };

  const settingsChanged =
    defaultFormat !== cardFormat || defaultOrigin !== cardOrigin;

  const contextValue = {
    textareaRef,
    insertTextAtCaret,
    cardOrigin,
    cardFormat,
    popoverOpen,
    settingsChanged,
    setCardOrigin,
    setCardFormat,
    setPopoverOpen,
  };

  return (
    <NotesRichTextEditorContext value={contextValue}>
      {children}
    </NotesRichTextEditorContext>
  );
}
