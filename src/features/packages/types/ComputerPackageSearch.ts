export interface PackageInstallationCandidate {
  id: number;
  version: string;
  upgrade: boolean;
  security: boolean;
}

export interface ComputerPackageSearchGroupedResult {
  name: string;
  summary: string | null;
  installed_version: string | null;
  installed_id: number | null;
  held: boolean;
  security: boolean;
  installation_candidates: PackageInstallationCandidate[];
}

export interface ComputerPackageSearchGroupedResponse {
  count: number;
  results: ComputerPackageSearchGroupedResult[];
}
