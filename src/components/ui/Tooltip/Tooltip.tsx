import { TooltipEngine } from "@canonical/react-ds-global";
import classNames from "classnames";
import {
  isValidElement,
  useCallback,
  useEffect,
  useRef,
  useState,
  type FC,
  type PointerEvent,
} from "react";
import classes from "./Tooltip.module.scss";
import type { TooltipProps } from "./types";

const DEFAULT_TOOLTIP_DELAY_MS = 400;

const isDisabledTarget = (event: PointerEvent<HTMLElement>): boolean =>
  Boolean((event.target as { disabled?: unknown } | null)?.disabled);

/**
 * Temporary workaround for `@canonical/react-ds-global@0.51.0` `TooltipEngine`'s
 * `isDisabled(event)` check (`Boolean(event.target?.disabled)`), which skips
 * `pointerenter`/`pointerleave` when wrapping a natively `disabled` Pragma
 * `Button`. Remove once fixed upstream.
 */
const DisabledTriggerTooltip: FC<TooltipProps> = ({
  children,
  className,
  message,
  messageElementClassName,
  targetElementClassName,
  activateDelay = DEFAULT_TOOLTIP_DELAY_MS,
  deactivateDelay = DEFAULT_TOOLTIP_DELAY_MS,
  closeOnEscape = true,
  onShow,
  onHide,
  onEnter,
  onLeave,
  ...popupOptions
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const isOpenRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const callbacksRef = useRef({ onShow, onHide });

  useEffect(() => {
    callbacksRef.current = { onShow, onHide };
  }, [onShow, onHide]);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== undefined) {
      clearTimeout(timerRef.current);
      timerRef.current = undefined;
    }
  }, []);

  const setOpenState = useCallback((next: boolean) => {
    if (isOpenRef.current === next) {
      return;
    }
    isOpenRef.current = next;
    setIsOpen(next);
    if (next) {
      callbacksRef.current.onShow?.();
    } else {
      callbacksRef.current.onHide?.();
    }
  }, []);

  const scheduleShow = useCallback(() => {
    clearTimer();
    if (isOpenRef.current) {
      return;
    }
    timerRef.current = setTimeout(() => {
      timerRef.current = undefined;
      setOpenState(true);
    }, activateDelay);
  }, [activateDelay, clearTimer, setOpenState]);

  const scheduleHide = useCallback(() => {
    clearTimer();
    if (!isOpenRef.current) {
      return;
    }
    timerRef.current = setTimeout(() => {
      timerRef.current = undefined;
      setOpenState(false);
    }, deactivateDelay);
  }, [clearTimer, deactivateDelay, setOpenState]);

  const hide = useCallback(() => {
    clearTimer();
    setOpenState(false);
  }, [clearTimer, setOpenState]);

  useEffect(() => clearTimer, [clearTimer]);

  useEffect(() => {
    if (!closeOnEscape || !isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        hide();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [closeOnEscape, hide, isOpen]);

  const handleWrapperPointerEnter = useCallback(
    (event: PointerEvent<HTMLSpanElement>) => {
      if (event.pointerType === "touch") {
        return;
      }
      scheduleShow();
      if (isDisabledTarget(event)) {
        onEnter?.(event);
      }
    },
    [onEnter, scheduleShow],
  );

  const handleWrapperPointerLeave = useCallback(
    (event: PointerEvent<HTMLSpanElement>) => {
      if (event.pointerType === "touch") {
        return;
      }
      scheduleHide();
      if (isDisabledTarget(event)) {
        onLeave?.(event);
      }
    },
    [onLeave, scheduleHide],
  );

  const handleEngineEnter = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      scheduleShow();
      onEnter?.(event);
    },
    [onEnter, scheduleShow],
  );

  const handleEngineLeave = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      scheduleHide();
      onLeave?.(event);
    },
    [onLeave, scheduleHide],
  );

  return (
    <span
      className={classes.disabledTriggerWrapper}
      onPointerEnter={handleWrapperPointerEnter}
      onPointerLeave={handleWrapperPointerLeave}
    >
      <TooltipEngine
        {...popupOptions}
        Message={message}
        open={isOpen}
        activateDelay={activateDelay}
        deactivateDelay={deactivateDelay}
        closeOnEscape={closeOnEscape}
        onEnter={handleEngineEnter}
        onLeave={handleEngineLeave}
        className={classNames(classes.tooltipArea, className)}
        messageElementClassName={classNames(
          classes.message,
          messageElementClassName,
        )}
        targetElementClassName={classNames(
          "ds-permeable",
          targetElementClassName,
        )}
      >
        {children}
      </TooltipEngine>
    </span>
  );
};

const Tooltip: FC<TooltipProps> = (props) => {
  const {
    children,
    className,
    message,
    messageElementClassName,
    targetElementClassName,
    open,
    isOpen,
    ...popupOptions
  } = props;

  const isCallerControlled =
    typeof open === "boolean" || typeof isOpen === "boolean";
  const isDisabledChild =
    isValidElement<{ disabled?: unknown }>(children) &&
    Boolean(children.props.disabled);

  if (isDisabledChild && !isCallerControlled) {
    return <DisabledTriggerTooltip {...props} />;
  }

  return (
    <TooltipEngine
      Message={message}
      open={open}
      isOpen={isOpen}
      className={classNames(classes.tooltipArea, className)}
      messageElementClassName={classNames(
        classes.message,
        messageElementClassName,
      )}
      targetElementClassName={classNames(
        "ds-permeable",
        targetElementClassName,
      )}
      {...popupOptions}
    >
      {children}
    </TooltipEngine>
  );
};

export default Tooltip;
