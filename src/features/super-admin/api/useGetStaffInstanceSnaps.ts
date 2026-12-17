import type { InstalledSnap } from "@/features/snaps";
import useFetch from "@/hooks/useFetch";
import type { ApiError } from "@/types/api/ApiError";
import type { ApiPaginatedResponse } from "@/types/api/ApiPaginatedResponse";
import { useQuery } from "@tanstack/react-query";
import type { AxiosError, AxiosResponse } from "axios";
import { getStaffAccountPath } from "./helpers";

export interface GetStaffInstanceSnapsParams {
  search?: string;
  limit?: number;
  offset?: number;
}

const EMPTY_SNAPS: InstalledSnap[] = [];

/** Gets a page of the snaps installed on an instance of the account named `name`. */
export const useGetStaffInstanceSnaps = (
  name: string,
  instanceId: number,
  params: GetStaffInstanceSnapsParams = {},
) => {
  const authFetch = useFetch();

  const searchParams = { ...params, search: params.search || undefined };

  const {
    data: response,
    isPending,
    error,
  } = useQuery<
    AxiosResponse<ApiPaginatedResponse<InstalledSnap>>,
    AxiosError<ApiError>
  >({
    queryKey: ["staffInstanceSnaps", name, instanceId, searchParams],
    queryFn: async () =>
      authFetch.get(
        getStaffAccountPath(name, `computers/${instanceId}/snaps/installed`),
        { params: searchParams },
      ),
    enabled: !!name && Number.isInteger(instanceId),
  });

  return {
    staffInstanceSnaps: response?.data.results ?? EMPTY_SNAPS,
    staffInstanceSnapsCount: response?.data.count,
    staffInstanceSnapsError: error,
    isGettingStaffInstanceSnaps: isPending,
  };
};
