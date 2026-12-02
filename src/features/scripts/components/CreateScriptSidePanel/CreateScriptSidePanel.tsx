import SidePanel from "@/components/layout/SidePanel";
import usePageParams from "@/hooks/usePageParams";
import type { FC } from "react";
import CreateScriptForm from "../CreateScriptForm";

const CreateScriptSidePanel: FC = () => {
  const { closeSidePanel, popSidePathUntilClear } = usePageParams();

  return (
    <>
      <SidePanel.Header>Add script</SidePanel.Header>
      <SidePanel.Content>
        <CreateScriptForm
          onSuccess={closeSidePanel}
          onCancel={popSidePathUntilClear}
        />
      </SidePanel.Content>
    </>
  );
};

export default CreateScriptSidePanel;
