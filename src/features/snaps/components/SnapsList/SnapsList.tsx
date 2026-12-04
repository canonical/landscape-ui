import LoadingState from "@/components/layout/LoadingState";
import NoData from "@/components/layout/NoData";
import ResponsiveTable from "@/components/layout/ResponsiveTable";
import { DISPLAY_DATE_TIME_FORMAT } from "@/constants";
import { Tooltip } from "@/components/ui";
import useSidePanel from "@/hooks/useSidePanel";
import { Button, CheckboxInput } from "@canonical/react-components";
import date from "@/libs/date";
import type { FC } from "react";
import { Suspense, useCallback, useMemo } from "react";
import type { CellProps, Column, Row } from "react-table";
import type { InstalledSnap } from "../../types";
import SnapDetails from "../SnapDetails";
import classes from "./SnapsList.module.scss";
import { handleCellProps } from "./helpers";

interface SnapsListProps {
  readonly installedSnaps: InstalledSnap[];
  readonly instanceTitle: string;
  readonly selectedSnaps: InstalledSnap[];
  readonly setSelectedSnaps: (items: InstalledSnap[]) => void;
  readonly isSnapsLoading: boolean;
}

const SnapsList: FC<SnapsListProps> = ({
  installedSnaps,
  instanceTitle,
  selectedSnaps,
  isSnapsLoading,
  setSelectedSnaps,
}) => {
  const { setSidePanelContent } = useSidePanel();

  const handleSelectionChange = useCallback(
    (row: Row<InstalledSnap>) => {
      if (selectedSnaps.includes(row.original)) {
        setSelectedSnaps(selectedSnaps.filter((s) => s !== row.original));
      } else {
        setSelectedSnaps([...selectedSnaps, row.original]);
      }
    },
    [selectedSnaps, setSelectedSnaps],
  );

  const toggleAll = useCallback(() => {
    setSelectedSnaps(selectedSnaps.length !== 0 ? [] : [...installedSnaps]);
  }, [selectedSnaps, installedSnaps, setSelectedSnaps]);

  const handleShowSnapDetails = useCallback(
    (snap: InstalledSnap) => {
      setSidePanelContent(
        `${snap.snap.name} details`,
        <Suspense fallback={<LoadingState />}>
          <SnapDetails installedSnap={snap} instanceTitle={instanceTitle} />
        </Suspense>,
      );
    },
    [setSidePanelContent, instanceTitle],
  );

  const columns = useMemo<Column<InstalledSnap>[]>(
    () => [
      {
        Header: (
          <>
            <CheckboxInput
              label={<span className="u-off-screen">Toggle all</span>}
              inline
              onChange={toggleAll}
              checked={
                selectedSnaps.length === installedSnaps.length &&
                installedSnaps.length !== 0
              }
              indeterminate={
                selectedSnaps.length !== 0 &&
                selectedSnaps.length < installedSnaps.length
              }
            />
            <span>Name</span>
          </>
        ),
        accessor: "name",
        Cell: ({ row }: CellProps<InstalledSnap>) => (
          <>
            <CheckboxInput
              label={
                <span className="u-off-screen">{row.original.snap.name}</span>
              }
              inline
              checked={selectedSnaps.includes(row.original)}
              onChange={() => {
                handleSelectionChange(row);
              }}
            />
            <Button
              type="button"
              appearance="link"
              className="u-no-margin--bottom u-no-padding--top"
              onClick={() => {
                handleShowSnapDetails(row.original);
              }}
              aria-label={`Show details of snap ${row.original.snap.name}`}
            >
              {row.original.snap.name}
            </Button>
          </>
        ),
      },
      {
        Header: "channel",
        accessor: "channel",
        Cell: ({ row }: CellProps<InstalledSnap>) => (
          <>{row.original.tracking_channel}</>
        ),
      },
      {
        Header: "held until",
        accessor: "held_until",
        className: "large-cell",
        Cell: ({ row }: CellProps<InstalledSnap>) => (
          <>
            {date(row.original.held_until).isValid() ? (
              <span className="font-monospace">
                {" "}
                {date(row.original.held_until).format(DISPLAY_DATE_TIME_FORMAT)}
              </span>
            ) : (
              <NoData />
            )}
          </>
        ),
      },
      {
        Header: "version",
        accessor: "version",
        Cell: ({ row }: CellProps<InstalledSnap>) => (
          <>
            {row.original.held_until ? (
              <Tooltip message="This snap is held">
                {row.original.version}
              </Tooltip>
            ) : (
              row.original.version
            )}
          </>
        ),
        getCellIcon: ({ row }: CellProps<InstalledSnap>) => {
          if (row.original.held_until) {
            return `pause ${classes.pause}`;
          }
          return null;
        },
      },
      {
        Header: "summary",
        accessor: "summary",
        className: classes.details,
        Cell: ({ row }: CellProps<InstalledSnap>) => (
          <>{row.original.snap.summary}</>
        ),
      },
    ],
    [
      selectedSnaps,
      installedSnaps,
      handleSelectionChange,
      handleShowSnapDetails,
      toggleAll,
    ],
  );

  return (
    <ResponsiveTable
      columns={columns}
      data={installedSnaps}
      getCellProps={handleCellProps}
      emptyMsg={
        isSnapsLoading
          ? "Loading..."
          : "No snaps found according to your search parameters"
      }
      minWidth={1150}
    />
  );
};

export default SnapsList;
