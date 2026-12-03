import { TooltipEngine } from "@canonical/react-ds-global";
import classNames from "classnames";
import type { FC } from "react";
import classes from "./Tooltip.module.scss";
import type { TooltipProps } from "./types";

const Tooltip: FC<TooltipProps> = ({
  children,
  className,
  message,
  messageElementClassName,
  targetElementClassName,
  ...popupOptions
}) => (
  <TooltipEngine
    Message={message}
    className={classNames(classes.tooltipArea, className)}
    messageElementClassName={classNames(
      classes.message,
      messageElementClassName,
    )}
    targetElementClassName={classNames("ds-permeable", targetElementClassName)}
    {...popupOptions}
  >
    {children}
  </TooltipEngine>
);

export default Tooltip;
