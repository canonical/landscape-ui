import HeaderWithSearch from "@/components/form/HeaderWithSearch";
import EmptyState from "@/components/layout/EmptyState";
import LoadingState from "@/components/layout/LoadingState";
import { TablePagination } from "@/components/layout/TablePagination";
import usePageParams from "@/hooks/usePageParams";
import type { FC } from "react";
import { useGetStaffInstanceSnaps } from "../../api";
import type { SupportInstanceTabProps } from "../../types";
import SupportInstanceSnapsList from "./SupportInstanceSnapsList";

/** The Snaps tab of an instance in a support session: read-only. */
const SupportInstanceSnaps: FC<SupportInstanceTabProps> = ({
  name,
  instance,
}) => {
  const { search, currentPage, pageSize } = usePageParams();

  const {
    staffInstanceSnaps,
    staffInstanceSnapsCount,
    staffInstanceSnapsError,
    isGettingStaffInstanceSnaps,
  } = useGetStaffInstanceSnaps(name, instance.id, {
    search,
    limit: pageSize,
    offset: (currentPage - 1) * pageSize,
  });

  if (staffInstanceSnapsError) {
    throw staffInstanceSnapsError;
  }

  if (!isGettingStaffInstanceSnaps && !(staffInstanceSnapsCount || search)) {
    return <EmptyState title="No snaps have been found yet." />;
  }

  return (
    <>
      <HeaderWithSearch />
      {isGettingStaffInstanceSnaps ? (
        <LoadingState />
      ) : (
        <>
          <SupportInstanceSnapsList
            snaps={staffInstanceSnaps}
            emptyMsg={`No snaps found with the search "${search}".`}
          />
          <TablePagination
            totalItems={staffInstanceSnapsCount}
            currentItemCount={staffInstanceSnaps.length}
          />
        </>
      )}
    </>
  );
};

export default SupportInstanceSnaps;
