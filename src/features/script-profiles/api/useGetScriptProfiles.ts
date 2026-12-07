import useFetch from "@/hooks/useFetch";
import usePageParams from "@/hooks/usePageParams";
import type { ApiError } from "@/types/api/ApiError";
import type { ApiPaginatedResponse } from "@/types/api/ApiPaginatedResponse";
import type { PaginatedGetHookParams } from "@/types/api/PaginatedGetHookParams";
import { useQuery } from "@tanstack/react-query";
import type { AxiosError, AxiosResponse } from "axios";
import type { ScriptProfile } from "../types";

interface GetScriptProfilesParams {
  archived?: string;
  limit?: number;
  names?: string[];
  offset?: number;
  search?: string;
}

const DEFAULT_CONFIG: PaginatedGetHookParams = {
  listenToUrlParams: true,
};

export const useGetScriptProfiles = (
  config?: PaginatedGetHookParams,
  params?: GetScriptProfilesParams,
  options: { enabled?: boolean } = {},
) => {
  const authFetch = useFetch();
  const { currentPage, pageSize, status, search } = usePageParams();

  config = {
    ...DEFAULT_CONFIG,
    ...config,
  };

  const paramsWithPagination = {
    ...(config.listenToUrlParams
      ? {
          limit: pageSize,
          offset: (currentPage - 1) * pageSize,
          search: search || undefined,
          archived: status || "active",
        }
      : params),
  };

  const {
    data: response,
    isPending,
    isSuccess,
    isFetching,
    refetch,
  } = useQuery<
    AxiosResponse<ApiPaginatedResponse<ScriptProfile>>,
    AxiosError<ApiError>
  >({
    queryKey: ["scriptProfiles", paramsWithPagination],
    queryFn: async () =>
      authFetch.get("script-profiles", { params: paramsWithPagination }),
    ...options,
  });

  return {
    scriptProfiles: response?.data.results ?? [],
    scriptProfilesCount: response?.data.count,
    isGettingScriptProfiles: isPending,
    hasGotScriptProfiles: isSuccess,
    isFetchingScriptProfiles: isFetching,
    refetchScriptProfiles: refetch,
  };
};
