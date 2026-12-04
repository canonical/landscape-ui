import { LIST_ACTIONS_COLUMN_PROPS } from "@/components/layout/ListActions";
import LoadingState from "@/components/layout/LoadingState";
import NoData from "@/components/layout/NoData";
import ResponsiveTable from "@/components/layout/ResponsiveTable";
import StaticLink from "@/components/layout/StaticLink";
import TruncatedCell from "@/components/layout/TruncatedCell";
import { DISPLAY_DATE_TIME_FORMAT } from "@/constants";
import useAuth from "@/hooks/useAuth";
import { useExpandableRow } from "@/hooks/useExpandableRow";
import usePageParams from "@/hooks/usePageParams";
import useRoles from "@/hooks/useRoles";
import useSidePanel from "@/hooks/useSidePanel";
import { ROUTES } from "@/libs/routes";
import type { SelectOption } from "@/types/SelectOption";
import { Button } from "@canonical/react-components";
import date from "@/libs/date";
import type { FC, ReactElement } from "react";
import { lazy, Suspense, useCallback, useMemo } from "react";
import type { CellProps, Column } from "react-table";
import { formatTitleCase } from "../../helpers";
import { useOpenScriptDetails } from "../../hooks";
import type { Script } from "../../types";
import ScriptListActions from "../ScriptListActions";
import { STATUS_OPTIONS } from "../ScriptsHeader/constants";
import { getCellProps, getRowProps } from "./helpers";
import classes from "./ScriptList.module.scss";

const ScriptDetails = lazy(async () => import("../ScriptDetails"));

interface ScriptListProps {
  readonly scripts: Script[];
}

const ScriptList: FC<ScriptListProps> = ({ scripts }) => {
  const { search, status } = usePageParams();
  const { setSidePanelContent } = useSidePanel();
  const { isFeatureEnabled } = useAuth();
  const { getAccessGroupQuery } = useRoles();
  const { data: accessGroupsResponse } = getAccessGroupQuery();
  const { expandedRowIndex, getTableRowsRef, handleExpand } =
    useExpandableRow();

  const openViewPanel = useCallback(
    (script: Script) => {
      setSidePanelContent(
        script.title,
        <Suspense fallback={<LoadingState />}>
          <ScriptDetails scriptId={script.id} />
        </Suspense>,
      );
    },
    [setSidePanelContent],
  );

  useOpenScriptDetails((profile) => {
    openViewPanel(profile);
  });

  const accessGroupOptions: SelectOption[] = (
    accessGroupsResponse?.data ?? []
  ).map(({ name, title }) => ({
    label: title,
    value: name,
  }));

  const columns = useMemo<Column<Script>[]>(() => {
    const result = [
      {
        Header: "Name",
        id: "name",
        Cell: ({ row: { original } }: CellProps<Script>) => (
          <Button
            type="button"
            appearance="link"
            className="u-no-margin--bottom u-no-padding--top u-align-text--left"
            aria-label={`Show details of script ${original.title}`}
            onClick={() => {
              openViewPanel(original);
            }}
          >
            {original.title}
          </Button>
        ),
      },
      {
        Header: "Status",
        id: "status",
        Cell: ({ row }: CellProps<Script>) => (
          <>{formatTitleCase(row.original.status)}</>
        ),
        getCellIcon: ({ row }: CellProps<Script>) => {
          if (row.original.status === "ACTIVE") {
            return "status-succeeded-small";
          }
          return "status-queued-small";
        },
      },
      {
        accessor: "access_group",
        Header: "Access group",
        Cell: ({ row }: CellProps<Script>) =>
          accessGroupOptions.find(
            ({ value }) => row.original.access_group === value,
          )?.label ?? row.original.access_group,
      },
      {
        Header: "Associated profiles",
        id: "associated_profiles",
        className: classes.associatedProfiles,
        Cell: ({
          row: {
            original: { script_profiles },
            index,
          },
        }: CellProps<Script>): ReactElement<Element> =>
          script_profiles.length > 0 ? (
            <TruncatedCell
              content={script_profiles.map(({ id, title }) => (
                <StaticLink
                  to={ROUTES.scripts.root({
                    tab: "profiles",
                    sidePath: ["view"],
                    name: id.toString(),
                  })}
                  key={id}
                  className="truncatedItem"
                >
                  {title}
                </StaticLink>
              ))}
              isExpanded={index == expandedRowIndex}
              onExpand={() => {
                handleExpand(index);
              }}
              showCount
            />
          ) : (
            <NoData />
          ),
      },
      {
        Header: "Created",
        id: "created_at",
        className: "large-cell",
        Cell: ({
          row: { original },
        }: CellProps<Script>): ReactElement<Element> => (
          <div>
            <div className="font-monospace">
              {date(original.created_at).format(DISPLAY_DATE_TIME_FORMAT)}
            </div>
            <div className="u-text--muted p-text--small u-no-margin--bottom">
              {original.created_by.name}
            </div>
          </div>
        ),
      },
      {
        Header: "Last modified",
        id: "last_modified_at",
        className: "large-cell",
        Cell: ({
          row: { original },
        }: CellProps<Script>): ReactElement<Element> => (
          <div>
            <div className="font-monospace">
              {date(original.last_edited_at).format(DISPLAY_DATE_TIME_FORMAT)}
            </div>
            <div className="u-text--muted p-text--small u-no-margin--bottom">
              {original.last_edited_by.name}
            </div>
          </div>
        ),
      },
      {
        ...LIST_ACTIONS_COLUMN_PROPS,
        Cell: ({ row: { original } }: CellProps<Script>): ReactElement => (
          <ScriptListActions script={original} />
        ),
      },
    ];

    return isFeatureEnabled("script-profiles")
      ? result
      : result.filter((column) => column.id !== "associated_profiles");
  }, [
    accessGroupOptions,
    expandedRowIndex,
    handleExpand,
    isFeatureEnabled,
    openViewPanel,
  ]);

  const statusLabel = STATUS_OPTIONS.find(
    (option) => option.value === status,
  )?.label;
  const emptyMessage = search
    ? "No scripts found according to your search parameters."
    : `No ${statusLabel && status !== "all" ? `${statusLabel.toLowerCase()} ` : ""}scripts found.`;

  return (
    <ResponsiveTable
      emptyMsg={emptyMessage}
      ref={getTableRowsRef}
      columns={columns}
      data={scripts}
      getCellProps={getCellProps(expandedRowIndex)}
      getRowProps={getRowProps(expandedRowIndex)}
      minWidth={1200}
    />
  );
};

export default ScriptList;
