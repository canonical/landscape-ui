import useFetchOld from "@/hooks/useFetchOld";
import type { ApiError } from "@/types/api/ApiError";
import type { PendingInstance } from "@/types/Instance";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { AxiosError, AxiosResponse } from "axios";

export interface AcceptPendingInstancesParams {
  computer_ids: number[];
  access_group?: string;
  /** Maps pending instance IDs to the existing instance IDs they replace. */
  existing_ids?: Record<number, number>;
}

export const useAcceptPendingInstances = () => {
  const authFetchOld = useFetchOld();
  const queryClient = useQueryClient();

  const { isPending, mutateAsync } = useMutation<
    AxiosResponse<PendingInstance[]>,
    AxiosError<ApiError>,
    AcceptPendingInstancesParams
  >({
    mutationFn: async ({ existing_ids = {}, ...params }) =>
      authFetchOld.get("AcceptPendingComputers", {
        params: {
          ...params,
          ...Object.fromEntries(
            Object.entries(existing_ids).map(([pendingId, existingId]) => [
              `existing_ids.${pendingId}`,
              existingId,
            ]),
          ),
        },
      }),
    onSuccess: async () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["pendingInstances"] }),
        queryClient.invalidateQueries({ queryKey: ["instances"] }),
      ]),
  });

  return {
    acceptPendingInstances: mutateAsync,
    isAcceptingPendingInstances: isPending,
  };
};
