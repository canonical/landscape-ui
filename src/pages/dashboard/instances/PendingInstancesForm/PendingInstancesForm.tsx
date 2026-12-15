import {
  useAcceptPendingInstances,
  useRejectPendingInstances,
} from "@/features/instances";
import useAuth from "@/hooks/useAuth";
import useDebug from "@/hooks/useDebug";
import useNotify from "@/hooks/useNotify";
import useRoles from "@/hooks/useRoles";
import useSidePanel from "@/hooks/useSidePanel";
import PendingInstanceList from "@/pages/dashboard/instances/PendingInstanceList";
import type { PendingInstance } from "@/types/Instance";
import type { SelectOption } from "@/types/SelectOption";
import { pluralize } from "@/utils/_helpers";
import {
  Button,
  ConfirmationButton,
  Select,
} from "@canonical/react-components";
import type { FC } from "react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import classes from "./PendingInstancesForm.module.scss";
import { ROUTES } from "@/libs/routes";
import { AUTO_REGISTER_NEW_COMPUTERS_DOCUMENTATION_URL } from "./constants";
import { DEFAULT_ACCESS_GROUP_NAME } from "@/constants";
import ReplaceExistingInstancesForm from "./components/ReplaceExistingInstancesForm";
import type { Replacement } from "./components/ReplaceExistingInstancesForm/types";

interface PendingInstanceListProps {
  readonly instances: PendingInstance[];
}

const PendingInstancesForm: FC<PendingInstanceListProps> = ({ instances }) => {
  const [isApproving, setIsApproving] = useState(false);
  const [isReplaceView, setIsReplaceView] = useState(false);
  const [accessGroup, setAccessGroup] = useState(DEFAULT_ACCESS_GROUP_NAME);
  const [instanceIds, setInstanceIds] = useState<number[]>([]);
  // `instances` is a snapshot from when the panel opened, so hide the ones
  // already accepted as replacements after a partially failed submission.
  const [replacedIds, setReplacedIds] = useState<number[]>([]);
  // The backend doesn't reject a second replacement of the same instance.
  const [replacedExistingIds, setReplacedExistingIds] = useState<number[]>([]);

  // Memoized: PendingInstanceList's columns and react-table key off this array.
  const pendingInstances = useMemo(
    () => instances.filter(({ id }) => !replacedIds.includes(id)),
    [instances, replacedIds],
  );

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

  const handlePendingInstancesApprove = async () => {
    try {
      await acceptPendingInstances({
        access_group: accessGroup,
        computer_ids: instanceIds,
      });

      closeSidePanel();

      notify.success({
        message: `${pluralize(instanceIds.length, ["pending instance has", "pending instances have"], "exact")} been successfully added to your ${userOrganisation} organization.`,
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

  const handleReplaced = (replaced: Replacement[]) => {
    const pendingIds = replaced.map(({ pending }) => pending.id);

    setReplacedExistingIds((current) => [
      ...current,
      ...replaced.map(({ existing }) => existing.id),
    ]);
    setReplacedIds((current) => [...current, ...pendingIds]);
    setInstanceIds((current) =>
      current.filter((id) => !pendingIds.includes(id)),
    );
  };

  if (isReplaceView) {
    return (
      <ReplaceExistingInstancesForm
        accessGroupOptions={accessGroupOptions}
        instances={pendingInstances.filter(({ id }) =>
          instanceIds.includes(id),
        )}
        replacedExistingIds={replacedExistingIds}
        onBack={() => {
          setIsReplaceView(false);
        }}
        onReplaced={handleReplaced}
      />
    );
  }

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

      {!isApproving && (
        <PendingInstanceList
          accessGroupOptions={accessGroupOptions}
          instances={pendingInstances}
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
                  <p className="u-margin--bottom">
                    This will approve{" "}
                    {pluralize(
                      instanceIds.length,
                      ["selected instance"],
                      "exact",
                    )}{" "}
                    to add to your {userOrganisation} organization.
                  </p>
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
              disabled={instanceIds.length === 0}
              onClick={() => {
                setIsReplaceView(true);
              }}
            >
              Replace existing
            </Button>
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
