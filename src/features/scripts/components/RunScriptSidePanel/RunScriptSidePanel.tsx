import SidePanel from "@/components/layout/SidePanel";
import type { FC } from "react";
import { useGetPageScript } from "../../api";
import RunScriptForm from "../RunScriptForm";

const RunScriptSidePanel: FC = () => {
  const { script, isGettingScript } = useGetPageScript();

  if (isGettingScript) {
    return <SidePanel.LoadingState />;
  }

  return (
    <>
      <SidePanel.Header>{`Run "${script.title}" script`}</SidePanel.Header>
      <SidePanel.Content>
        <RunScriptForm script={script} />
      </SidePanel.Content>
    </>
  );
};

export default RunScriptSidePanel;
