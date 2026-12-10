import SidePanel from "@/components/layout/SidePanel";
import type { FC } from "react";
import { useGetPageScript } from "../../api";
import EditScriptForm from "../EditScriptForm";

const EditScriptSidePanel: FC = () => {
  const { script, isGettingScript } = useGetPageScript();

  if (isGettingScript) {
    return <SidePanel.LoadingState />;
  }

  return (
    <>
      <SidePanel.Header>{`Edit "${script.title}" script`}</SidePanel.Header>
      <SidePanel.Content>
        <EditScriptForm script={script} />
      </SidePanel.Content>
    </>
  );
};

export default EditScriptSidePanel;
