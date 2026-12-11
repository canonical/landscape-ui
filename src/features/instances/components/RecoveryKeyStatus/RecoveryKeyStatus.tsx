import NoData from "@/components/layout/NoData";
import { Tooltip } from "@/components/ui";
import { MASKED_VALUE } from "@/constants";
import { Icon } from "@canonical/react-components";
import type { FC } from "react";
import {
  getRecoveryKeyRegenerationAttemptMessage,
  isRecoveryKeyActivityInProgress,
} from "../../helpers";
import type { RecoveryKeyActivityStatus } from "../../types/RecoveryKey";
import classes from "./RecoveryKeyStatus.module.scss";

interface RecoveryKeyStatusProps {
  readonly hasRecoveryKey: boolean;
  readonly recoveryKeyActivityStatus?: RecoveryKeyActivityStatus | null;
  readonly showWarningTooltip?: boolean;
}

const RecoveryKeyStatus: FC<RecoveryKeyStatusProps> = ({
  hasRecoveryKey,
  recoveryKeyActivityStatus,
  showWarningTooltip = true,
}) => {
  const recoveryKeyRegenerationAttemptMessage =
    getRecoveryKeyRegenerationAttemptMessage(
      hasRecoveryKey,
      recoveryKeyActivityStatus,
    );

  if (isRecoveryKeyActivityInProgress(recoveryKeyActivityStatus)) {
    return (
      <>
        Activity: <code>In progress</code>
      </>
    );
  }

  if (showWarningTooltip && recoveryKeyRegenerationAttemptMessage) {
    return (
      <>
        <span>{MASKED_VALUE}</span>
        <Tooltip
          message={recoveryKeyRegenerationAttemptMessage}
          className={classes.tooltip}
        >
          <Icon name="warning" aria-label="Recovery key warning" />
        </Tooltip>
      </>
    );
  }

  if (hasRecoveryKey) {
    return <>{MASKED_VALUE}</>;
  }

  return <NoData />;
};

export default RecoveryKeyStatus;
