import SidePanel from "@/components/layout/SidePanel";
import usePageParams from "@/hooks/usePageParams";
import type { FC } from "react";
import { useGetAutoinstallFile } from "../../api";
import AutoinstallFileEditForm from "../AutoinstallFileEditForm";
import AutoinstallFileSidePanelTitle from "../AutoinstallFileSidePanelTitle";

const AutoinstallFileEditSidePanel: FC = () => {
  const { name } = usePageParams();
  const { autoinstallFile, isAutoinstallFileLoading, autoinstallFileError } =
    useGetAutoinstallFile({ id: Number(name), with_metadata: true });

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
        <AutoinstallFileSidePanelTitle file={autoinstallFile} title="Edit" />
      </SidePanel.Header>
      <SidePanel.Content>
        <AutoinstallFileEditForm autoinstallFile={autoinstallFile} />
      </SidePanel.Content>
    </>
  );
};

export default AutoinstallFileEditSidePanel;
