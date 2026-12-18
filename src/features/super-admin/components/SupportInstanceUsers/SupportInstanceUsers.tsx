import HeaderWithSearch from "@/components/form/HeaderWithSearch";
import EmptyState from "@/components/layout/EmptyState";
import LoadingState from "@/components/layout/LoadingState";
import { TablePagination } from "@/components/layout/TablePagination";
import { MAX_USERS_LIMIT } from "@/features/users";
import usePageParams from "@/hooks/usePageParams";
import { Notification } from "@canonical/react-components";
import type { FC } from "react";
import { useMemo } from "react";
import { useGetStaffInstanceUsers } from "../../api";
import type { SupportInstanceTabProps } from "../../types";
import { filterUsers } from "./helpers";
import SupportInstanceUsersList from "./SupportInstanceUsersList";

/** The Users tab of an instance in a support session: read-only. */
const SupportInstanceUsers: FC<SupportInstanceTabProps> = ({
  name,
  instance,
}) => {
  const { search, currentPage, pageSize } = usePageParams();

  const {
    staffInstanceUsers,
    staffInstanceUsersCount = 0,
    staffInstanceUsersError,
    isGettingStaffInstanceUsers,
  } = useGetStaffInstanceUsers(name, instance.id);

  // The users are loaded at once, so they are searched and paged here.
  const filteredUsers = useMemo(
    () => filterUsers(staffInstanceUsers, search),
    [staffInstanceUsers, search],
  );

  const users = useMemo(
    () =>
      filteredUsers.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filteredUsers, currentPage, pageSize],
  );

  if (staffInstanceUsersError) {
    throw staffInstanceUsersError;
  }

  if (isGettingStaffInstanceUsers) {
    return <LoadingState />;
  }

  if (!staffInstanceUsers.length) {
    return <EmptyState icon="connected" title="No users found" />;
  }

  return (
    <>
      <HeaderWithSearch />
      {staffInstanceUsersCount > MAX_USERS_LIMIT && (
        <Notification
          severity="caution"
          title={`Showing the first ${MAX_USERS_LIMIT} of ${staffInstanceUsersCount} users`}
        />
      )}
      <SupportInstanceUsersList
        name={name}
        instanceId={instance.id}
        users={users}
        emptyMsg={`No users found with the search "${search}".`}
      />
      <TablePagination
        totalItems={filteredUsers.length}
        currentItemCount={users.length}
      />
    </>
  );
};

export default SupportInstanceUsers;
