import NoData from "@/components/layout/NoData";
import { Tooltip } from "@/components/ui";
import { MASKED_VALUE } from "@/constants";
import { ACTIVITY_STATUSES } from "@/features/activities";
import { Icon } from "@canonical/react-components";
import type { FC } from "react";
import {
  getRecoveryKeyRegenerationAttemptMessage,
  shouldShowRecoveryKeyActivityStatus,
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
  const shouldShowRecoveryKeyActivity = shouldShowRecoveryKeyActivityStatus(
    recoveryKeyActivityStatus,
  );
  const recoveryKeyRegenerationAttemptMessage =
    getRecoveryKeyRegenerationAttemptMessage(
      hasRecoveryKey,
      recoveryKeyActivityStatus,
    );

  if (shouldShowRecoveryKeyActivity && recoveryKeyActivityStatus) {
    return (
      <>
        Activity:{" "}
        <code>{`${ACTIVITY_STATUSES[recoveryKeyActivityStatus].label}`}</code>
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
