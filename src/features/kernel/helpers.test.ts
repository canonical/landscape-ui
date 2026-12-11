import { describe, expect, it } from "vitest";
import { getKernelCount } from "./helpers";
import type { KernelStatus, LivepatchInformation } from "./types";

const getLivepatchData = (Status: KernelStatus[]): LivepatchInformation => ({
  livepatch_info: {
    json: {
      error: "",
      return_code: 0,
      output: { Status, tier: "" },
    },
  },
  ubuntu_pro_livepatch_service_info: null,
  ubuntu_pro_reboot_required_info: null,
});

describe("getKernelCount", () => {
  it("returns kernel count when livepatch fixes are available", () => {
    expect(
      getKernelCount(
        getLivepatchData([{ Livepatch: { Fixes: [{}, {}] } }] as never),
      ),
    ).toBe(2);
  });

  it("returns undefined kernel count for missing livepatch data", () => {
    expect(getKernelCount(undefined)).toBeUndefined();
    expect(
      getKernelCount({
        livepatch_info: null,
        ubuntu_pro_livepatch_service_info: null,
        ubuntu_pro_reboot_required_info: null,
      }),
    ).toBeUndefined();
    expect(getKernelCount(getLivepatchData([]))).toBeUndefined();
    expect(
      getKernelCount(getLivepatchData([{ Livepatch: {} }] as never)),
    ).toBeUndefined();
  });
});
