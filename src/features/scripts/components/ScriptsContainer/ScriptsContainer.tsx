import LoadingState from "@/components/layout/LoadingState";
import EmptyState from "@/components/layout/EmptyState";
import { TablePagination } from "@/components/layout/TablePagination";
import {
  ScriptList,
  ScriptsEmptyState,
  useGetScripts,
} from "@/features/scripts";
import usePageParams from "@/hooks/usePageParams";
import { Button } from "@canonical/react-components";
import type { FC } from "react";
import ScriptsHeader from "../ScriptsHeader";

const ScriptsContainer: FC = () => {
  const { search, status } = usePageParams();

  const {
    scripts,
    scriptsCount,
    isGettingScripts,
    isFetchingScripts,
    hasGotScripts,
    refetchScripts,
  } = useGetScripts();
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

  if (hasNoScripts) {
    return <ScriptsEmptyState />;
  }

  return (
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
  );
};

export default ScriptsContainer;
