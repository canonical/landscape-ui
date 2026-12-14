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

      notify.success({
        title: `You have replaced ${pluralize(succeeded.length, ["existing instance"], "exact")}`,
        message: succeeded
          .map(
            ({ pending, existing }) =>
              `${existing.title} was replaced by ${pending.title}.`,
          )
          .join(" "),
      });

      return;
    }

    notify.error({
      title: succeeded.length
        ? `${succeeded.length} of ${replacements.length} existing instances were replaced`
        : "No existing instances were replaced",
      message: `Not replaced: ${failed.map(({ existing }) => existing.title).join(", ")}. ${[...errorMessages].join("; ")}`,
    });
  };

  return (
    <>
      <p className="u-no-max-width">
        Choose the existing instance that each pending instance replaces. Use
        this when an existing instance lost its registration and is
        re-registering, to avoid a duplicate. Each existing instance keeps its
        access group, and takes the title and hostname of the pending instance.
        WSL instances may be matched automatically to an existing instance with
        the same name on their host, regardless of the instance chosen here.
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
                      {existing.title} will be replaced by {pending.title}
                    </li>
                  ))}
                </ul>
                <p className="u-margin--bottom">
                  Each existing instance keeps its access group. Its title and
                  hostname are overwritten, and its package, user and network
                  inventory is re-synchronized.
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
