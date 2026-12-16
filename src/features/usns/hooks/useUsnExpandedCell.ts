import type { ExpandedCell } from "@/types/ExpandedCell";
import { useCallback, useRef, useState } from "react";
import { useEventListener } from "usehooks-ts";

/** Whether a cell is expanded, and how to toggle it. */
export interface UsnCellExpansion {
  readonly isExpanded: boolean;
  readonly onToggle: () => void;
}

export type GetUsnCellExpansion = (
  column: string,
  row: number,
) => UsnCellExpansion;

const DETAILS_ROW_COLUMNS = ["computers_count", "release_packages"];

/**
 * The expanded cell of a USN table. An expanded CVE cell closes on a click
 * outside its row or on Escape; attach `tableRef` to an element wrapping the
 * table.
 */
const useUsnExpandedCell = () => {
  const [expandedCell, setExpandedCell] = useState<ExpandedCell>(null);

  const tableRef = useRef<HTMLDivElement>(null);

  // The row is looked up when the click happens, since an expanded details
  // row shifts the rows below it.
  useEventListener("mousedown", (event) => {
    if (expandedCell?.column !== "cves") {
      return;
    }

    const row =
      tableRef.current?.querySelectorAll("tbody tr")[expandedCell.row];

    if (!row?.contains(event.target as Node)) {
      setExpandedCell(null);
    }
  });

  useEventListener("keydown", (event) => {
    if (event.key === "Escape" && expandedCell?.column === "cves") {
      setExpandedCell(null);
    }
  });

  const toggleExpandedCell = useCallback((column: string, row: number) => {
    setExpandedCell((prevState) => {
      if (prevState?.column === column && prevState.row === row) {
        return null;
      }

      // An expanded details row above shifts the clicked row down by one.
      return {
        column,
        row:
          prevState &&
          DETAILS_ROW_COLUMNS.includes(prevState.column) &&
          prevState.row < row
            ? row - 1
            : row,
      };
    });
  }, []);

  const getExpansion = useCallback(
    (column: string, row: number): UsnCellExpansion => ({
      isExpanded: expandedCell?.column === column && expandedCell.row === row,
      onToggle: () => {
        toggleExpandedCell(column, row);
      },
    }),
    [expandedCell, toggleExpandedCell],
  );

  return { expandedCell, getExpansion, tableRef };
};

export default useUsnExpandedCell;
