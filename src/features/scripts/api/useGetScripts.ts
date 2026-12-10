import type { Script } from "@/features/scripts";
import useFetch from "@/hooks/useFetch";
import usePageParams from "@/hooks/usePageParams";
import type { ApiError } from "@/types/api/ApiError";
import type { ApiPaginatedResponse } from "@/types/api/ApiPaginatedResponse";
import type { PaginatedGetHookParams } from "@/types/api/PaginatedGetHookParams";
import type { UseQueryOptions } from "@tanstack/react-query";
import { useQuery } from "@tanstack/react-query";
import type { AxiosError, AxiosResponse } from "axios";

const DEFAULT_CONFIG: PaginatedGetHookParams = {
  listenToUrlParams: true,
};

interface GetScriptsParams {
  limit?: number;
  offset?: number;
  parent_access_group?: string;
  search?: string;
  script_type: string;
}

const getStatus = (status: string) => {
  if (status === "all") {
    return "v2";
  }

  if (status) {
    return status;
  }

  return "active";
};

export const useGetScripts = (
  config?: PaginatedGetHookParams,
  params?: GetScriptsParams,
  options: Omit<
    UseQueryOptions<
      AxiosResponse<ApiPaginatedResponse<Script>>,
      AxiosError<ApiError>
    >,
    "queryKey" | "queryFn"
  > = {},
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
          script_type: getStatus(status),
        }
      : {
          ...params,
          search: params?.search || undefined,
        }),
  };

  const { data, isPending, isFetching, isSuccess, refetch } = useQuery<
    AxiosResponse<ApiPaginatedResponse<Script>>,
    AxiosError<ApiError>
  >({
    queryKey: ["scripts", paramsWithPagination, config],
    queryFn: async () =>
      authFetch.get("scripts", { params: paramsWithPagination }),
    ...options,
  });

  return {
    scripts: data?.data.results ?? [],
    scriptsCount: data?.data.count ?? 0,
    isGettingScripts: isPending,
    isFetchingScripts: isFetching,
    hasGotScripts: isSuccess,
    refetchScripts: refetch,
  };
};
