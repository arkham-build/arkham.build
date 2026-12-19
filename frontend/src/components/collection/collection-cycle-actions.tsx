import { MinusIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import css from "./collection.module.css";

type Props = {
  cycleCode: string;
  onToggleCycle: (evt: React.MouseEvent) => void;
  reprint?: boolean;
};

export function CollectionCycleActions(props: Props) {
  const { cycleCode, onToggleCycle, reprint } = props;
  const testId = `collection-cycle-${cycleCode}${reprint ? "-reprint" : ""}`;

  return (
    <div className={css["cycle-actions"]}>
      <Button
        data-cycle={cycleCode}
        data-reprint={reprint ? "true" : "false"}
        data-testid={`${testId}-select`}
        data-val={1}
        onClick={onToggleCycle}
        iconOnly
        type="button"
        variant="bare"
      >
        <PlusIcon />
      </Button>
      <Button
        data-cycle={cycleCode}
        data-val={0}
        data-reprint={reprint ? "true" : "false"}
        data-testid={`${testId}-clear`}
        onClick={onToggleCycle}
        iconOnly
        type="button"
        variant="bare"
      >
        <MinusIcon />
      </Button>
    </div>
  );
}
