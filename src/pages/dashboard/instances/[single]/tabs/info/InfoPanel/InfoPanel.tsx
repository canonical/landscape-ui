import TextConfirmationModal from "@/components/form/TextConfirmationModal";
import Blocks from "@/components/layout/Blocks";
import Chip from "@/components/layout/Chip";
import HeaderActions from "@/components/layout/HeaderActions";
import InfoGrid from "@/components/layout/InfoGrid";
import LoadingState from "@/components/layout/LoadingState";
import { DISPLAY_DATE_TIME_FORMAT } from "@/constants";
import { useOpenActivityDetailsPanel } from "@/features/activities";
import {
  useDisassociateEmployeeFromInstance,
  useGetEmployee,
} from "@/features/employees";
import {
  getFeatures,
  getRecoveryKeyRegenerationAttemptMessage,
  isRecoveryKeyActivityInProgress,
  InstanceStatus,
  InstanceTags,
  GenerateRecoveryKeyModal,
  InstanceRemoveFromLandscapeModal,
  RecoveryKeyStatus,
  RegenerateRecoveryKeyModal,
  useSanitizeInstance,
  ViewRecoveryKeyModal,
  ShutDownModal,
} from "@/features/instances";
import {
  WslInstanceReinstallModal,
  WslInstanceUninstallModal,
} from "@/features/wsl";
import useAuth from "@/hooks/useAuth";
import useDebug from "@/hooks/useDebug";
import useNotify from "@/hooks/useNotify";
import useRoles from "@/hooks/useRoles";
import useSidePanel from "@/hooks/useSidePanel";
import { ROUTES } from "@/libs/routes";
import type {
  Instance,
  InstanceChild,
  WindowsInstance,
  WslInstance,
} from "@/types/Instance";
import { hasOneItem } from "@/utils/_helpers";
import { Tooltip } from "@/components/ui";
import {
  Button,
  ConfirmationModal,
  Icon,
  ICONS,
} from "@canonical/react-components";
import classNames from "classnames";
import date from "@/libs/date";
import type { FC } from "react";
import { Fragment, lazy, Suspense } from "react";
import { useNavigate } from "react-router";
import { useBoolean } from "usehooks-ts";
import ProfileLink from "../ProfileLink";
import { getInstanceKeyForRemount } from "./helpers";
import classes from "./InfoPanel.module.scss";
import { RestartModal } from "@/features/instances";

const EditInstance = lazy(
  async () =>
    import("@/pages/dashboard/instances/[single]/tabs/info/EditInstance"),
);
const RunInstanceScriptForm = lazy(
  async () => import("@/features/scripts/components/RunInstanceScriptForm"),
);

const AssignEmployeeToInstanceForm = lazy(
  async () => import("../AssignEmployeeToInstanceForm"),
);

const ProfilesList = lazy(async () => import("../ProfilesList"));

interface InfoPanelProps {
  readonly instance: Instance;
}

