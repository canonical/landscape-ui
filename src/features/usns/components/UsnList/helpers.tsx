import NoData from "@/components/layout/NoData";
import TruncatedCell from "@/components/layout/TruncatedCell";
import { DISPLAY_DATE_TIME_FORMAT } from "@/constants";
import date from "@/libs/date";
import type { ExpandedCell } from "@/types/ExpandedCell";
import type { Usn } from "@/types/Usn";
import { Button } from "@canonical/react-components";
import classNames from "classnames";
import type { HTMLProps, ReactNode } from "react";
import type {
  Cell,
  CellProps,
  Column,
  Row,
  TableCellProps,
  TableRowProps,
} from "react-table";
import type {
  GetUsnCellExpansion,
  UsnCellExpansion,
} from "../../hooks/useUsnExpandedCell";
import { EMPTY_USN } from "./constants";
import classes from "./UsnList.module.scss";

export const getUsnsWithExpanded = ({
  expandedCell,
  isUsnsLoading = false,
  showSelectAllButton = false,
  usns,
}: {
  expandedCell: ExpandedCell;
  isUsnsLoading?: boolean;
  showSelectAllButton?: boolean;
  usns: Usn[];
}) => {
  const rowIndexToInsert =
    expandedCell?.column === "computers_count" ||
    expandedCell?.column === "release_packages"
      ? expandedCell.row + 1
      : 0;

  return [
    ...[EMPTY_USN].slice(showSelectAllButton ? 0 : 1),
    ...usns.slice(0, rowIndexToInsert || usns.length),
    ...usns.slice(rowIndexToInsert ? rowIndexToInsert - 1 : usns.length),
    ...[EMPTY_USN].slice(isUsnsLoading ? 0 : 1),
  ];
};

export const handleCellProps =
  ({
    expandedCell,
    isUsnsLoading,
    lastUsnIndex,
    showSelectAllButton,
  }: {
    expandedCell: ExpandedCell;
    isUsnsLoading?: boolean;
    lastUsnIndex?: number;
    showSelectAllButton?: boolean;
  }) =>
  ({ column, row: { index } }: Cell<Usn>) => {
    const cellProps: Partial<TableCellProps & HTMLProps<HTMLTableCellElement>> =
      {};
    const isExpandedDetailsRow =
      expandedCell?.row === index - 1 &&
      ["computers_count", "release_packages"].includes(expandedCell.column);
    const isExpandedColumnCell =
      expandedCell?.column === column.id && expandedCell.row === index;

    if (
      (showSelectAllButton && index === 0) ||
      (isUsnsLoading && index === lastUsnIndex) ||
      isExpandedDetailsRow
    ) {
      if (column.id === "usn") {
        cellProps.colSpan = 4;
        if (isExpandedDetailsRow) {
          cellProps.className = classes.innerTable;
        }
      } else {
        cellProps.className = classes.hidden;
        cellProps["aria-hidden"] = true;
      }
    } else if (column.id === "usn") {
      cellProps.role = "rowheader";
    } else if (column.id === "cves") {
      cellProps["aria-label"] = "CVE(s)";

      if (isExpandedColumnCell) {
        cellProps.className = "expandedCell";
      }
    } else if (column.id === "date") {
      cellProps["aria-label"] = "Date published";
    } else if (column.id === "computers_count") {
      cellProps["aria-label"] = "Affected instances";
      cellProps.className = isExpandedColumnCell
        ? classes.expanded
        : classes.row;
    } else if (column.id === "release_packages") {
      cellProps["aria-label"] = "Affected packages";
      cellProps.className = isExpandedColumnCell
        ? classes.expanded
        : classes.row;
    }

    return cellProps;
  };

export const handleRowProps =
  (expandedCell: ExpandedCell) =>
  ({ index }: Row<Usn>) => {
    const rowProps: Partial<TableRowProps & HTMLProps<HTMLTableRowElement>> =
      {};
    const isExpandedCveRow =
      expandedCell &&
      expandedCell.column === "cves" &&
      expandedCell.row === index;

    if (isExpandedCveRow) {
      rowProps.className = "expandedRow";
    }

    return rowProps;
  };

const renderExpandButton = (
  { isExpanded, onToggle }: UsnCellExpansion,
  label: ReactNode,
) => (
  <Button
    type="button"
    className={classNames("p-accordion__tab", classes.expandButton)}
    aria-expanded={isExpanded}
    onClick={onToggle}
  >
    {label}
  </Button>
);

export const getSharedUsnColumns = (getExpansion: GetUsnCellExpansion) =>
  ({
    cves: {
      accessor: "cves",
      Header: "CVE(s)",
      Cell: ({ column, row: { original, index } }: CellProps<Usn>) => {
        if (!original.cves.length) {
          return <NoData />;
        }

        const { isExpanded, onToggle } = getExpansion(column.id, index);

        return (
          <TruncatedCell
            content={original.cves.map(({ cve, cve_link }) => (
              <span key={cve} className={classes.cve}>
                <a
                  href={cve_link}
                  target="_blank"
                  rel="nofollow noopener noreferrer"
                  className={classes.cveLink}
                >
                  {cve}
                </a>
              </span>
            ))}
            isExpanded={isExpanded}
            onExpand={onToggle}
          />
        );
      },
    },
    date: {
      accessor: "date",
      Header: "Date published",
      Cell: ({ row: { original } }: CellProps<Usn>) =>
        date(original.date).isValid() ? (
          <span className="font-monospace">
            {date(original.date).format(DISPLAY_DATE_TIME_FORMAT)}
          </span>
        ) : (
          <NoData />
        ),
    },
    computersCount: {
      accessor: "computers_count",
      Header: "Affected instances",
      Cell: ({ column, row: { index, original } }: CellProps<Usn>) =>
        renderExpandButton(
          getExpansion(column.id, index),
          original.computers_count,
        ),
    },
    releasePackages: {
      accessor: "release_packages",
      Header: "Affected packages",
      Cell: ({ column, row: { index } }: CellProps<Usn>) => {
        const expansion = getExpansion(column.id, index);

        return renderExpandButton(
          expansion,
          `${expansion.isExpanded ? "Hide" : "Show"} packages`,
        );
      },
    },
  }) satisfies Record<string, Column<Usn>>;
