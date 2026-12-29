import {
  FloatingFocusManager,
  FloatingNode,
  FloatingPortal,
  FloatingTree,
  useFloatingParentNodeId,
  useMergeRefs,
  useTransitionStyles,
} from "@floating-ui/react";
import { isValidElement } from "react";
import { FLOATING_PORTAL_ID, MQ_REDUCED_MOTION } from "@/utils/constants";
import { cx } from "@/utils/cx";
import { useMedia } from "@/utils/use-media";
import type { PopoverOptions } from "./popover.hooks";
import {
  PopoverContext,
  usePopover,
  usePopoverContextChecked,
} from "./popover.hooks";
import { floatingTransitionStyles } from "./transition-styles";

type PopoverProps = {
  children: React.ReactNode;
} & PopoverOptions;

export function Popover(props: PopoverProps) {
  const parentId = useFloatingParentNodeId();

  if (parentId == null) {
    return (
      <FloatingTree>
        <PopoverNode {...props} />
      </FloatingTree>
    );
  }

  return <PopoverNode {...props} />;
}

function PopoverNode({
  children,
  modal = false,
  ...restOptions
}: PopoverProps) {
  // This can accept any props as options, e.g. `placement`,
  // or other positioning options.
  const popover = usePopover({ modal, ...restOptions });

  return (
    <FloatingNode id={popover.nodeId}>
      <PopoverContext value={popover}>{children}</PopoverContext>
    </FloatingNode>
  );
}

interface PopoverTriggerProps {
  children: React.ReactNode;
  asChild?: boolean;
}

export function PopoverTrigger({
  children,
  asChild = false,
  ref: propRef,
  ...props
}: React.HTMLProps<HTMLElement> & PopoverTriggerProps) {
  const context = usePopoverContextChecked();
  const childrenRef = isValidElement(children)
    ? (children.props as { ref?: React.Ref<unknown> }).ref
    : null;
  const ref = useMergeRefs([context.refs.setReference, propRef, childrenRef]);

  // `asChild` allows the user to pass any element as the anchor
  if (asChild && isValidElement(children)) {
    // oxlint-disable-next-line typescript/no-explicit-any -- safe.
    const child = children as React.ReactElement<any>;
    const { ref: _, ...childProps } = child.props;
    const Child = child.type;

    const referenceProps = context.getReferenceProps({
      ...props,
      ...childProps,
      className: cx(props.className, childProps.className),
      "data-state": context.open ? "open" : "closed",
    } as React.HTMLProps<Element>);

    return <Child key={child.key ?? undefined} {...referenceProps} ref={ref} />;
  }

  return (
    <button
      data-state={context.open ? "open" : "closed"}
      ref={ref}
      type="button"
      {...context.getReferenceProps(props as React.HTMLProps<Element>)}
    >
      {children}
    </button>
  );
}

export function PopoverContent({
  ref: propRef,
  style,
  ...props
}: React.HTMLProps<HTMLElement>) {
  const { context: floatingContext, ...context } = usePopoverContextChecked();
  const reducedMotion = useMedia(MQ_REDUCED_MOTION);

  const { isMounted, styles } = useTransitionStyles(
    floatingContext,
    floatingTransitionStyles(reducedMotion),
  );

  const ref = useMergeRefs([
    context.refs.setFloating,
    propRef,
  ] as React.Ref<HTMLDivElement>[]);

  if (!isMounted) return null;

  return (
    <FloatingPortal id={FLOATING_PORTAL_ID}>
      <FloatingFocusManager
        context={floatingContext}
        modal={context.modal}
        initialFocus={-1}
      >
        <div
          aria-describedby={context.descriptionId}
          ref={ref}
          style={{
            ...context.floatingStyles,
            ...(style as React.CSSProperties),
          }}
          {...context.getFloatingProps(props)}
        >
          <div style={styles}>{props.children}</div>
        </div>
      </FloatingFocusManager>
    </FloatingPortal>
  );
}
