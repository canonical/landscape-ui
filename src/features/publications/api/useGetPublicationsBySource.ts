import useFetchDebArchive from "@/hooks/useFetchDebArchive";
import type { UseQueryOptions } from "@tanstack/react-query";
import { useQuery } from "@tanstack/react-query";
import type { AxiosError } from "axios";
import type {
  Publication,
  PublicationServiceListPublicationsError,
  ListPublicationsResponse,
} from "@canonical/landscape-openapi";

export const useGetPublicationsBySource = (
  source?: string,
  options?: Omit<
    UseQueryOptions<
      Publication[],
      AxiosError<PublicationServiceListPublicationsError>
    >,
    "queryKey" | "queryFn"
  >,
) => {
  const authFetchDebArchive = useFetchDebArchive();

  const { data, isLoading, isFetching, refetch } = useQuery<
    Publication[],
    AxiosError<PublicationServiceListPublicationsError>
  >({
    queryKey: ["publications", source],
    queryFn: async () => {
      let pageToken: string | undefined;
      const publications: Publication[] = [];

      do {
        const response =
          await authFetchDebArchive.get<ListPublicationsResponse>(
            "publications",
            {
              params: {
                filter: `source="${source}"`,
                pageSize: 1000,
                pageToken,
              },
            },
          );

        publications.push(...(response.data.publications ?? []));
        pageToken = response.data.nextPageToken;
      } while (pageToken);

      return publications;
    },
    ...options,
    enabled: !!source && options?.enabled !== false,
  });

  return {
    publications: data ?? [],
    isGettingPublications: isLoading,
    isFetchingPublications: isFetching,
    refetchPublications: refetch,
  };
};
