import type { Process } from "@/features/processes";
import useFetch from "@/hooks/useFetch";
import type { ApiError } from "@/types/api/ApiError";
import type { ApiPaginatedResponse } from "@/types/api/ApiPaginatedResponse";
import { useQuery } from "@tanstack/react-query";
import type { AxiosError, AxiosResponse } from "axios";
import { getStaffAccountPath } from "./helpers";

export interface GetStaffInstanceProcessesParams {
  search?: string;
  limit?: number;
  offset?: number;
}

const EMPTY_PROCESSES: Process[] = [];

/** Gets a page of the processes of an instance of the account named `name`. */
export const useGetStaffInstanceProcesses = (
  name: string,
  instanceId: number,
  params: GetStaffInstanceProcessesParams = {},
) => {
  const authFetch = useFetch();

  const searchParams = { ...params, search: params.search || undefined };

  const {
    data: response,
    isPending,
    error,
  } = useQuery<
    AxiosResponse<ApiPaginatedResponse<Process>>,
    AxiosError<ApiError>
  >({
    queryKey: ["staffInstanceProcesses", name, instanceId, searchParams],
    queryFn: async () =>
      authFetch.get(
        getStaffAccountPath(name, `computers/${instanceId}/processes`),
        { params: searchParams },
      ),
    enabled: !!name && Number.isInteger(instanceId),
  });

  return {
    staffInstanceProcesses: response?.data.results ?? EMPTY_PROCESSES,
    staffInstanceProcessesCount: response?.data.count,
    staffInstanceProcessesError: error,
    isGettingStaffInstanceProcesses: isPending,
  };
};
