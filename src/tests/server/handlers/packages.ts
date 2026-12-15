import { delay, http, HttpResponse } from "msw";
import { API_URL, API_URL_OLD } from "@/constants";
import type {
  ComputerPackageSearchGroupedResponse,
  GetPackagesParams,
  Package,
} from "@/features/packages";
import type { Activity } from "@/features/activities";
import { getEndpointStatus } from "@/tests/controllers/controller";
import {
  downgradePackageVersions,
  getComputerPackageSearchResults,
  packages,
} from "@/tests/mocks/packages";
import { activities } from "@/tests/mocks/activity";
import {
  generateFilteredResponse,
  generatePaginatedResponse,
  isAction,
  shouldApplyEndpointStatus,
} from "./_helpers";
import {
  createEndpointStatusError,
  createEndpointStatusNetworkError,
} from "./_constants";

const parseBooleanParam = (value: string | null): boolean | undefined => {
  if (value === "true") {
    return true;
  }

  if (value === "false") {
    return false;
  }

  return undefined;
};

export default [
  http.get<never, GetPackagesParams>(
    `${API_URL}packages`,
    async ({ request }) => {
      if (shouldApplyEndpointStatus("packages")) {
        const { status } = getEndpointStatus();
        if (status === "error") {
          throw createEndpointStatusNetworkError();
        }
      }

      const url = new URL(request.url);
      const limit = Number(url.searchParams.get("limit"));
      const offset = Number(url.searchParams.get("offset")) || 0;
      const endpointStatus = getEndpointStatus();

      if (
        endpointStatus.status === "empty" &&
        endpointStatus.path === "packages"
      ) {
        return HttpResponse.json(
          generatePaginatedResponse<Package>({ data: [], limit, offset }),
        );
      }

      return HttpResponse.json(
        generatePaginatedResponse<Package>({
          data: packages,
          limit,
          offset,
        }),
      );
    },
  ),

  http.get(
    `${API_URL}computers/:id/packages/search`,
    async ({ params, request }) => {
      if (shouldApplyEndpointStatus("computers-packages")) {
        const { status } = getEndpointStatus();
        if (status === "error") {
          throw createEndpointStatusNetworkError();
        }

        if (status === "loading") {
          await delay("infinite");
        }
      }

      const url = new URL(request.url);
      const limit = Number(url.searchParams.get("limit"));
      const offset = Number(url.searchParams.get("offset")) || 0;
      const search = url.searchParams.get("search") || "";
      const available = parseBooleanParam(url.searchParams.get("available"));
      const installed = parseBooleanParam(url.searchParams.get("installed"));
      const upgrade = parseBooleanParam(url.searchParams.get("upgrade"));
      const security = parseBooleanParam(url.searchParams.get("security"));
      const held = parseBooleanParam(url.searchParams.get("held"));
      const securityUpgradesAvailable = parseBooleanParam(
        url.searchParams.get("security_upgrades_available"),
      );
      const instanceId = Number(params.id);

      if (securityUpgradesAvailable === false) {
        return HttpResponse.json(
          {
            error: "BadRequest",
            message: "security_upgrades_available only supports true",
          },
          { status: 400 },
        );
      }

      const hasFilters = [
        upgrade,
        security,
        held,
        available,
        securityUpgradesAvailable,
      ].some((value) => value === true);

      let groupedResults = getComputerPackageSearchResults(instanceId);

      if (!hasFilters && installed !== true) {
        groupedResults = [];
      }

      if (upgrade === true) {
        groupedResults = groupedResults.filter(({ installation_candidates }) =>
          installation_candidates.some((candidate) => candidate.upgrade),
        );
      }

      if (available === true) {
        groupedResults = groupedResults.filter(
          ({ installation_candidates }) => installation_candidates.length > 0,
        );
      }

      if (security === true) {
        groupedResults = groupedResults.filter(
          ({ security: isSecurity }) => isSecurity,
        );
      }

      if (held === true) {
        groupedResults = groupedResults.filter(({ held: isHeld }) => isHeld);
      }

      if (securityUpgradesAvailable === true) {
        groupedResults = groupedResults.filter(
          ({ installed_version, installation_candidates }) =>
            installed_version !== null &&
            installation_candidates.some(
              (candidate) => candidate.upgrade && candidate.security,
            ),
        );
      }

      if (search) {
        groupedResults = generateFilteredResponse(groupedResults, search, [
          "name",
        ]);
      }

      const totalCount = groupedResults.length;
      const paginated = limit
        ? groupedResults.slice(offset, offset + limit)
        : groupedResults;

      return HttpResponse.json<ComputerPackageSearchGroupedResponse>({
        count: totalCount,
        results: paginated,
      });
    },
  ),

  http.get(
    `${API_URL}computers/:id/packages/installed/:packageName/downgrades`,
    () => {
      return HttpResponse.json({
        results: downgradePackageVersions,
      });
    },
  ),

  http.post<never, never, Activity>(
    `${API_URL}computers/:id/packages/installed`,
    async () => {
      return HttpResponse.json<Activity>(activities[0]);
    },
  ),

  http.post<never, never, Activity>(`${API_URL}packages`, async () => {
    return HttpResponse.json<Activity>(activities[0]);
  }),

  http.get<never, never, Activity>(API_URL_OLD, async ({ request }) => {
    if (!isAction(request, "UpgradePackages")) {
      return;
    }

    if (shouldApplyEndpointStatus("UpgradePackages")) {
      const { status } = getEndpointStatus();
      if (status === "error") {
        throw createEndpointStatusError();
      }
    }

    return HttpResponse.json<Activity>(activities[0]);
  }),
];
