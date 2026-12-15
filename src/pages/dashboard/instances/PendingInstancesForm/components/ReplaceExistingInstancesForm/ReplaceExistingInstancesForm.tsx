import NoData from "@/components/layout/NoData";
import {
  ExistingInstanceSelect,
  useAcceptPendingInstances,
} from "@/features/instances";
import useNotify from "@/hooks/useNotify";
import useSidePanel from "@/hooks/useSidePanel";
import type { Instance, PendingInstance } from "@/types/Instance";
import type { SelectOption } from "@/types/SelectOption";
import { pluralize } from "@/utils/_helpers";
import {
  Button,
  ConfirmationButton,
  ModularTable,
} from "@canonical/react-components";
import type { FC } from "react";
import { useState } from "react";
import type { CellProps, Column } from "react-table";
import {
  getAcceptRequests,
  getCellProps,
  getErrorMessage,
  getRowProps,
} from "./helpers";
import type { Replacement, ReplacementRow } from "./types";
import classes from "./ReplaceExistingInstancesForm.module.scss";

// Module-level, so react-table never sees new Cell components and never
// remounts the selects. Everything a cell needs is in its row.
const COLUMNS: Column<ReplacementRow>[] = [
  {
    id: "pending",
    Header: "Pending instance",
    Cell: ({ row: { original } }: CellProps<ReplacementRow>) => (
      <>
        <div>{original.pending.title}</div>
        {original.pending.hostname !== original.pending.title && (
          <div className="u-text--muted">{original.pending.hostname}</div>
        )}
      </>
    ),
  },
  {
    id: "existing",
    Header: "Existing instance",
    className: classes.existing,
    meta: { ariaLabel: "Existing instance" },
    Cell: ({ row: { original } }: CellProps<ReplacementRow>) => (
      <ExistingInstanceSelect
        id={`existing-instance-${original.pending.id}`}
        label={`Existing instance for ${original.pending.title}`}
        labelClassName="u-off-screen"
        instance={original.existing}
        excludedIds={original.excludedIds}
        disabled={original.disabled}
        onChange={original.onChange}
      />
    ),
  },
  {
    id: "access_group",
    Header: "Access group",
    meta: { ariaLabel: "Access group" },
    Cell: ({ row: { original } }: CellProps<ReplacementRow>) =>
      original.accessGroupLabel ?? <NoData />,
  },
];

interface ReplaceExistingInstancesFormProps {
  readonly accessGroupOptions: SelectOption[];
  readonly instances: PendingInstance[];
  /** Existing instances replaced by an earlier, partially failed submission. */
  readonly replacedExistingIds: number[];
  readonly onBack: () => void;
  readonly onReplaced: (replaced: Replacement[]) => void;
}

const ReplaceExistingInstancesForm: FC<ReplaceExistingInstancesFormProps> = ({
  accessGroupOptions,
  instances,
  replacedExistingIds,
  onBack,
  onReplaced,
}) => {
  const [existingInstances, setExistingInstances] = useState<
    Record<number, Instance>
  >({});
  const [isReplacing, setIsReplacing] = useState(false);

  const { notify } = useNotify();
  const { closeSidePanel } = useSidePanel();
  const { acceptPendingInstances } = useAcceptPendingInstances();

  const replacements = instances.flatMap<Replacement>((pending) => {
    const existing = existingInstances[pending.id];
    return existing ? [{ pending, existing }] : [];
  });
  const isComplete =
    instances.length > 0 && replacements.length === instances.length;

  const rows = instances.map<ReplacementRow>((pending) => {
    const existing = existingInstances[pending.id] ?? null;

    return {
      title: pending.title,
      pending,
      existing,
      accessGroupLabel: existing
        ? (accessGroupOptions.find(
            ({ value }) => value === existing.access_group,
          )?.label ?? existing.access_group)
        : null,
      excludedIds: [
        ...replacedExistingIds,
        ...replacements
          .filter((replacement) => replacement.pending.id !== pending.id)
          .map((replacement) => replacement.existing.id),
      ],
      disabled: isReplacing,
      onChange: (instance) => {
        setExistingInstances((current) => ({
          ...current,
          [pending.id]: instance,
        }));
      },
    };
  });

  const handleReplace = async () => {
    setIsReplacing(true);

    const succeeded: Replacement[] = [];
    const failed: Replacement[] = [];
    const errorMessages = new Set<string>();

    // Sequential, so each request's licence check sees the previous ones.
    for (const request of getAcceptRequests(replacements)) {
      try {
        await acceptPendingInstances(request.params);
        succeeded.push(...request.replacements);
      } catch (error) {
        failed.push(...request.replacements);
        errorMessages.add(getErrorMessage(error));
      }
    }

    setIsReplacing(false);

    if (succeeded.length) {
      onReplaced(succeeded);
    }

    if (!failed.length) {
      closeSidePanel();

      // Names only the pending instances: automatic WSL matching can replace
      // an instance other than the one selected.
      notify.success({
        title: `You have accepted ${pluralize(succeeded.length, ["pending instance"], "exact")} as replacements`,
        message: `Accepted: ${succeeded.map(({ pending }) => pending.title).join(", ")}.`,
      });

      return;
    }

    notify.error({
      title: succeeded.length
        ? `${succeeded.length} of ${replacements.length} pending instances were accepted`
        : "No pending instances were accepted",
      message: `Not accepted: ${failed.map(({ pending }) => pending.title).join(", ")}. ${[...errorMessages].join("; ")}`,
    });
  };

  return (
    <>
      <p className="u-no-max-width">
        Choose the existing instance that each pending instance replaces. Use
        this when an existing instance lost its registration and is
        re-registering, to avoid a duplicate. The replaced instance takes the
        title and hostname of the pending instance, and is put in the access
        group of the instance chosen here.
      </p>
      <p className="u-no-max-width">
        A WSL instance is matched automatically to a registered WSL instance
        with the same title on its host. If one is found the replacement happens
        automatically and ignores the instance chosen here.
      </p>

      <ModularTable
        columns={COLUMNS}
        data={rows}
        getCellProps={getCellProps()}
        getRowProps={getRowProps()}
      />

      <div className="form-buttons">
        {/* Disabled while replacing: closing the panel can't stop the requests. */}
        <Button
          type="button"
          appearance="base"
          disabled={isReplacing}
          onClick={closeSidePanel}
        >
          Cancel
        </Button>
        <Button type="button" disabled={isReplacing} onClick={onBack}>
          Back
        </Button>
        {/* The modal closes before onConfirm runs, so the loading and
            disabled states belong on this button, not the modal's. */}
        <ConfirmationButton
          type="button"
          appearance="positive"
          disabled={!isComplete || isReplacing}
          loading={isReplacing}
          confirmationModalProps={{
            title: "Replace existing instances",
            children: (
              <>
                <ul>
                  {replacements.map(({ pending, existing }) => (
                    <li key={pending.id}>
                      Replace {existing.title} with {pending.title}
                    </li>
                  ))}
                </ul>
                <p className="u-margin--bottom">
                  Each replaced instance will have its title and hostname
                  overwritten, and its package, user and network inventory
                  re-synchronized. A WSL instance may be matched automatically
                  to a different instance on its host.
                </p>
              </>
            ),
            confirmButtonLabel: "Replace",
            confirmButtonAppearance: "positive",
            onConfirm: handleReplace,
          }}
        >
          Replace
        </ConfirmationButton>
      </div>
    </>
  );
};

export default ReplaceExistingInstancesForm;
