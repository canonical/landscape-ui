import LoadingState from "@/components/layout/LoadingState";
import NoData from "@/components/layout/NoData";
import ResponsiveTable from "@/components/layout/ResponsiveTable";
import { TableIcon } from "@/components/ui";
import useSidePanel from "@/hooks/useSidePanel";
import type { User } from "@/types/User";
import { Button } from "@canonical/react-components";
import type { FC } from "react";
import { lazy, Suspense, useCallback, useMemo } from "react";
import type { CellProps, Column } from "react-table";
import { getUserStatusLabel } from "./helpers";

const SupportInstanceUserDetails = lazy(
  async () => import("./SupportInstanceUserDetails"),
);

const StatusCell: FC<{ readonly user: User }> = ({ user }) => {
  if (user.pending_activity) {
    return (
      <TableIcon icon="in-progress">
        Pending activity to {user.pending_activity.operation}
      </TableIcon>
    );
  }

  return (
    <TableIcon icon={user.enabled ? "unlocked" : "locked"}>
      {getUserStatusLabel(user)}
    </TableIcon>
  );
};

interface SupportInstanceUsersListProps {
  /** The account the instance belongs to. */
  readonly name: string;
  readonly instanceId: number;
  readonly users: User[];
  readonly emptyMsg: string;
}

/** An instance's users, read-only: a username opens its details. */
const SupportInstanceUsersList: FC<SupportInstanceUsersListProps> = ({
  name,
  instanceId,
  users,
  emptyMsg,
}) => {
  const { setSidePanelContent } = useSidePanel();

  const openDetails = useCallback(
    (user: User) => {
      setSidePanelContent(
        "User details",
        <Suspense fallback={<LoadingState />}>
          <SupportInstanceUserDetails
            name={name}
            instanceId={instanceId}
            user={user}
          />
        </Suspense>,
      );
    },
    [name, instanceId, setSidePanelContent],
  );

  const columns = useMemo<Column<User>[]>(
    () => [
      {
        accessor: "username",
        Header: "Username",
        Cell: ({ row: { original } }: CellProps<User>) => (
          <Button
            type="button"
            appearance="link"
            className="u-no-margin--bottom u-no-padding--top u-align-text--left"
            onClick={() => {
              openDetails(original);
            }}
          >
            {original.username}
          </Button>
        ),
      },
      {
        accessor: "enabled",
        Header: "Status",
        Cell: ({ row: { original } }: CellProps<User>) => (
          <StatusCell user={original} />
        ),
        // Reserves the icon gutter that `TableIcon` renders into.
        getCellIcon: () => false,
      },
      {
        accessor: "uid",
        Header: "UID",
      },
      {
        accessor: "name",
        Header: "Full name",
        Cell: ({ row: { original } }: CellProps<User>) =>
          original.name || <NoData />,
      },
    ],
    [openDetails],
  );

  return <ResponsiveTable columns={columns} data={users} emptyMsg={emptyMsg} />;
};

export default SupportInstanceUsersList;
