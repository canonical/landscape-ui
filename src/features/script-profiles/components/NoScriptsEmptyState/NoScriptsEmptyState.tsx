import EmptyState from "@/components/layout/EmptyState";
import LoadingState from "@/components/layout/LoadingState";
import useSidePanel from "@/hooks/useSidePanel";
import { Button, Icon } from "@canonical/react-components";
import type { FC } from "react";
import { lazy, Suspense } from "react";

const CreateScriptForm = lazy(
  async () => import("@/features/scripts/components/CreateScriptForm"),
);

const NoScriptsEmptyState: FC = () => {
  const { setSidePanelContent, closeSidePanel } = useSidePanel();

  const addScript = () => {
    setSidePanelContent(
      "Add script",
      <Suspense fallback={<LoadingState />}>
        <CreateScriptForm
          onSuccess={closeSidePanel}
          onCancel={closeSidePanel}
        />
      </Suspense>,
    );
  };

  return (
    <EmptyState
      title="You need at least one active script to add a profile."
      body="In order to create a script profile, you need an active script in your Landscape organization."
      cta={[
        <Button
          type="button"
          appearance="positive"
          onClick={addScript}
          className="u-no-margin--bottom"
          hasIcon
          key="add-script-button"
        >
          <Icon name="plus" light />
          <span>Add script</span>
        </Button>,
      ]}
    />
  );
};

export default NoScriptsEmptyState;
