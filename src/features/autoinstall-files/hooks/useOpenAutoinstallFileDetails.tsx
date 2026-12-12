import usePageParams from "@/hooks/usePageParams";
import type { AutoinstallFile, AutoinstallFileTabId } from "../types";

const useOpenAutoinstallFileDetails = () => {
  const { setPageParams } = usePageParams();

  return (
    autoinstallFile: AutoinstallFile,
    tabId?: AutoinstallFileTabId,
  ): void => {
    setPageParams({
      sidePath: ["view"],
      name: String(autoinstallFile.id),
      ...(tabId && { tabSlots: { panel: tabId } }),
    });
  };
};

export default useOpenAutoinstallFileDetails;
