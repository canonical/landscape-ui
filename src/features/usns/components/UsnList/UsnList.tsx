import ExpandableTable from "@/components/layout/ExpandableTable";
import LoadingState from "@/components/layout/LoadingState";
import ResponsiveTable from "@/components/layout/ResponsiveTable";
import SelectAllButton from "@/components/layout/SelectAllButton";
import { TablePagination } from "@/components/layout/TablePagination";
import type { Instance } from "@/types/Instance";
import type { Usn } from "@/types/Usn";
import { CheckboxInput } from "@canonical/react-components";
import type { FC } from "react";
import { useMemo } from "react";
import type { CellProps, Column } from "react-table";
import useUsnExpandedCell from "../../hooks/useUsnExpandedCell";
import UsnPackagesContainer from "../UsnPackagesContainer";
import {
  getSharedUsnColumns,
  getUsnsWithExpanded,
  handleCellProps,
  handleRowProps,
} from "./helpers";
import classes from "./UsnList.module.scss";

type UsnListProps = {
  readonly instances: Instance[];
  readonly onSelectedUsnsChange: (usns: string[]) => void;
  readonly selectedUsns: string[];
  readonly totalUsnCount: number;
  readonly usns: Usn[];
} & (
  | {
      tableType: "paginated";
      search: string;
    }
  | {
      tableType: "expandable";
      isUsnsLoading: boolean;
      onNextPageFetch: () => void;
      onSelectAllClick: () => void;
      showSelectAllButton: boolean;
      totalSelectedUsnCount: number;
    }
);

const UsnList: FC<UsnListProps> = ({
  instances,
  onSelectedUsnsChange,
  selectedUsns,
  totalUsnCount,
  usns,
  ...otherProps
}) => {
  const { expandedCell, getExpansion, tableRef } = useUsnExpandedCell();

  const showSelectAllButton =
    otherProps.tableType === "expandable" && otherProps.showSelectAllButton;
  const isUsnsLoading =
    otherProps.tableType === "expandable" && otherProps.isUsnsLoading;

  const securityIssues = useMemo<Usn[]>(
    (): Usn[] =>
      getUsnsWithExpanded({
        expandedCell,
        isUsnsLoading,
        showSelectAllButton,
        usns,
      }),
    [usns, expandedCell, isUsnsLoading, showSelectAllButton],
  );

  const handleToggleSingleUsn = (usn: string) => {
    onSelectedUsnsChange(
      selectedUsns.includes(usn)
        ? selectedUsns.filter((selectedUsn) => selectedUsn !== usn)
        : [...selectedUsns, usn],
    );
  };

  const securityIssueColumns = useMemo<Column<Usn>[]>(() => {
    const sharedColumns = getSharedUsnColumns(getExpansion);

    return [
      {
        accessor: "usn",
        Header: (
          <>
            <CheckboxInput
              inline
              label={
                <span className="u-off-screen">Toggle all security issues</span>
              }
              disabled={securityIssues.length === 0 || isUsnsLoading}
              indeterminate={
                selectedUsns.length > 0 && selectedUsns.length < usns.length
              }
              checked={
                selectedUsns.length > 0 && selectedUsns.length === usns.length
              }
              onChange={() => {
                onSelectedUsnsChange(
                  selectedUsns.length > 0 ? [] : usns.map(({ usn }) => usn),
                );
              }}
            />
            USN
          </>
        ),
        Cell: ({ row: { index, original } }: CellProps<Usn>) => {
          const isExpandedDetailsRow =
            expandedCell &&
            expandedCell.row === index - 1 &&
            ["computers_count", "release_packages"].includes(
              expandedCell.column,
            );

          if (index === 0 && showSelectAllButton) {
            return (
              <SelectAllButton
                count={otherProps.totalSelectedUsnCount}
                itemName={{
                  plural: "security issues",
                  singular: "security issue",
                }}
                onClick={otherProps.onSelectAllClick}
                totalCount={totalUsnCount}
              />
            );
          }

          if (isExpandedDetailsRow) {
            return (
              <UsnPackagesContainer
                isRemovable={
                  expandedCell.column === "release_packages" &&
                  otherProps.tableType === "paginated"
                }
                instances={instances}
                listType={
                  expandedCell.column === "release_packages"
                    ? "packages"
                    : "instances"
                }
                usn={securityIssues[expandedCell.row]?.usn ?? ""}
              />
            );
          }

          if (isUsnsLoading && index === securityIssues.length - 1) {
            return <LoadingState />;
          }

          return (
            <>
              <CheckboxInput
                inline
                labelClassName="u-no-margin--bottom u-no-padding--top"
                label={
                  <span className="u-off-screen">{`Toggle ${original.usn}`}</span>
                }
                disabled={isUsnsLoading}
                name="usn"
                checked={selectedUsns.includes(original.usn)}
                onChange={() => {
                  handleToggleSingleUsn(original.usn);
                }}
              />
              <a
                href={original.usn_link}
                target="_blank"
                rel="nofollow noopener noreferrer"
              >
                {original.usn}
              </a>
            </>
          );
        },
      },
      sharedColumns.cves,
      sharedColumns.date,
      sharedColumns.computersCount,
      sharedColumns.releasePackages,
    ].filter(({ accessor }) =>
      otherProps.tableType === "paginated"
        ? accessor !== "computers_count"
        : accessor !== "date",
    );
  }, [
    securityIssues,
    isUsnsLoading,
    selectedUsns.length,
    otherProps.tableType,
    expandedCell,
    getExpansion,
  ]);

  if (otherProps.tableType === "expandable") {
    return (
      <div ref={tableRef} className={classes.wrapper}>
        <ExpandableTable
          columns={securityIssueColumns}
          data={securityIssues}
          getCellProps={handleCellProps({
            expandedCell,
            isUsnsLoading,
            lastUsnIndex: securityIssues.length - 1,
            showSelectAllButton,
          })}
          getRowProps={handleRowProps(expandedCell)}
          itemCount={usns.length}
          itemNames={{ plural: "security issues", singular: "security issue" }}
          onLimitChange={otherProps.onNextPageFetch}
          totalCount={totalUsnCount}
        />
      </div>
    );
  }

  return (
    <>
      <div ref={tableRef}>
        <ResponsiveTable
          columns={securityIssueColumns}
          data={securityIssues}
          getCellProps={handleCellProps({ expandedCell })}
          getRowProps={handleRowProps(expandedCell)}
          emptyMsg={`No security issues found with the search "${otherProps.search}"`}
        />
      </div>
      <TablePagination
        handleClearSelection={() => {
          onSelectedUsnsChange([]);
        }}
        totalItems={totalUsnCount}
        currentItemCount={usns.length}
      />
    </>
  );
};

export default UsnList;
