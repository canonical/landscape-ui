import EmptyState from "@/components/layout/EmptyState";
import LoadingState from "@/components/layout/LoadingState";
import useSidePanel from "@/hooks/useSidePanel";
import { Button } from "@canonical/react-ds-global";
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
          importance="primary"
          anticipation="constructive"
          icon="plus"
          onClick={addScript}
          key="add-script-button"
        >
          Add script
        </Button>,
      ]}
    />
  );
};

export default NoScriptsEmptyState;
