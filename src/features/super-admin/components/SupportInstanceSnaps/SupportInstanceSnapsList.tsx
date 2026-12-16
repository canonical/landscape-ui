import LoadingState from "@/components/layout/LoadingState";
import NoData from "@/components/layout/NoData";
import ResponsiveTable from "@/components/layout/ResponsiveTable";
import { TableIcon, Tooltip } from "@/components/ui";
import { DISPLAY_DATE_TIME_FORMAT } from "@/constants";
import type { InstalledSnap } from "@/features/snaps";
import useSidePanel from "@/hooks/useSidePanel";
import date from "@/libs/date";
import { Button } from "@canonical/react-components";
import type { FC } from "react";
import { lazy, Suspense, useCallback, useMemo } from "react";
import type { CellProps, Column } from "react-table";
import classes from "./SupportInstanceSnapsList.module.scss";

const SupportInstanceSnapDetails = lazy(
  async () => import("./SupportInstanceSnapDetails"),
);

interface SupportInstanceSnapsListProps {
  readonly snaps: InstalledSnap[];
  readonly emptyMsg: string;
}

/** An instance's installed snaps, read-only: a name opens its details. */
const SupportInstanceSnapsList: FC<SupportInstanceSnapsListProps> = ({
  snaps,
  emptyMsg,
}) => {
  const { setSidePanelContent } = useSidePanel();

  const openDetails = useCallback(
    (installedSnap: InstalledSnap) => {
      setSidePanelContent(
        `${installedSnap.snap.name} details`,
        <Suspense fallback={<LoadingState />}>
          <SupportInstanceSnapDetails installedSnap={installedSnap} />
        </Suspense>,
      );
    },
    [setSidePanelContent],
  );

  const columns = useMemo<Column<InstalledSnap>[]>(
    () => [
      {
        id: "name",
        Header: "Name",
        Cell: ({ row: { original } }: CellProps<InstalledSnap>) => (
          <Button
            type="button"
            appearance="link"
            className="u-no-margin--bottom u-no-padding--top u-align-text--left"
            onClick={() => {
              openDetails(original);
            }}
          >
            {original.snap.name}
          </Button>
        ),
      },
      {
        accessor: "tracking_channel",
        Header: "Channel",
      },
      {
        accessor: "held_until",
        Header: "Held until",
        className: "large-cell",
        Cell: ({ row: { original } }: CellProps<InstalledSnap>) =>
          date(original.held_until).isValid() ? (
            <span className="font-monospace">
              {date(original.held_until).format(DISPLAY_DATE_TIME_FORMAT)}
            </span>
          ) : (
            <NoData />
          ),
      },
      {
        accessor: "version",
        Header: "Version",
        Cell: ({ row: { original } }: CellProps<InstalledSnap>) =>
          original.held_until ? (
            <TableIcon icon="media-pause">
              <Tooltip message="This snap is held">{original.version}</Tooltip>
            </TableIcon>
          ) : (
            original.version
          ),
        // Reserves the icon gutter that `TableIcon` renders into.
        getCellIcon: () => false,
      },
      {
        id: "summary",
        Header: "Summary",
        className: classes.summary,
        Cell: ({ row: { original } }: CellProps<InstalledSnap>) =>
          original.snap.summary ?? <NoData />,
      },
    ],
    [openDetails],
  );

  return (
    <ResponsiveTable
      columns={columns}
      data={snaps}
      emptyMsg={emptyMsg}
      minWidth={1000}
    />
  );
};

export default SupportInstanceSnapsList;
