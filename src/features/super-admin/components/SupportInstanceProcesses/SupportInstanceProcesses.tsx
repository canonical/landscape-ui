import HeaderWithSearch from "@/components/form/HeaderWithSearch";
import EmptyState from "@/components/layout/EmptyState";
import LoadingState from "@/components/layout/LoadingState";
import { TablePagination } from "@/components/layout/TablePagination";
import usePageParams from "@/hooks/usePageParams";
import type { FC } from "react";
import { useGetStaffInstanceProcesses } from "../../api";
import type { SupportInstanceTabProps } from "../../types";
import SupportInstanceProcessesList from "./SupportInstanceProcessesList";

/** The Processes tab of an instance in a support session: read-only. */
const SupportInstanceProcesses: FC<SupportInstanceTabProps> = ({
  name,
  instance,
}) => {
  const { search, currentPage, pageSize } = usePageParams();

  const {
    staffInstanceProcesses,
    staffInstanceProcessesCount,
    staffInstanceProcessesError,
    isGettingStaffInstanceProcesses,
  } = useGetStaffInstanceProcesses(name, instance.id, {
    search,
    limit: pageSize,
    offset: (currentPage - 1) * pageSize,
  });

  if (staffInstanceProcessesError) {
    throw staffInstanceProcessesError;
  }

  if (
    !isGettingStaffInstanceProcesses &&
    !(staffInstanceProcessesCount || search)
  ) {
    return <EmptyState icon="connected" title="No processes running" />;
  }

  return (
    <>
      <HeaderWithSearch />
      {isGettingStaffInstanceProcesses ? (
        <LoadingState />
      ) : (
        <>
          <SupportInstanceProcessesList
            processes={staffInstanceProcesses}
            emptyMsg={`No processes found with the search "${search}".`}
          />
          <TablePagination
            totalItems={staffInstanceProcessesCount}
            currentItemCount={staffInstanceProcesses.length}
          />
        </>
      )}
    </>
  );
};

export default SupportInstanceProcesses;
