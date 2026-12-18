import { MAX_USERS_LIMIT } from "@/features/users";
import useFetch from "@/hooks/useFetch";
import type { ApiError } from "@/types/api/ApiError";
import type { ApiPaginatedResponse } from "@/types/api/ApiPaginatedResponse";
import type { User } from "@/types/User";
import { useQuery } from "@tanstack/react-query";
import type { AxiosError, AxiosResponse } from "axios";
import { getStaffAccountPath } from "./helpers";

const EMPTY_USERS: User[] = [];

/** Gets the users of an instance of the account named `name`, up to `MAX_USERS_LIMIT`. */
export const useGetStaffInstanceUsers = (name: string, instanceId: number) => {
  const authFetch = useFetch();

  const {
    data: response,
    isPending,
    error,
  } = useQuery<AxiosResponse<ApiPaginatedResponse<User>>, AxiosError<ApiError>>(
    {
      queryKey: ["staffInstanceUsers", name, instanceId],
      queryFn: async () =>
        authFetch.get(getStaffAccountPath(name, "users"), {
          params: { computer_id: instanceId, limit: MAX_USERS_LIMIT },
        }),
      enabled: !!name && Number.isInteger(instanceId),
    },
  );

  return {
    staffInstanceUsers: response?.data.results ?? EMPTY_USERS,
    staffInstanceUsersCount: response?.data.count,
    staffInstanceUsersError: error,
    isGettingStaffInstanceUsers: isPending,
  };
};
