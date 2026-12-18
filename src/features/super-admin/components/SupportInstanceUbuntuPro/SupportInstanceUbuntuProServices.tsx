import NoData from "@/components/layout/NoData";
import ResponsiveTable from "@/components/layout/ResponsiveTable";
import { TableIcon } from "@/components/ui";
import type { UbuntuProService } from "@/types/Instance";
import type { FC } from "react";
import { useMemo } from "react";
import type { CellProps, Column } from "react-table";
import classes from "./SupportInstanceUbuntuProServices.module.scss";

const STATUS_COLUMN: Column<UbuntuProService> = {
  accessor: "status",
  Header: "Status",
  Cell: ({ row: { original } }: CellProps<UbuntuProService>) => {
    if (!original.status) {
      return <NoData />;
    }

    return original.status === "enabled" ? (
      <TableIcon icon="success" severity="positive">
        {original.status}
      </TableIcon>
    ) : (
      <TableIcon icon="error" severity="neutral">
        {original.status}
      </TableIcon>
    );
  },
  // Reserves the icon gutter that `TableIcon` renders into.
  getCellIcon: () => false,
};

const AUTO_ENABLED_COLUMN: Column<UbuntuProService> = {
  accessor: "auto_enabled",
  Header: "Auto enabled",
  Cell: ({ row: { original } }: CellProps<UbuntuProService>) =>
    original.auto_enabled ?? <NoData />,
};

interface SupportInstanceUbuntuProServicesProps {
  readonly services: UbuntuProService[];
  /** Whether the subscription is not attached yet, only what attaching would give. */
  readonly simulated?: boolean;
}

/** The services of an instance's Ubuntu Pro subscription, read-only. */
const SupportInstanceUbuntuProServices: FC<
  SupportInstanceUbuntuProServicesProps
> = ({ services, simulated = false }) => {
  const columns = useMemo<Column<UbuntuProService>[]>(
    () => [
      {
        accessor: "name",
        Header: "Name",
      },
      {
        accessor: "entitled",
        Header: "Entitled",
        Cell: ({ row: { original } }: CellProps<UbuntuProService>) =>
          original.entitled ?? <NoData />,
      },
      simulated ? AUTO_ENABLED_COLUMN : STATUS_COLUMN,
      {
        accessor: "description",
        Header: "Description",
        className: classes.description,
      },
    ],
    [simulated],
  );

  return (
    <ResponsiveTable
      columns={columns}
      data={services}
      emptyMsg="No services found."
    />
  );
};

export default SupportInstanceUbuntuProServices;
