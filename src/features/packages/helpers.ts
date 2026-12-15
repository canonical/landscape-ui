import type {
  ComputerPackageSearchGroupedResult,
  InstancePackage,
  PackageInstallationCandidate,
} from "./types";

const SYNTHETIC_ID_PREFIX = -900000;

let syntheticIdCounter = 0;

const getSyntheticId = (): number => {
  syntheticIdCounter -= 1;

  return SYNTHETIC_ID_PREFIX + syntheticIdCounter;
};

const pickAvailableCandidate = (
  candidates: PackageInstallationCandidate[],
  isInstalled: boolean,
): PackageInstallationCandidate | undefined => {
  const upgradeCandidates = candidates.filter(({ upgrade }) => upgrade);
  const securityUpgradeCandidate = upgradeCandidates.find(
    ({ security }) => security,
  );

  if (securityUpgradeCandidate) {
    return securityUpgradeCandidate;
  }

  if (upgradeCandidates[0]) {
    return upgradeCandidates[0];
  }

  // Non-upgrade candidates are only meaningful as install targets.
  return isInstalled ? undefined : candidates[0];
};

export const mapGroupedResultToInstancePackage = (
  result: ComputerPackageSearchGroupedResult,
): InstancePackage => {
  const candidate = pickAvailableCandidate(
    result.installation_candidates,
    !!result.installed_version,
  );

  let status: InstancePackage["status"] = "installed";

  if (result.held) {
    status = "held";
  } else if (candidate?.upgrade && candidate.security) {
    status = "security";
  } else if (!result.installed_version && candidate) {
    status = "available";
  }

  return {
    id: result.installed_id ?? candidate?.id ?? getSyntheticId(),
    name: result.name,
    summary: result.summary ?? "",
    current_version: result.installed_version,
    available_version: candidate?.version ?? null,
    status,
  };
};
