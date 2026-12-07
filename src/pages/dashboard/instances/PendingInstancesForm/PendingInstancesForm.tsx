import {
  ExistingInstanceDropdown,
  useAcceptPendingInstances,
  useRejectPendingInstances,
} from "@/features/instances";
import useAuth from "@/hooks/useAuth";
import useDebug from "@/hooks/useDebug";
import useNotify from "@/hooks/useNotify";
import useRoles from "@/hooks/useRoles";
import useSidePanel from "@/hooks/useSidePanel";
import PendingInstanceList from "@/pages/dashboard/instances/PendingInstanceList";
import type { Instance, PendingInstance } from "@/types/Instance";
import type { SelectOption } from "@/types/SelectOption";
import { pluralize } from "@/utils/_helpers";
import {
  Button,
  ConfirmationButton,
  Select,
} from "@canonical/react-components";
import type { FC } from "react";
import { useState } from "react";
import { Link } from "react-router";
import classes from "./PendingInstancesForm.module.scss";
import { ROUTES } from "@/libs/routes";
import { AUTO_REGISTER_NEW_COMPUTERS_DOCUMENTATION_URL } from "./constants";
import { DEFAULT_ACCESS_GROUP_NAME } from "@/constants";

interface PendingInstanceListProps {
  readonly instances: PendingInstance[];
}

