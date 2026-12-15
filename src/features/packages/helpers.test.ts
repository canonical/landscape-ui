import { describe, expect, it } from "vitest";
import { mapGroupedResultToInstancePackage } from "./helpers";
import type { ComputerPackageSearchGroupedResult } from "./types";

const groupedResult = (
  overrides: Partial<ComputerPackageSearchGroupedResult> = {},
): ComputerPackageSearchGroupedResult => ({
  name: "example",
  summary: "Example package",
  installed_version: "1.0",
  installed_id: 101,
  held: false,
  security: false,
  installation_candidates: [],
  ...overrides,
});

describe("mapGroupedResultToInstancePackage", () => {
  it("keeps the installed ID and prefers a security upgrade candidate", () => {
    const result = mapGroupedResultToInstancePackage(
      groupedResult({
        installation_candidates: [
          { id: 201, version: "1.1", upgrade: true, security: false },
          { id: 202, version: "1.2", upgrade: true, security: true },
        ],
      }),
    );

    expect(result).toEqual({
      id: 101,
      name: "example",
      summary: "Example package",
      current_version: "1.0",
      available_version: "1.2",
      status: "security",
    });
  });

  it("does not use the installed package security flag for its upgrade", () => {
    const result = mapGroupedResultToInstancePackage(
      groupedResult({
        security: true,
        installation_candidates: [
          { id: 201, version: "1.1", upgrade: true, security: false },
        ],
      }),
    );

    expect(result.status).toBe("installed");
    expect(result.available_version).toBe("1.1");
  });

  it("ignores a security candidate that is not an upgrade", () => {
    const result = mapGroupedResultToInstancePackage(
      groupedResult({
        installation_candidates: [
          { id: 201, version: "0.9", upgrade: false, security: true },
        ],
      }),
    );

    expect(result.status).toBe("installed");
    expect(result.available_version).toBeNull();
  });

  it("uses the candidate ID and version for an uninstalled package", () => {
    const input = groupedResult({
      installed_version: null,
      installed_id: null,
      installation_candidates: [
        { id: 201, version: "1.1", upgrade: false, security: false },
      ],
    });

    const result = mapGroupedResultToInstancePackage(input);

    expect(result.id).toBe(input.installation_candidates[0]?.id);
    expect(result.current_version).toBeNull();
    expect(result.available_version).toBe("1.1");
    expect(result.status).toBe("available");
  });
});
