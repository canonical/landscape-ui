import ResponsiveTable from "@/components/layout/ResponsiveTable";
import {
  getUsnListCellProps,
  getUsnListRowProps,
  getSharedUsnColumns,
  getUsnsWithExpanded,
  useUsnExpandedCell,
} from "@/features/usns";
import type { Instance } from "@/types/Instance";
import type { Usn } from "@/types/Usn";
import type { FC } from "react";
import { useMemo } from "react";
import type { CellProps, Column } from "react-table";
import SupportInstanceUsnPackages from "./SupportInstanceUsnPackages";

interface SupportInstanceUsnListProps {
  readonly name: string;
  readonly instance: Instance;
  readonly usns: Usn[];
  readonly search: string;
}

const SupportInstanceUsnList: FC<SupportInstanceUsnListProps> = ({
  name,
  instance,
  usns,
  search,
}) => {
  const { expandedCell, getExpansion, tableRef } = useUsnExpandedCell();

  const securityIssues = useMemo<Usn[]>(
    (): Usn[] => getUsnsWithExpanded({ expandedCell, usns }),
    [usns, expandedCell],
  );

  const sharedColumns = useMemo(
    () => getSharedUsnColumns(getExpansion),
    [getExpansion],
  );

  const columns = useMemo<Column<Usn>[]>(
    () => [
      {
        accessor: "usn",
        Header: "USN",
        Cell: ({ row }: CellProps<Usn>) => {
          if (
            expandedCell?.column === "release_packages" &&
            expandedCell.row === row.index - 1
          ) {
            return (
              <SupportInstanceUsnPackages
                name={name}
                instance={instance}
                usn={securityIssues[expandedCell.row]?.usn ?? ""}
              />
            );
          }

          return (
            <a
              href={row.original.usn_link}
              target="_blank"
              rel="nofollow noopener noreferrer"
            >
              {row.original.usn}
            </a>
          );
        },
      },
      sharedColumns.cves,
      sharedColumns.date,
      sharedColumns.releasePackages,
    ],
    [expandedCell, securityIssues, name, instance, sharedColumns],
  );

  return (
    <div ref={tableRef}>
      <ResponsiveTable
        columns={columns}
        data={securityIssues}
        getCellProps={getUsnListCellProps({ expandedCell })}
        getRowProps={getUsnListRowProps(expandedCell)}
        emptyMsg={`No security issues found with the search "${search}"`}
      />
    </div>
  );
};

export default SupportInstanceUsnList;
