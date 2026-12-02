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
    search,
    status,
    sidePath,
    lastSidePathSegment,
    popSidePathUntilClear,
  } = usePageParams();

  const { scripts, scriptsCount, isGettingScripts } = useGetScripts();

  useSetDynamicFilterValidation("sidePath", [
    "add",
    "view",
    "edit",
    "run",
    "version",
  ]);

  const isFilteringScripts = !!status || !!search;

  const hasNoScripts =
    !isFilteringScripts && scriptsCount === 0 && !isGettingScripts;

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

      <SidePanel onClose={popSidePathUntilClear} isOpen={!!sidePath.length}>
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
          <SidePanel.Suspense key="version">
            <ScriptVersionHistoryDetails />
          </SidePanel.Suspense>
        )}
      </SidePanel>
    </>
  );
};

export default ScriptsContainer;
