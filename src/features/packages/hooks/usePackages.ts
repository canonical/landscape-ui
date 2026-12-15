import type { Activity } from "@/features/activities";
import useFetch from "@/hooks/useFetch";
import useFetchOld from "@/hooks/useFetchOld";
import type { ApiError } from "@/types/api/ApiError";
import type { ApiPaginatedResponse } from "@/types/api/ApiPaginatedResponse";
import type { QueryFnType } from "@/types/api/QueryFnType";
import type { UseQueryOptions } from "@tanstack/react-query";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { AxiosError, AxiosResponse } from "axios";
import type {
  ComputerPackageSearchGroupedResponse,
  DowngradePackageVersion,
  InstancePackage,
  Package,
} from "../types";
import { mapGroupedResultToInstancePackage } from "../helpers";

export interface GetPackagesParams {
  query: string;
  available?: boolean;
  held?: boolean;
  installed?: boolean;
  limit?: number;
  names?: string[];
  offset?: number;
  search?: string;
  security?: boolean;
  upgrade?: boolean;
}

export interface GetInstancePackagesParams {
  instance_id: number;
  available?: boolean;
  held?: boolean;
  installed?: boolean;
  limit?: number;
  names?: string[];
  offset?: number;
  search?: string;
  security?: boolean;
  // The backend rejects `false` with a 400 error.
  security_upgrades_available?: true;
  upgrade?: boolean;
}

export interface UpgradePackagesParams {
  query: string;
  deliver_after?: string;
  deliver_delay_window?: number;
  packages?: string[];
  security_only?: boolean;
}

interface GetDowngradePackageVersionsParams {
  instanceId: number;
  packageName: string;
}

interface DowngradePackageVersionParams {
  instanceId: number;
  package_name: string;
  package_version: string;
}

interface PackagesActionParams {
  action: "install" | "remove" | "hold" | "unhold";
  computer_ids: number[];
  package_ids: number[];
  deliver_after?: string;
  deliver_delay_window?: number;
}

export interface InstancePackagesToExclude {
  exclude_packages: number[];
  id: number;
}

interface UpgradeInstancePackagesParams {
  computers: InstancePackagesToExclude[];
}

export default function usePackages() {
  const queryClient = useQueryClient();
  const authFetchOld = useFetchOld();
  const authFetch = useFetch();

  const getPackagesQuery: QueryFnType<
    AxiosResponse<ApiPaginatedResponse<Package>>,
    GetPackagesParams
  > = (queryParams, config = {}) => {
    const params = {
      ...queryParams,
      query: queryParams?.query || undefined,
      search: queryParams?.search || undefined,
      names: queryParams?.names?.length ? queryParams.names : undefined,
    };
    return useQuery<
      AxiosResponse<ApiPaginatedResponse<Package>>,
      AxiosError<ApiError>
    >({
      queryKey: ["packages", params],
      queryFn: async () =>
        authFetch.get("packages", {
          params,
        }),
      ...config,
    });
  };

  const getInstancePackagesQuery = (
    { instance_id, ...queryParams }: GetInstancePackagesParams,
    config: Omit<
      UseQueryOptions<
        AxiosResponse<ApiPaginatedResponse<InstancePackage>>,
        AxiosError<ApiError>
      >,
      "queryKey" | "queryFn"
    > = {},
  ) => {
    const params = {
      ...queryParams,
      search: queryParams.search || undefined,
      group_by_name: true,
    };
    return useQuery<
      AxiosResponse<ApiPaginatedResponse<InstancePackage>>,
      AxiosError<ApiError>
    >({
      queryKey: ["packages", { instance_id, ...params }],
      queryFn: async () => {
        const response =
          await authFetch.get<ComputerPackageSearchGroupedResponse>(
            `computers/${instance_id}/packages/search`,
            { params },
          );

        return {
          ...response,
          data: {
            results: response.data.results.map(
              mapGroupedResultToInstancePackage,
            ),
            count: response.data.count,
            next: null,
            previous: null,
          },
        };
      },
      ...config,
    });
  };

  const upgradePackagesQuery = useMutation<
    AxiosResponse<Activity>,
    AxiosError<ApiError>,
    UpgradePackagesParams
  >({
    mutationFn: async (params) =>
      authFetchOld.get("UpgradePackages", { params }),
    onSuccess: async () =>
      queryClient.invalidateQueries({ queryKey: ["packages"] }),
  });

  const upgradeInstancesPackagesQuery = useMutation<
    AxiosResponse<Activity>,
    AxiosError<ApiError>,
    UpgradeInstancePackagesParams
  >({
    mutationFn: async (params) =>
      authFetch.post("/computers/upgrade-packages", params),
    onSuccess: async () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["packages"] }),
        queryClient.invalidateQueries({ queryKey: ["instances"] }),
      ]),
  });

  const getDowngradePackageVersionsQuery = (
    { instanceId, packageName }: GetDowngradePackageVersionsParams,
    config: Omit<
      UseQueryOptions<
        AxiosResponse<{ results: DowngradePackageVersion[] }>,
        AxiosError<ApiError>
      >,
      "queryKey" | "queryFn"
    > = {},
  ) =>
    useQuery<
      AxiosResponse<{ results: DowngradePackageVersion[] }>,
      AxiosError<ApiError>
    >({
      queryKey: ["packageDowngradeVersion", { instanceId, packageName }],
      queryFn: async () =>
        authFetch.get(
          `computers/${instanceId}/packages/installed/${packageName}/downgrades`,
        ),
      ...config,
    });

  const downgradePackageVersionQuery = useMutation<
    AxiosResponse<Activity>,
    AxiosError<ApiError>,
    DowngradePackageVersionParams
  >({
    mutationFn: async ({ instanceId, ...params }) =>
      authFetch.post(`computers/${instanceId}/packages/installed`, params),
    onSuccess: async () =>
      queryClient.invalidateQueries({ queryKey: ["packages"] }),
  });

  const packagesActionQuery = useMutation<
    AxiosResponse<Activity>,
    AxiosError<ApiError>,
    PackagesActionParams
  >({
    mutationFn: async (params) => authFetch.post("packages", params),
    onSuccess: async () =>
      queryClient.invalidateQueries({ queryKey: ["packages"] }),
  });

  return {
    getPackagesQuery,
    getInstancePackagesQuery,
    upgradePackagesQuery,
    getDowngradePackageVersionsQuery,
    downgradePackageVersionQuery,
    packagesActionQuery,
    upgradeInstancesPackagesQuery,
  };
}
