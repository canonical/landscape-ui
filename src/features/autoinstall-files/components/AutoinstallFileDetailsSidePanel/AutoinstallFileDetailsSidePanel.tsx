import SidePanel from "@/components/layout/SidePanel";
import usePageParams from "@/hooks/usePageParams";
import type { FC } from "react";
import { useGetAutoinstallFile } from "../../api";
import type { AutoinstallFileTabId } from "../../types";
import AutoinstallFileDetails from "../AutoinstallFileDetails";
import AutoinstallFileSidePanelTitle from "../AutoinstallFileSidePanelTitle";

interface AutoinstallFileDetailsSidePanelProps {
  readonly initialTabId?: AutoinstallFileTabId;
}

const AutoinstallFileDetailsSidePanel: FC<
  AutoinstallFileDetailsSidePanelProps
> = ({ initialTabId }) => {
  const { name } = usePageParams();
  const { autoinstallFile, isAutoinstallFileLoading, autoinstallFileError } =
    useGetAutoinstallFile({ id: Number(name) });

  if (isAutoinstallFileLoading) {
    return <SidePanel.LoadingState />;
  }

  if (!autoinstallFile) {
    throw new Error(
      autoinstallFileError?.message ?? "Autoinstall file not found",
    );
  }

  return (
    <>
      <SidePanel.Header>
        <AutoinstallFileSidePanelTitle file={autoinstallFile} />
      </SidePanel.Header>
      <SidePanel.Content>
        <AutoinstallFileDetails
          autoinstallFile={autoinstallFile}
          initialTabId={initialTabId}
        />
      </SidePanel.Content>
    </>
  );
};

export default AutoinstallFileDetailsSidePanel;
