import LoadingState from "@/components/layout/LoadingState";
import { TablePagination } from "@/components/layout/TablePagination";
import {
  ActivitiesEmptyState,
  ACTIVITY_STATUS_OPTIONS,
} from "@/features/activities";
import useSetDynamicFilterValidation from "@/hooks/useDynamicFilterValidation";
import usePageParams from "@/hooks/usePageParams";
import { Notification } from "@canonical/react-components";
import type { FC } from "react";
import { useGetStaffActivities } from "../../api";
import type { SupportInstanceTabProps } from "../../types";
import { getActivitiesQuery } from "./helpers";
import SupportInstanceActivitiesHeader from "./SupportInstanceActivitiesHeader";
import SupportInstanceActivitiesList from "./SupportInstanceActivitiesList";

const STATUS_VALUES = ACTIVITY_STATUS_OPTIONS.map(({ value }) => value);

/** The Activities tab of an instance in a support session: read-only. */
const SupportInstanceActivities: FC<SupportInstanceTabProps> = ({
  name,
  instance,
}) => {
  const { query, status, type, fromDate, toDate, currentPage, pageSize } =
    usePageParams();

  useSetDynamicFilterValidation("status", STATUS_VALUES);

  const {
    staffActivities,
    staffActivitiesCount,
    staffActivitiesError,
    isGettingStaffActivities,
  } = useGetStaffActivities(name, {
    query: getActivitiesQuery(instance.id, {
      query,
      status,
      type,
      fromDate,
      toDate,
    }),
    limit: pageSize,
    offset: (currentPage - 1) * pageSize,
  });

  // Tells an instance without activities from a search that finds none.
  const {
    staffActivitiesCount: unfilteredActivitiesCount,
    staffActivitiesError: unfilteredActivitiesError,
    isGettingStaffActivities: isGettingUnfilteredActivities,
  } = useGetStaffActivities(name, {
    query: getActivitiesQuery(instance.id),
    limit: pageSize,
    offset: 0,
  });

  // A failed request keeps the search and filters, so the query that failed
  // can be changed.
  if (staffActivitiesError || unfilteredActivitiesError) {
    return (
      <>
        <SupportInstanceActivitiesHeader name={name} />
        <Notification
          severity="negative"
          title="Could not load the activities"
        />
      </>
    );
  }

  if (isGettingUnfilteredActivities) {
    return <LoadingState />;
  }

  if (!unfilteredActivitiesCount) {
    return <ActivitiesEmptyState />;
  }

  return (
    <>
      <SupportInstanceActivitiesHeader name={name} />
      {isGettingStaffActivities ? (
        <LoadingState />
      ) : (
        <SupportInstanceActivitiesList
          name={name}
          activities={staffActivities}
        />
      )}
      <TablePagination
        totalItems={staffActivitiesCount}
        currentItemCount={staffActivities.length}
      />
    </>
  );
};

export default SupportInstanceActivities;
