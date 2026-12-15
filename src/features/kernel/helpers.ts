import type { LivepatchInformation } from "./types";

export const getKernelCount = (livepatch?: LivepatchInformation) => {
  const [kernelInfo] = livepatch?.livepatch_info?.json?.output?.Status ?? [];

  return kernelInfo?.Livepatch?.Fixes?.length;
};
