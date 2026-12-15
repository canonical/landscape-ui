import EmptyState from "@/components/layout/EmptyState";
import LoadingState from "@/components/layout/LoadingState";
import SidePanel from "@/components/layout/SidePanel";
import { TablePagination } from "@/components/layout/TablePagination";
import {
  AutoinstallFilesHeader,
  AutoinstallFilesList,
  useAddAutoinstallFile,
  useGetAutoinstallFiles,
} from "@/features/autoinstall-files";
import useSetDynamicFilterValidation from "@/hooks/useDynamicFilterValidation";
import usePageParams from "@/hooks/usePageParams";
import { Button } from "@canonical/react-components";
import { lazy, type FC } from "react";
import { ADD_AUTOINSTALL_FILE_NOTIFICATION } from "./constants";

const AutoinstallFileForm = lazy(
  async () =>
    import("@/features/autoinstall-files/components/AutoinstallFileForm"),
);

const AutoinstallFileDetailsSidePanel = lazy(
  async () =>
    import("@/features/autoinstall-files/components/AutoinstallFileDetailsSidePanel"),
);

const AutoinstallFileEditSidePanel = lazy(
  async () =>
    import("@/features/autoinstall-files/components/AutoinstallFileEditSidePanel"),
);

const AutoinstallFileVersion = lazy(
  async () =>
    import("@/features/autoinstall-files/components/AutoinstallFileVersion"),
);

const AutoinstallFilesPanel: FC = () => {
  const {
    currentPage,
    name,
    pageSize,
    search,
    sidePath,
    lastSidePathSegment,
    setPageParams,
    createPageParamsSetter,
    popSidePathUntilClear,
  } = usePageParams();

  useSetDynamicFilterValidation("sidePath", ["add", "view", "edit", "version"]);

  const { addAutoinstallFile } = useAddAutoinstallFile();
  const { autoinstallFiles, autoinstallFilesCount, isAutoinstallFilesLoading } =
    useGetAutoinstallFiles({
      limit: pageSize,
      offset: (currentPage - 1) * pageSize,
      search,
    });

  const openAddForm = createPageParamsSetter({ sidePath: ["add"], name: "" });

  const isEmpty =
    !autoinstallFiles.length && !search && !isAutoinstallFilesLoading;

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
      {isEmpty ? (
        <EmptyState
          icon="file"
          title="No autoinstall files found"
          body="You haven't added any autoinstall files yet."
          cta={[
            <Button
              key="add-autoinstall-file"
              appearance="positive"
              onClick={openAddForm}
              className="u-no-margin--right"
            >
              Add autoinstall file
            </Button>,
          ]}
        />
      ) : (
        <>
          <AutoinstallFilesHeader openAddForm={openAddForm} />
          {isAutoinstallFilesLoading ? (
            <LoadingState />
          ) : (
            <AutoinstallFilesList autoinstallFiles={autoinstallFiles} />
          )}
          <TablePagination
            currentItemCount={autoinstallFiles.length}
            totalItems={autoinstallFilesCount}
          />
        </>
      )}

      <SidePanel onClose={handleCloseSidePanel} isOpen={!!sidePath.length}>
        {lastSidePathSegment === "add" && (
          <SidePanel.Suspense key="add">
            <SidePanel.Header>Add new autoinstall file</SidePanel.Header>
            <SidePanel.Content>
              <AutoinstallFileForm
                buttonText="Add"
                description="Add autoinstall file. It can be applied during the initial setup of associated instances."
                notification={ADD_AUTOINSTALL_FILE_NOTIFICATION}
                onSubmit={addAutoinstallFile}
              />
            </SidePanel.Content>
          </SidePanel.Suspense>
        )}

        {lastSidePathSegment === "view" && (
          <SidePanel.Suspense key="view">
            <AutoinstallFileDetailsSidePanel />
          </SidePanel.Suspense>
        )}

        {lastSidePathSegment === "edit" && (
          <SidePanel.Suspense key="edit">
            <AutoinstallFileEditSidePanel />
          </SidePanel.Suspense>
        )}

        {lastSidePathSegment === "version" && (
          <SidePanel.Suspense key={`version-${name}`}>
            <AutoinstallFileVersion />
          </SidePanel.Suspense>
        )}
      </SidePanel>
    </>
  );
};

export default AutoinstallFilesPanel;
