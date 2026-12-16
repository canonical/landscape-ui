import useFetch from "@/hooks/useFetch";
import type { ApiError } from "@/types/api/ApiError";
import type { Group, GroupsResponse } from "@/types/User";
import { useQuery } from "@tanstack/react-query";
import type { AxiosError, AxiosResponse } from "axios";
import { getStaffAccountPath } from "./helpers";

const EMPTY_GROUPS: Group[] = [];

/** Gets the groups of an instance of the account named `name`. */
export const useGetStaffInstanceGroups = (name: string, instanceId: number) => {
  const authFetch = useFetch();

  const { data: response, isPending } = useQuery<
    AxiosResponse<GroupsResponse>,
    AxiosError<ApiError>
  >({
    queryKey: ["staffInstanceGroups", name, instanceId],
    queryFn: async () =>
      authFetch.get(
        getStaffAccountPath(name, `computers/${instanceId}/groups`),
      ),
    enabled: !!name && Number.isInteger(instanceId),
  });

  return {
    staffInstanceGroups: response?.data.groups ?? EMPTY_GROUPS,
    isGettingStaffInstanceGroups: isPending,
  };
};