const InfoPanel: FC<InfoPanelProps> = ({ instance }) => {
  const { isFeatureEnabled } = useAuth();
  const debug = useDebug();
  const navigate = useNavigate();
  const { notify } = useNotify();
  const { setSidePanelContent } = useSidePanel();

  const openActivityDetails = useOpenActivityDetailsPanel();
  const { employee, isGettingEmployee } = useGetEmployee(
    { id: instance.employee_id ?? 0 },
    { enabled: !!instance.employee_id },
  );
  const hasRecoveryKey = !!instance.has_recovery_key;
  const recoveryKeyActivityStatus = instance.recovery_key_activity_status;
  const isRecoveryKeyGenerationActivityInProgress =
    isRecoveryKeyActivityInProgress(recoveryKeyActivityStatus);
  const recoveryKeyRegenerationAttemptMessage =
    getRecoveryKeyRegenerationAttemptMessage(
      hasRecoveryKey,
      recoveryKeyActivityStatus,
    );
  const { getAccessGroupQuery } = useRoles();
  const { sanitizeInstance, isSanitizingInstance } = useSanitizeInstance();
  const { disassociateEmployeeFromInstance, isDisassociating } =
    useDisassociateEmployeeFromInstance();

  const {
    value: isRestartModalOpen,
    setTrue: openRestartModal,
    setFalse: closeRestartModal,
  } = useBoolean();

  const {
    value: isShutDownModalOpen,
    setTrue: openShutDownModal,
    setFalse: closeShutDownModal,
  } = useBoolean();

  const {
    value: isReinstallModalOpen,
    setTrue: openReinstallModal,
    setFalse: closeReinstallModal,
  } = useBoolean();

  const {
    value: isUninstallModalOpen,
    setTrue: openUninstallModal,
    setFalse: closeUninstallModal,
  } = useBoolean();

  const {
    value: isRemoveFromLandscapeModalOpen,
    setTrue: openRemoveFromLandscapeModal,
    setFalse: closeRemoveFromLandscapeModal,
  } = useBoolean();

  const {
    value: isSanitizeModalOpen,
    setTrue: openSanitizeModal,
    setFalse: closeSanitizeModal,
  } = useBoolean();

  const {
    value: isViewRecoveryKeyModalOpen,
    setTrue: openViewRecoveryKeyModal,
    setFalse: closeViewRecoveryKeyModal,
  } = useBoolean();

  const {
    value: isGenerateRecoveryKeyModalOpen,
    setTrue: openGenerateRecoveryKeyModal,
    setFalse: closeGenerateRecoveryKeyModal,
  } = useBoolean();

  const {
    value: isRegenerateRecoveryKeyModalOpen,
    setTrue: openRegenerateRecoveryKeyModal,
    setFalse: closeRegenerateRecoveryKeyModal,
  } = useBoolean();

  const {
    value: disassociateModalOpen,
    setTrue: openDisassociateModal,
    setFalse: closeDisassociateModal,
  } = useBoolean();

  const { data: getAccessGroupQueryResult, isPending: isGettingAccessGroups } =
    getAccessGroupQuery();

  if (isGettingAccessGroups || isGettingEmployee) {
    return <LoadingState />;
  }

  const handleSanitizeInstance = async () => {
    try {
      const { data: sanitizeActivity } = await sanitizeInstance({
        computer_id: instance.id,
        computer_title: instance.title,
      });

      notify.success({
        title: `You have successfully marked ${instance.title} to be sanitized.`,
        message: `An activity has been queued to sanitize it. The data will be permanently irrecoverable once complete.`,
        actions: [
          {
            label: "View details",
            onClick: () => {
              openActivityDetails(sanitizeActivity);
            },
          },
        ],
      });
    } catch (error) {
      debug(error);
    } finally {
      closeSanitizeModal();
    }
  };

  const openEditForm = () => {
    setSidePanelContent(
      "Edit instance",
      <Suspense fallback={<LoadingState />}>
        <EditInstance instance={instance} />
      </Suspense>,
    );
  };

  // Clients can be configured not to report their OS. Windows hosts always
  // report theirs at registration, so an unreported OS is not a Windows host.
  const hasUnreportedOs = !instance.distribution_info;

  const openRunScriptForm = () => {
    setSidePanelContent(
      "Run script",
      <Suspense fallback={<LoadingState />}>
        <RunInstanceScriptForm
          parentAccessGroup={instance.access_group}
          query={`id:${instance.id}`}
          hasUnreportedOs={hasUnreportedOs}
        />
      </Suspense>,
    );
  };

  const openAssociateEmployeeForm = () => {
    setSidePanelContent(
      `Associate employee with ${instance.title}`,
      <Suspense fallback={<LoadingState />}>
        <AssignEmployeeToInstanceForm instanceTitle={instance.title} />
      </Suspense>,
    );
  };

  const openProfilesList = () => {
    setSidePanelContent(
      `Active profiles associated with ${instance.title}`,
      <Suspense fallback={<LoadingState />}>
        <ProfilesList instance={instance} />
      </Suspense>,
      "medium",
    );
  };

  const handleDisassociateEmployee = async () => {
    try {
      await disassociateEmployeeFromInstance({
        computer_id: instance.id,
        employee_id: instance.employee_id ?? 0,
      });

      closeDisassociateModal();

      notify.success({
        title: `You have successfully disassociated ${employee?.name ?? "the employee"}.`,
        message: `${employee?.name ?? "The employee"} has been successfully disassociated from ${instance.title}.`,
      });
    } catch (error) {
      debug(error);
    }
  };

  const goBack = () => {
    navigate(ROUTES.instances.root(), { replace: true });
  };

  const accessGroups = getAccessGroupQueryResult
    ? getAccessGroupQueryResult.data
    : [];

  const instanceFeatures = getFeatures(instance);
  const shouldShowRecoveryKeyWarningInLabel = Boolean(
    recoveryKeyRegenerationAttemptMessage,
  );
  const shouldShowRecoveryKeyActions = instanceFeatures.recoveryKey;
  const shouldShowGenerateRecoveryKey =
    shouldShowRecoveryKeyActions &&
    !hasRecoveryKey &&
    !isRecoveryKeyGenerationActivityInProgress;
  const shouldShowViewRecoveryKey =
    shouldShowRecoveryKeyActions && hasRecoveryKey;
  const shouldShowRegenerateRecoveryKey =
    shouldShowRecoveryKeyActions &&
    (hasRecoveryKey || isRecoveryKeyGenerationActivityInProgress);

  const getProfilesValue = () => {
    if (!instance.profiles?.length) {
      return null;
    }

    if (hasOneItem(instance.profiles)) {
      return <ProfileLink profile={instance.profiles[0]} />;
    }

    return (
      <Button
        type="button"
        className="u-no-margin"
        appearance="link"
        onClick={openProfilesList}
      >
        {instance.profiles.length} profiles
      </Button>
    );
  };

  return (
    <>
      <HeaderActions
        key={getInstanceKeyForRemount(instance)}
        title={
          <div className={classes.headerContainer}>
            <h2
              className={classNames(
                "p-heading--4 u-no-padding--top",
                classes.heading,
              )}
            >
              {instance.title}
            </h2>

            {instance.is_wsl_instance && <Chip value="WSL instance" />}
          </div>
        }
        actions={{
          nondestructive: [
            { icon: "edit", label: "Edit", onClick: openEditForm },
            {
              icon: "restart",
              label: "Restart",
              onClick: openRestartModal,
              excluded: !instanceFeatures.power,
            },
            {
              icon: "power-off",
              label: "Shut down",
              onClick: openShutDownModal,
              excluded: !instanceFeatures.power,
            },
            {
              icon: "code",
              label: "Run script",
              onClick: openRunScriptForm,
              excluded: !instanceFeatures.scripts && !hasUnreportedOs,
            },
            {
              icon: "private-key",
              label: "View recovery key",
              onClick: openViewRecoveryKeyModal,
              collapsed: true,
              excluded: !shouldShowViewRecoveryKey,
            },
            {
              icon: "plus",
              label: "Generate recovery key",
              onClick: openGenerateRecoveryKeyModal,
              collapsed: true,
              excluded: !shouldShowGenerateRecoveryKey,
            },
            {
              icon: ICONS.user,
              label: "Associate employee",
              onClick: openAssociateEmployeeForm,
              collapsed: true,
              excluded:
                !isFeatureEnabled("employee-management") ||
                !instanceFeatures.employees ||
                instance.employee_id !== null,
            },
            {
              icon: ICONS.user,
              label: "Disassociate employee",
              onClick: openDisassociateModal,
              collapsed: true,
              excluded:
                !isFeatureEnabled("employee-management") ||
                !instanceFeatures.employees ||
                instance.employee_id === null,
            },
          ],
          destructive: [
            {
              icon: "restart",
              label: "Reinstall",
              onClick: openReinstallModal,
              collapsed: true,
              excluded: !instanceFeatures.uninstallation,
            },
            {
              icon: "close",
              label: "Uninstall",
              onClick: openUninstallModal,
              collapsed: true,
              excluded: !instanceFeatures.uninstallation,
            },
            {
              icon: "restart",
              label: "Regenerate recovery key",
              onClick: openRegenerateRecoveryKeyModal,
              collapsed: true,
              excluded: !shouldShowRegenerateRecoveryKey,
            },
            {
              icon: ICONS.delete,
              label: "Remove from Landscape",
              onClick: openRemoveFromLandscapeModal,
              collapsed: true,
            },
            {
              icon: "tidy",
              label: "Sanitize",
              onClick: openSanitizeModal,
              collapsed: true,
              excluded: !instanceFeatures.sanitization,
            },
          ],
        }}
      />

      <Blocks spaced>
        <Blocks.Item title="Status">
          <InfoGrid>
            <InfoGrid.Item
              label="Status"
              value={<InstanceStatus instance={instance} />}
            />
            <InfoGrid.Item
              label="Last ping time"
              value={
                date(instance.last_ping_time).isValid()
                  ? date(instance.last_ping_time).format(
                      DISPLAY_DATE_TIME_FORMAT,
                    )
                  : null
              }
            />
            <InfoGrid.Item
              label="Access group"
              value={
                accessGroups.find(
                  (accessGroup) => accessGroup.name === instance.access_group,
                )?.title || instance.access_group
              }
            />
            <InfoGrid.Item
              label="Tags"
              value={
                instance.tags.length > 0 ? (
                  <InstanceTags tags={instance.tags} />
                ) : undefined
              }
            />
            <InfoGrid.Item
              label="Profiles"
              value={getProfilesValue()}
              type="truncated"
            />
            {instanceFeatures.employees && (
              <InfoGrid.Item
                label="Associated employee"
                value={employee?.name}
              />
            )}
            {instanceFeatures.recoveryKey && (
              <InfoGrid.Item
                label={
                  <>
                    Recovery key
                    {shouldShowRecoveryKeyWarningInLabel && (
                      <Tooltip
                        message={recoveryKeyRegenerationAttemptMessage}
                        className={classes.recoveryKeyTooltip}
                      >
                        <Icon
                          name="warning"
                          aria-label="Recovery key warning"
                        />
                      </Tooltip>
                    )}
                  </>
                }
                value={
                  <RecoveryKeyStatus
                    hasRecoveryKey={hasRecoveryKey}
                    recoveryKeyActivityStatus={recoveryKeyActivityStatus}
                    showWarningTooltip={false}
                  />
                }
              />
            )}
          </InfoGrid>
        </Blocks.Item>
        <Blocks.Item title="Registration details">
          <InfoGrid>
            <InfoGrid.Item label="Hostname" value={instance.hostname} />
            <InfoGrid.Item label="ID" value={instance.id} />
            {instanceFeatures.hardware && (
              <InfoGrid.Item
                label="Serial number"
                value={instance.grouped_hardware?.system.serial}
              />
            )}
            {instanceFeatures.hardware && (
              <InfoGrid.Item
                label="Product identifier"
                value={instance.grouped_hardware?.system.model}
              />
            )}
            <InfoGrid.Item
              label="OS"
              value={instance.distribution_info?.description}
            />
            {instanceFeatures.hardware && (
              <InfoGrid.Item
                label="IP addresses"
                value={
                  Array.isArray(instance.grouped_hardware?.network)
                    ? instance.grouped_hardware.network
                        .map((network) => network.ip)
                        .join(", ")
                    : null
                }
                type="truncated"
              />
            )}
            <InfoGrid.Item
              label="Registered"
              value={date(instance.registered_at).format(
                DISPLAY_DATE_TIME_FORMAT,
              )}
            />
          </InfoGrid>
        </Blocks.Item>
        <Blocks.Item title="Other">
          <InfoGrid>
            <InfoGrid.Item
              label="Annotations"
              value={
                instance.annotations
                  ? Object.entries(instance.annotations).map(
                      ([key, value], index, array) => (
                        <Fragment key={key}>
                          <span>{`${key}: ${value}`}</span>
                          {index < array.length - 1 && <br />}
                        </Fragment>
                      ),
                    )
                  : null
              }
            />
            <InfoGrid.Item label="Comment" value={instance.comment} />
          </InfoGrid>
        </Blocks.Item>
      </Blocks>

      {isRestartModalOpen && (
        <RestartModal instances={[instance]} close={closeRestartModal} />
      )}

      {isShutDownModalOpen && (
        <ShutDownModal instances={[instance]} close={closeShutDownModal} />
      )}

      {disassociateModalOpen && (
        <ConfirmationModal
          close={closeDisassociateModal}
          title={`Disassociate employee from ${instance.title}`}
          confirmButtonLabel="Disassociate"
          confirmButtonAppearance="negative"
          confirmButtonDisabled={isDisassociating}
          confirmButtonLoading={isDisassociating}
          onConfirm={handleDisassociateEmployee}
        >
          <p className="u-margin--bottom">
            You are about to disassociate instance {instance.title} from{" "}
            {employee?.name}. This will revoke their access to the instance’s
            details and recovery key.
          </p>
        </ConfirmationModal>
      )}

      {instance.is_wsl_instance && (
        <>
          <WslInstanceReinstallModal
            close={closeReinstallModal}
            instances={[
              {
                name: instance.title,
                computer_id: instance.id,
              } as InstanceChild,
            ]}
            isOpen={isReinstallModalOpen}
            windowsInstance={instance as WindowsInstance}
          />

          <WslInstanceUninstallModal
            close={closeUninstallModal}
            instances={[
              {
                name: instance.title,
                computer_id: instance.id,
              } as InstanceChild,
            ]}
            isOpen={isUninstallModalOpen}
            onSuccess={goBack}
            parentId={(instance as WslInstance).parent.id}
          />
        </>
      )}

      <InstanceRemoveFromLandscapeModal
        close={closeRemoveFromLandscapeModal}
        instances={[instance]}
        isOpen={isRemoveFromLandscapeModalOpen}
        onSuccess={goBack}
      />

      <TextConfirmationModal
        isOpen={isSanitizeModalOpen}
        confirmButtonLabel="Sanitize"
        confirmButtonAppearance="negative"
        confirmButtonDisabled={isSanitizingInstance}
        confirmButtonLoading={isSanitizingInstance}
        onConfirm={handleSanitizeInstance}
        close={closeSanitizeModal}
        confirmationText={`sanitize ${instance.title}`}
        title="Sanitize instance"
      >
        <p className="u-margin--bottom">
          Sanitization will permanently delete the encryption keys for{" "}
          {instance.title}, making its data completely irrecoverable. This
          action cannot be undone. Please confirm your wish to proceed.
        </p>
      </TextConfirmationModal>

      {isViewRecoveryKeyModalOpen && (
        <ViewRecoveryKeyModal
          instance={instance}
          onClose={closeViewRecoveryKeyModal}
        />
      )}

      {isGenerateRecoveryKeyModalOpen && (
        <GenerateRecoveryKeyModal
          instance={instance}
          onClose={closeGenerateRecoveryKeyModal}
        />
      )}

      {isRegenerateRecoveryKeyModalOpen && (
        <RegenerateRecoveryKeyModal
          instance={instance}
          onClose={closeRegenerateRecoveryKeyModal}
        />
      )}
    </>
  );
};

export default InfoPanel;