const PendingInstancesForm: FC<PendingInstanceListProps> = ({ instances }) => {
  const [isApproving, setIsApproving] = useState(false);
  const [accessGroup, setAccessGroup] = useState(DEFAULT_ACCESS_GROUP_NAME);
  const [instanceIds, setInstanceIds] = useState<number[]>([]);
  const [existingInstances, setExistingInstances] = useState<
    Record<number, Instance>
  >({});

  const debug = useDebug();
  const { user } = useAuth();
  const { notify } = useNotify();
  const { closeSidePanel, changeSidePanelSize } = useSidePanel();
  const { getAccessGroupQuery } = useRoles();

  const userOrganisation = user?.accounts.find(
    (account) => account.name === user?.current_account,
  )?.title;

  const handleApproving = () => {
    setIsApproving(true);
    changeSidePanelSize("small");
  };

  const handleBackClick = () => {
    setIsApproving(false);
    changeSidePanelSize("large");
  };

  const { acceptPendingInstances, isAcceptingPendingInstances } =
    useAcceptPendingInstances();
  const { rejectPendingInstances, isRejectingPendingInstances } =
    useRejectPendingInstances();

  const handlePendingInstancesReject = async () => {
    try {
      await rejectPendingInstances({ computer_ids: instanceIds });

      closeSidePanel();

      notify.success({
        message: `${pluralize(instanceIds.length, ["pending instance has", "pending instances have"], "exact")} been rejected to add to your ${userOrganisation} organization.`,
        title: `You have rejected ${pluralize(instanceIds.length, ["pending instance"], "exact")}`,
      });
    } catch (error) {
      debug(error);
    }
  };

  const selectedPendingInstances = instances.filter(({ id }) =>
    instanceIds.includes(id),
  );

  const replacements = selectedPendingInstances.flatMap((pending) => {
    const existing = existingInstances[pending.id];
    return existing ? [{ pending, existing }] : [];
  });

  const handleExistingInstanceChange = (
    pendingId: number,
    existing: Instance | null,
  ) => {
    setExistingInstances(({ [pendingId]: _, ...rest }) =>
      existing ? { ...rest, [pendingId]: existing } : rest,
    );
  };

  const handlePendingInstancesApprove = async () => {
    try {
      await acceptPendingInstances({
        access_group: accessGroup,
        computer_ids: instanceIds,
        existing_ids: Object.fromEntries(
          replacements.map(({ pending, existing }) => [
            pending.id,
            existing.id,
          ]),
        ),
      });

      closeSidePanel();

      const replacedMessage = replacements.length
        ? ` ${pluralize(replacements.length, ["existing instance was", "existing instances were"], "exact")} replaced: ${replacements.map(({ pending, existing }) => `${existing.title} by ${pending.title}`).join(", ")}.`
        : "";

      notify.success({
        message: `${pluralize(instanceIds.length, ["pending instance has", "pending instances have"], "exact")} been successfully added to your ${userOrganisation} organization.${replacedMessage}`,
        title: `You have approved ${pluralize(instanceIds.length, ["pending instance"], "exact")}`,
      });
    } catch (error) {
      debug(error);
    }
  };

  const { data: getAccessGroupQueryResult } = getAccessGroupQuery();

  const accessGroupOptions: SelectOption[] =
    getAccessGroupQueryResult?.data.map(({ name, title }) => ({
      label: title,
      value: name,
    })) ?? [];

  const getAccessGroupLabel = (name: string) =>
    accessGroupOptions.find(({ value }) => value === name)?.label ?? name;

  return (
    <>
      <p className={classes.help}>
        <span>
          You can automatically register new Landscape Client Instances when
          they’re configured using a registration key. This eliminates the need
          for manual approval of each computer. You can enable this feature in
          the{" "}
        </span>
        <Link to={ROUTES.settings.general()}>Org. settings</Link>
        <span> or </span>
        <a
          href={AUTO_REGISTER_NEW_COMPUTERS_DOCUMENTATION_URL}
          target="_blank"
          rel="nofollow noopener noreferrer"
        >
          learn more
        </a>
      </p>

      {isApproving && (
        <Select
          label="Access group"
          options={accessGroupOptions}
          name="access_group"
          value={accessGroup}
          onChange={(event) => {
            setAccessGroup(event.target.value);
          }}
        />
      )}

      {isApproving && (
        <>
          <span className={classes.existingInstancesHelp}>
            If an existing instance lost its registration and is now
            trying to re-register itself select the existing instance
            here. This will prevent a duplicate instance from being
            created and make sure its data doesn’t get fragmented. If
            an existing instance isn’t selected, this pending instance
            will become a new instance in the system once accepted.
          </span>
          {selectedPendingInstances.map((pending) => {
            const existing = existingInstances[pending.id] ?? null;

            return (
              <ExistingInstanceDropdown
                key={pending.id}
                id={`existing-instance-${pending.id}`}
                label={`Existing instance for ${pending.title}`}
                instance={existing}
                onChange={(value) => {
                  handleExistingInstanceChange(pending.id, value);
                }}
                excludedIds={replacements
                  .filter(
                    (replacement) => replacement.pending.id !== pending.id,
                  )
                  .map((replacement) => replacement.existing.id)}
                help={
                  existing && existing.access_group !== accessGroup ? (
                    <p className="p-form-help-text">
                      {existing.title} is in the ‘
                      {getAccessGroupLabel(existing.access_group)}’ access
                      group and will be moved to the ‘
                      {getAccessGroupLabel(accessGroup)}’ access group.
                    </p>
                  ) : null
                }
              />
            );
          })}
        </>
      )}

      {!isApproving && (
        <PendingInstanceList
          accessGroupOptions={accessGroupOptions}
          instances={instances}
          onSelectedIdsChange={(value) => {
            setInstanceIds(value);
          }}
          selectedIds={instanceIds}
        />
      )}

      <div className="form-buttons">
        <Button type="button" appearance="base" onClick={closeSidePanel}>
          Cancel
        </Button>
        {isApproving && (
          <>
            <Button type="button" onClick={handleBackClick}>
              Back
            </Button>
            <ConfirmationButton
              type="button"
              appearance="positive"
              disabled={instanceIds.length === 0}
              confirmationModalProps={{
                title: "Approve pending instances",
                children: (
                  <>
                    <p className="u-margin--bottom">
                      This will approve{" "}
                      {pluralize(
                        instanceIds.length,
                        ["selected instance"],
                        "exact",
                      )}{" "}
                      to add to your {userOrganisation} organization.
                    </p>
                    {replacements.length > 0 && (
                      <>
                        <p className="u-no-margin--bottom">
                          The following existing instances will be replaced and
                          moved to the {getAccessGroupLabel(accessGroup)} access
                          group:
                        </p>
                        <ul>
                          {replacements.map(({ pending, existing }) => (
                            <li key={pending.id}>
                              {existing.title} will be replaced by{" "}
                              {pending.title}
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                  </>
                ),
                confirmButtonLabel: "Approve",
                confirmButtonAppearance: "positive",
                confirmButtonLoading: isAcceptingPendingInstances,
                confirmButtonDisabled: isAcceptingPendingInstances,
                onConfirm: handlePendingInstancesApprove,
              }}
            >
              Approve
            </ConfirmationButton>
          </>
        )}
        {!isApproving && (
          <>
            <ConfirmationButton
              type="button"
              appearance="negative"
              disabled={instanceIds.length === 0}
              confirmationModalProps={{
                title: "Reject pending instances",
                children: (
                  <p className="u-margin--bottom">
                    This will reject{" "}
                    {pluralize(
                      instanceIds.length,
                      ["selected instance"],
                      "exact",
                    )}{" "}
                    to add to your {userOrganisation} organization.
                  </p>
                ),
                confirmButtonLabel: "Reject",
                confirmButtonAppearance: "negative",
                confirmButtonLoading: isRejectingPendingInstances,
                confirmButtonDisabled: isRejectingPendingInstances,
                onConfirm: handlePendingInstancesReject,
              }}
            >
              Reject
            </ConfirmationButton>
            <Button
              type="button"
              appearance="positive"
              disabled={instanceIds.length === 0}
              onClick={handleApproving}
            >
              Approve
            </Button>
          </>
        )}
      </div>
    </>
  );
};

export default PendingInstancesForm;
