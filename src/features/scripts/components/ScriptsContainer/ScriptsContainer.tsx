import EmptyState from "@/components/layout/EmptyState";
import LoadingState from "@/components/layout/LoadingState";
import SidePanel from "@/components/layout/SidePanel";
import { TablePagination } from "@/components/layout/TablePagination";
import {
  ScriptList,
  ScriptsEmptyState,
  useGetScripts,
} from "@/features/scripts";
import useSetDynamicFilterValidation from "@/hooks/useDynamicFilterValidation";
import usePageParams from "@/hooks/usePageParams";
import { Button } from "@canonical/react-components";
import type { FC } from "react";
import { lazy } from "react";
import ScriptsHeader from "../ScriptsHeader";

const CreateScriptSidePanel = lazy(
  async () => import("../CreateScriptSidePanel"),
);
const EditScriptSidePanel = lazy(async () => import("../EditScriptSidePanel"));
const RunScriptSidePanel = lazy(async () => import("../RunScriptSidePanel"));
const ScriptDetails = lazy(async () => import("../ScriptDetails"));
const ScriptVersionHistoryDetails = lazy(
  async () => import("../ScriptVersionHistoryDetails"),
);

const ScriptsContainer: FC = () => {
  const {
    name,
    search,
    status,
    sidePath,
    lastSidePathSegment,
    setPageParams,
    popSidePathUntilClear,
  } = usePageParams();

  const {
    scripts,
    scriptsCount,
    isGettingScripts,
    isFetchingScripts,
    hasGotScripts,
    refetchScripts,
  } = useGetScripts();

  useSetDynamicFilterValidation("sidePath", [
    "add",
    "view",
    "edit",
    "run",
    "version",
  ]);

  const isFilteringScripts = !!status || !!search;
  const shouldCheckAllScripts =
    !isFilteringScripts && hasGotScripts && scriptsCount === 0;

  const {
    scriptsCount: allScriptsCount,
    isGettingScripts: isGettingAllScripts,
    isFetchingScripts: isFetchingAllScripts,
    hasGotScripts: hasGotAllScripts,
  } = useGetScripts(
    { listenToUrlParams: false },
    { script_type: "v2", limit: 0, offset: 0 },
    { enabled: shouldCheckAllScripts },
  );

  const hasNoScripts =
    shouldCheckAllScripts &&
    !isFetchingScripts &&
    hasGotAllScripts &&
    !isFetchingAllScripts &&
    allScriptsCount === 0;
  const isLoading =
    isGettingScripts ||
    (shouldCheckAllScripts &&
      (isFetchingScripts || isGettingAllScripts || isFetchingAllScripts));

  const handleCloseSidePanel = () => {
    if (lastSidePathSegment === "version" && sidePath.length > 1) {
      setPageParams({
        sidePath: sidePath.slice(0, -1),
        tabSlots: { panel: "version-history" },
      });
      return;
    }
    popSidePathUntilClear();
  };

  return (
    <>
      {hasNoScripts ? (
        <ScriptsEmptyState />
      ) : (
        <>
          <ScriptsHeader />
          {isLoading && <LoadingState />}
          {!isLoading && !hasGotScripts && (
            <EmptyState
              title="Error loading scripts"
              body="There was an issue loading the scripts."
              cta={[
                <Button
                  key="retry"
                  appearance="positive"
                  disabled={isFetchingScripts}
                  onClick={() => {
                    void refetchScripts();
                  }}
                >
                  Try again
                </Button>,
              ]}
            />
          )}
          {!isLoading && hasGotScripts && (
            <>
              <ScriptList scripts={scripts} />
              <TablePagination
                totalItems={scriptsCount}
                currentItemCount={scripts.length}
              />
            </>
          )}
        </>
      )}

      <SidePanel onClose={handleCloseSidePanel} isOpen={!!sidePath.length}>
        {lastSidePathSegment === "add" && (
          <SidePanel.Suspense key="add">
            <CreateScriptSidePanel />
          </SidePanel.Suspense>
        )}

        {lastSidePathSegment === "view" && (
          <SidePanel.Suspense key="view">
            <ScriptDetails />
          </SidePanel.Suspense>
        )}

        {lastSidePathSegment === "edit" && (
          <SidePanel.Suspense key="edit">
            <EditScriptSidePanel />
          </SidePanel.Suspense>
        )}

        {lastSidePathSegment === "run" && (
          <SidePanel.Suspense key="run">
            <RunScriptSidePanel />
          </SidePanel.Suspense>
        )}

        {lastSidePathSegment === "version" && (
          <SidePanel.Suspense key={`version-${name}`}>
            <ScriptVersionHistoryDetails />
          </SidePanel.Suspense>
        )}
      </SidePanel>
    </>
  );
};

export default ScriptsContainer;
