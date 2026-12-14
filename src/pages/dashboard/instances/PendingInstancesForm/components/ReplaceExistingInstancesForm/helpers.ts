import type { AcceptPendingInstancesParams } from "@/features/instances";
import type { ApiError } from "@/types/api/ApiError";
import { createTablePropGetters } from "@/utils/table";
import { isAxiosError } from "axios";
import type { Replacement, ReplacementRow } from "./types";

/**
 * Builds one AcceptPendingComputers request per access group of the existing
 * instances. The backend moves a replaced instance into the request's single
 * `access_group`, so sending each existing instance's own group keeps it there.
 */
export const getAcceptRequests = (
  replacements: Replacement[],
): { params: AcceptPendingInstancesParams; replacements: Replacement[] }[] => {
  const groups = new Map<string, Replacement[]>();

  for (const replacement of replacements) {
    const accessGroup = replacement.existing.access_group;
    groups.set(accessGroup, [...(groups.get(accessGroup) ?? []), replacement]);
  }

  return [...groups].map(([accessGroup, groupReplacements]) => ({
    params: {
      access_group: accessGroup,
      computer_ids: groupReplacements.map(({ pending }) => pending.id),
      existing_ids: Object.fromEntries(
        groupReplacements.map(({ pending, existing }) => [
          pending.id,
          existing.id,
        ]),
      ),
    },
    replacements: groupReplacements,
  }));
};

// Kept local: the near-identical helper in super-admin isn't a public export.
export const getErrorMessage = (error: unknown): string => {
  if (isAxiosError<ApiError>(error) && error.response?.data.message) {
    return error.response.data.message;
  }

  return error instanceof Error && error.message
    ? error.message
    : "Unknown error";
};

export const { getCellProps, getRowProps } =
  createTablePropGetters<ReplacementRow>({
    itemTypeName: "pending instance",
    headerColumnId: "pending",
  });
