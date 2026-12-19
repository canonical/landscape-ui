import type { FC } from "react";
import { Button } from "@canonical/react-ds-global";
import EmptyState from "@/components/layout/EmptyState";
import usePageParams from "@/hooks/usePageParams";
import { REMOTE_SCRIPT_EXECUTION_DOCUMENTATION_URL } from "./constants";

const ScriptsEmptyState: FC = () => {
  const { createPageParamsSetter } = usePageParams();

  return (
    <EmptyState
      title="No scripts found"
      icon="connected"
      body="You haven’t added any scripts yet."
      link={{
        href: REMOTE_SCRIPT_EXECUTION_DOCUMENTATION_URL,
        text: "How to use remote script execution in Landscape",
      }}
      cta={[
        <Button
          type="button"
          importance="primary"
          anticipation="constructive"
          key="table-add-new-mirror"
          onClick={createPageParamsSetter({ sidePath: ["add"], name: "" })}
        >
          Add script
        </Button>,
      ]}
    />
  );
};

export default ScriptsEmptyState;
