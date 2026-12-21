import { useEffect, useRef } from "react";

const LONG_PRESS_MS = 500;
const LONG_PRESS_MOVE_TOLERANCE_PX = 10;

type LongPressOptions = {
  enabled?: boolean;
};

export function useLongPress(
  onLongPress: () => void,
  { enabled = true }: LongPressOptions = {},
) {
  const timer = useRef<number>(undefined);
  const origin = useRef({ x: 0, y: 0 });
  const fired = useRef(false);

  const cancel = () => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
  };

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return {
    onPointerDown(evt: React.PointerEvent) {
      cancel();
      fired.current = false;

      if (!enabled || evt.pointerType !== "touch" || !isOwnEvent(evt)) return;

      origin.current = { x: evt.clientX, y: evt.clientY };
      timer.current = window.setTimeout(() => {
        timer.current = undefined;
        fired.current = true;
        onLongPress();
      }, LONG_PRESS_MS);
    },
    onPointerMove(evt: React.PointerEvent) {
      if (timer.current == null) return;

      const distance = Math.hypot(
        evt.clientX - origin.current.x,
        evt.clientY - origin.current.y,
      );
      if (distance > LONG_PRESS_MOVE_TOLERANCE_PX) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onContextMenu(evt: React.MouseEvent) {
      if (!isOwnEvent(evt)) return;
      if (timer.current != null || fired.current) evt.preventDefault();
    },
    onClickCapture(evt: React.MouseEvent) {
      if (!fired.current) return;
      fired.current = false;

      if (evt.detail === 0) return;

      evt.preventDefault();
      evt.stopPropagation();
    },
  };
}

function isOwnEvent(evt: React.SyntheticEvent) {
  return evt.target instanceof Node && evt.currentTarget.contains(evt.target);
}
