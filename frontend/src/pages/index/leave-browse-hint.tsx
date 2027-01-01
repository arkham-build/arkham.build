import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Keybind } from "@/components/ui/hotkey";
import { KeyHint } from "@/components/ui/key-hint";
import { FLOATING_PORTAL_ID } from "@/utils/constants";
import { inputFocused } from "@/utils/keyboard";

const HINT_DURATION_MS = 2500;

type Props = {
  onLeave: () => void;
};

export function LeaveBrowseHint(props: Props) {
  const { onLeave } = props;
  const { t } = useTranslation();

  const [hintId, setHintId] = useState(0);
  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  const leave = useEffectEvent(() => onLeave());

  useEffect(() => {
    function hideHint() {
      clearTimeout(hintTimerRef.current);
      hintTimerRef.current = undefined;
      setHintId(0);
    }

    function onKeyDown(evt: KeyboardEvent) {
      if (evt.key !== "Escape" || escapeHandledElsewhere()) return;

      if (hintTimerRef.current) {
        hideHint();
        leave();
        return;
      }

      setHintId((id) => id + 1);
      hintTimerRef.current = setTimeout(hideHint, HINT_DURATION_MS);
    }

    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      clearTimeout(hintTimerRef.current);
      hintTimerRef.current = undefined;
    };
  }, []);

  if (!hintId) return null;

  return (
    <KeyHint durationMs={HINT_DURATION_MS} key={hintId}>
      <Trans
        i18nKey="home.leave_browse_hint"
        t={t}
        components={{ key: <Keybind keybind="escape" alwaysVisible /> }}
      />
    </KeyHint>
  );
}

function escapeHandledElsewhere() {
  const portal = document.getElementById(FLOATING_PORTAL_ID);
  if (portal?.querySelector(":scope > * > :not([data-floating-passive])")) {
    return true;
  }

  return inputFocused() && document.activeElement?.id !== "card-search-input";
}
