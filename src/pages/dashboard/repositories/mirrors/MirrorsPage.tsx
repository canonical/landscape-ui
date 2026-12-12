import HeaderWithSearch from "@/components/form/HeaderWithSearch";
import EmptyState from "@/components/layout/EmptyState";
import PageContent from "@/components/layout/PageContent";
import PageHeader from "@/components/layout/PageHeader";
import PageMain from "@/components/layout/PageMain";
import SidePanel from "@/components/layout/SidePanel";
import { useListMirrors } from "@/features/mirrors";
import { MirrorsList } from "@/features/mirrors";
import { DEBARCHIVE_DOCUMENTATION_URL } from "@/features/repositories";
import useSetDynamicFilterValidation from "@/hooks/useDynamicFilterValidation";
import usePageParams from "@/hooks/usePageParams";
import { Button } from "@canonical/react-ds-global";
import { lazy, type FC } from "react";

const EditMirrorForm = lazy(
  async () => import("@/features/mirrors/components/EditMirrorForm"),
);

const AddMirrorForm = lazy(
  async () => import("@/features/mirrors/components/AddMirrorForm"),
);

const MirrorDetails = lazy(
  async () => import("@/features/mirrors/components/MirrorDetails"),
);

const PublishMirrorForm = lazy(
  async () => import("@/features/mirrors/components/PublishMirrorForm"),
);

const ViewLogsSidePanel = lazy(
  async () => import("@/features/operations/components/ViewLogsSidePanel"),
);

const MirrorsPage: FC = () => {
  const {
    search,
    sidePath,
    lastSidePathSegment,
    popSidePathUntilClear,
    createPageParamsSetter,
  } = usePageParams();

  useSetDynamicFilterValidation("sidePath", [
    "add",
    "edit",
    "publish",
    "view",
    "logs",
  ]);

  const { data } = useListMirrors({
    filter: search
      ? `display_name=${JSON.stringify(`*${search}*`)}`
      : undefined,
  });

  const openAddMirrorForm = createPageParamsSetter({
    sidePath: ["add"],
    name: "",
  });

  const buttons = [
    <Button
      key="add"
      type="button"
      importance="primary"
      anticipation="constructive"
      icon="plus"
      onClick={openAddMirrorForm}
    >
      Add mirror
    </Button>,
  ];

  const hasMirrors = !!data.data.mirrors?.length;
  const isSearchActive = !!search;

  const { actions, children, hasTable } =
    hasMirrors || isSearchActive
      ? {
          actions: buttons,
          children: (
            <>
              <HeaderWithSearch />
              <MirrorsList
                mirrors={data.data.mirrors ?? []}
                emptyMsg={`No mirrors found with the search: "${search}"`}
              />
            </>
          ),
          hasTable: true,
        }
      : {
          children: (
            <EmptyState
              title="You don’t have any mirrors yet"
              body="This feature allows you to mirror Debian repositories."
              link={{
                href: DEBARCHIVE_DOCUMENTATION_URL,
                text: "Learn more about repository mirroring",
              }}
              cta={buttons}
            />
          ),
        };

  return (
    <PageMain>
      <PageHeader title="Mirrors" actions={actions} />
      <PageContent hasTable={hasTable}>{children}</PageContent>
      <SidePanel
        onClose={popSidePathUntilClear}
        isOpen={!!sidePath.length}
        size={lastSidePathSegment === "logs" ? "medium" : "small"}
      >
        {lastSidePathSegment === "add" && (
          <SidePanel.Suspense key="add">
            <AddMirrorForm />
          </SidePanel.Suspense>
        )}
        {lastSidePathSegment === "edit" && (
          <SidePanel.Suspense key="edit">
            <EditMirrorForm />
          </SidePanel.Suspense>
        )}
        {lastSidePathSegment === "publish" && (
          <SidePanel.Suspense key="publish">
            <PublishMirrorForm />
          </SidePanel.Suspense>
        )}
        {lastSidePathSegment === "view" && (
          <SidePanel.Suspense key="view">
            <MirrorDetails />
          </SidePanel.Suspense>
        )}
        {lastSidePathSegment === "logs" && (
          <SidePanel.Suspense key="logs">
            <ViewLogsSidePanel resourceType="mirrors" />
          </SidePanel.Suspense>
        )}
      </SidePanel>
    </PageMain>
  );
};

export default MirrorsPage;
