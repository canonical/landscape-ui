import ResponsiveTable from "@/components/layout/ResponsiveTable";
import { DISPLAY_DATE_TIME_FORMAT } from "@/constants";
import type { Process } from "@/features/processes";
import date from "@/libs/date";
import type { FC } from "react";
import type { CellProps, Column } from "react-table";

const COLUMNS: Column<Process>[] = [
  {
    accessor: "name",
    Header: "Command",
    className: "large-cell",
  },
  {
    accessor: "state",
    Header: "State",
  },
  {
    accessor: "vm_size",
    Header: "VM size",
  },
  {
    accessor: "cpu_utilisation",
    Header: "CPU (%)",
    Cell: ({ row: { original } }: CellProps<Process>) =>
      `${(100 * original.cpu_utilisation).toFixed(1)}%`,
  },
  {
    accessor: "pid",
    Header: "PID",
  },
  {
    accessor: "start_time",
    Header: "Started at",
    className: "large-cell",
    Cell: ({ row: { original } }: CellProps<Process>) => (
      <span className="font-monospace">
        {date(original.start_time).format(DISPLAY_DATE_TIME_FORMAT)}
      </span>
    ),
  },
  {
    accessor: "gid",
    Header: "Group",
  },
];

interface SupportInstanceProcessesListProps {
  readonly processes: Process[];
  readonly emptyMsg: string;
}

/** An instance's processes, read-only. */
const SupportInstanceProcessesList: FC<SupportInstanceProcessesListProps> = ({
  processes,
  emptyMsg,
}) => (
  <ResponsiveTable columns={COLUMNS} data={processes} emptyMsg={emptyMsg} />
);

export default SupportInstanceProcessesList;
