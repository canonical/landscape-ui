import useFetch from "@/hooks/useFetch";
import type { ApiError } from "@/types/api/ApiError";
import type { Group, GroupsResponse } from "@/types/User";
import { useQuery } from "@tanstack/react-query";
import type { AxiosError, AxiosResponse } from "axios";
import { getStaffAccountPath } from "./helpers";

const EMPTY_GROUPS: Group[] = [];

/** Gets the groups `username` is in on an instance of the account named `name`. */
export const useGetStaffInstanceUserGroups = (
  name: string,
  instanceId: number,
  username: string,
) => {
  const authFetch = useFetch();

  const { data: response, isPending } = useQuery<
    AxiosResponse<GroupsResponse>,
    AxiosError<ApiError>
  >({
    queryKey: ["staffInstanceUserGroups", name, instanceId, username],
    queryFn: async () =>
      authFetch.get(
        getStaffAccountPath(
          name,
          `computers/${instanceId}/users/${encodeURIComponent(username)}/groups`,
        ),
      ),
    enabled: !!name && Number.isInteger(instanceId) && !!username,
  });

  return {
    staffInstanceUserGroups: response?.data.groups ?? EMPTY_GROUPS,
    isGettingStaffInstanceUserGroups: isPending,
  };
};
