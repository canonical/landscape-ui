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
import type { FC } from "react";
import { lazy, useState } from "react";
import type { ScriptTabId } from "../../types";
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
    search,
    status,
    name,
    sidePath,
    lastSidePathSegment,
    popSidePathUntilClear,
  } = usePageParams();

  const [detailsInitialTab, setDetailsInitialTab] = useState<{
    name: string;
    tabId: ScriptTabId;
  } | null>(null);

  const { scripts, scriptsCount, isGettingScripts } = useGetScripts();

  useSetDynamicFilterValidation("sidePath", [
    "add",
    "view",
    "edit",
    "run",
    "version",
  ]);

  const isDetailsInitialTabValid =
    !!detailsInitialTab &&
    !!sidePath.length &&
    (lastSidePathSegment === "view" || lastSidePathSegment === "version") &&
    detailsInitialTab.name === name;

  if (detailsInitialTab && !isDetailsInitialTabValid) {
    setDetailsInitialTab(null);
  }

  const isFilteringScripts = !!status || !!search;

  const hasNoScripts =
    !isFilteringScripts && scriptsCount === 0 && !isGettingScripts;

  const initialTabId = isDetailsInitialTabValid
    ? detailsInitialTab.tabId
    : undefined;

  const handleReturnToVersionHistory = () => {
    setDetailsInitialTab({ name, tabId: "version-history" });
  };

  const handleCloseSidePanel = () => {
    if (lastSidePathSegment === "version" && sidePath.length > 1) {
      handleReturnToVersionHistory();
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
          {isGettingScripts ? (
            <LoadingState />
          ) : (
            <ScriptList scripts={scripts} />
          )}
          <TablePagination
            totalItems={scriptsCount}
            currentItemCount={scripts.length}
          />
        </>
      )}

      <SidePanel onClose={handleCloseSidePanel} isOpen={!!sidePath.length}>
        {lastSidePathSegment === "add" && (
          <SidePanel.Suspense key="add">
            <CreateScriptSidePanel />
          </SidePanel.Suspense>
        )}

        {lastSidePathSegment === "view" && (
          <SidePanel.Suspense key={`view-${name}`}>
            <ScriptDetails initialTabId={initialTabId} />
          </SidePanel.Suspense>
        )}

        {lastSidePathSegment === "edit" && (
          <SidePanel.Suspense key={`edit-${name}`}>
            <EditScriptSidePanel />
          </SidePanel.Suspense>
        )}

        {lastSidePathSegment === "run" && (
          <SidePanel.Suspense key={`run-${name}`}>
            <RunScriptSidePanel />
          </SidePanel.Suspense>
        )}

        {lastSidePathSegment === "version" && (
          <SidePanel.Suspense key={`version-${name}`}>
            <ScriptVersionHistoryDetails
              onReturnToVersionHistory={handleReturnToVersionHistory}
            />
          </SidePanel.Suspense>
        )}
      </SidePanel>
    </>
  );
};

export default ScriptsContainer;
