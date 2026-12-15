import { describe, expect, it } from "vitest";
import { FILTERS } from "./constants";
import {
  getFeatures,
  getInstanceListParams,
  getOptionQuery,
  getQuery,
  toRecoveryKeyActivityStatus,
} from "./helpers";
import {
  debianInstance,
  ubuntuInstance,
  windowsInstance,
} from "@/tests/mocks/instance";

const windowsOption = FILTERS.os.options.find(
  (option) => option.value === "windows",
);
const offlineStatusOption = FILTERS.status.options.find(
  (option) => option.value === "computer-offline",
);
const contractOption = FILTERS.contractExpiryDays.options.find(
  (option) => option.value === "30",
);
assert(windowsOption);
assert(offlineStatusOption);
assert(contractOption);

describe("InstancesPage helpers", () => {
  it("returns option query for select filters", () => {
    expect(getOptionQuery(FILTERS.os, windowsOption.value)).toBe(
      windowsOption.query,
    );
  });

  it("returns empty string when select option does not exist", () => {
    expect(getOptionQuery(FILTERS.os, "missing-option")).toBe("");
  });

  it("returns empty query for non-select filters", () => {
    expect(getOptionQuery(FILTERS.wsl, "parent")).toBe("");
  });

  it("builds combined search query from all active filters", () => {
    const query = getQuery({
      os: windowsOption.value,
      status: offlineStatusOption.value,
      contractExpiryDays: contractOption.value,
      query: "name:web,annotation:prod",
      tags: ["db", "prod"],
      upgrades: ["security-upgrades", "package-upgrades"],
      accessGroups: ["global", "ops"],
      availabilityZones: ["eu-west-1a", "eu-west-1b"],
    });

    expect(query).toBe(
      [
        windowsOption.query,
        getOptionQuery(FILTERS.status, offlineStatusOption.value),
        getOptionQuery(FILTERS.contractExpiryDays, contractOption.value),
        "name:web",
        "annotation:prod",
        "tag:db OR tag:prod",
        "alert:security-upgrades OR alert:package-upgrades",
        "access-group:global OR access-group:ops",
        "availability-zone:eu-west-1a OR availability-zone:eu-west-1b",
      ].join(" "),
    );
  });

  it("builds an OR query for selected upgrade types", () => {
    const query = getQuery({
      os: "",
      status: "",
      contractExpiryDays: "",
      query: "",
      tags: [],
      upgrades: ["security-upgrades"],
      accessGroups: [],
      availabilityZones: [],
    });

    expect(query).toBe("alert:security-upgrades");
  });

  it("uses null availability zone query when none is selected", () => {
    const query = getQuery({
      os: "",
      status: "",
      contractExpiryDays: "",
      query: "",
      tags: [],
      upgrades: [],
      accessGroups: [],
      availabilityZones: ["none"],
    });

    expect(query).toBe("availability-zone:null");
  });

  it("omits availability zone when none are selected", () => {
    const query = getQuery({
      os: windowsOption.value,
      status: "",
      contractExpiryDays: "",
      query: "",
      tags: [],
      upgrades: [],
      accessGroups: [],
      availabilityZones: [],
    });

    expect(query).toBe(windowsOption.query);
  });

  it("returns undefined when no filters are active", () => {
    const query = getQuery({
      os: "",
      status: "",
      contractExpiryDays: "",
      query: "",
      tags: [],
      upgrades: [],
      accessGroups: [],
      availabilityZones: [],
    });

    expect(query).toBeUndefined();
  });

  it("builds list params that preserve archived and WSL filters", () => {
    expect(
      getInstanceListParams({
        filters: {
          os: "",
          status: "archived",
          contractExpiryDays: "",
          query: "name:web",
          tags: [],
          upgrades: [],
          accessGroups: [],
          availabilityZones: [],
        },
        wsl: ["child", "parent"],
      }),
    ).toEqual({
      archived_only: true,
      query: "name:web",
      wsl_children: true,
      wsl_parents: true,
    });
  });
});

describe("getFeatures", () => {
  it("allows a Pro token only on Ubuntu-family instances", () => {
    expect(getFeatures(ubuntuInstance).proToken).toBe(true);
    expect(getFeatures(windowsInstance).proToken).toBe(false);
    expect(getFeatures(debianInstance).proToken).toBe(false);
  });

  it("does not allow a Pro token on an instance that has not reported a distribution", () => {
    expect(
      getFeatures({ ...ubuntuInstance, distribution_info: null }).proToken,
    ).toBe(false);
  });
});

describe("toRecoveryKeyActivityStatus", () => {
  it.each([
    [undefined, null],
    ["succeeded", null],
    ["failed", "failed"],
    ["canceled", "canceled"],
    ["scheduled", "in_progress"],
    ["waiting", "in_progress"],
    ["undelivered", "in_progress"],
    ["delivered", "in_progress"],
    ["blocked", "in_progress"],
    ["unapproved", "in_progress"],
  ] as const)("maps %s to %s", (activityStatus, expected) => {
    expect(toRecoveryKeyActivityStatus(activityStatus)).toBe(expected);
  });
});
