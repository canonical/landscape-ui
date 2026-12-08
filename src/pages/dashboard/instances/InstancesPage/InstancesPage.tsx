import InteractiveTooltip from "@/components/layout/InteractiveTooltip";
import PageContent from "@/components/layout/PageContent";
import PageHeader from "@/components/layout/PageHeader";
import PageMain from "@/components/layout/PageMain";
import SidePanel from "@/components/layout/SidePanel";
import {
  DETAILED_UPGRADES_VIEW_ENABLED,
  MANAGE_INSTANCES_DOCUMENTATION_URL,
  TSV_EXPORTS_ENABLED,
} from "@/constants";
import {
  getInstanceListParams,
  InstancesPageActions,
  useGetInstances,
} from "@/features/instances";
import { getExportTitle } from "@/features/exports";
import { setSelectedInstanceIds } from "@/features/instances";
import useAuth from "@/hooks/useAuth";
import useAuthAccounts from "@/hooks/useAuthAccounts";
import useSetDynamicFilterValidation from "@/hooks/useDynamicFilterValidation";
import usePageParams from "@/hooks/usePageParams";
import type { Instance } from "@/types/Instance";
import { Icon, ICONS, Link } from "@canonical/react-components";
import {
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FC,
} from "react";
import InstancesContainer from "../InstancesContainer";
import classes from "./InstancesPage.module.scss";

const InstancesExportForm = lazy(
  async () => import("@/features/instances/components/InstancesExportForm"),
);

const Upgrades = lazy(
  async () => import("@/features/upgrades/components/Upgrades"),
);

const ReportView = lazy(async () => {
  const module = await import("@/features/reports");
  return { default: module.ReportView };
});

const InstancesPage: FC = () => {
  const { isFeatureEnabled } = useAuth();
  const isReportViewEnabled = isFeatureEnabled("instance-reports");
  const { currentAccount } = useAuthAccounts();

  useSetDynamicFilterValidation("sidePath", [
    "upgrades",
    ...(TSV_EXPORTS_ENABLED ? ["export"] : []),
    ...(isReportViewEnabled ? ["report"] : []),
  ]);
  const {
    currentPage,
    pageSize,
    wsl,
    sidePath,
    popSidePathUntilClear,
    closeSidePanel,
    ...filters
  } = usePageParams();
  const instanceListParams = useMemo(
    () => getInstanceListParams({ filters, wsl }),
    [filters, wsl],
  );

  const { instances, instancesCount, isGettingInstances } = useGetInstances({
    ...instanceListParams,
    with_alerts: true,
    with_release_upgrades: true,
    with_upgrades: DETAILED_UPGRADES_VIEW_ENABLED,
    limit: pageSize,
    offset: (currentPage - 1) * pageSize,
  });

  const [selectedInstances, setSelectedInstances] = useState<Instance[]>([]);
  const [isAllSelected, setIsAllSelected] = useState(false);

  const clearSelection = useCallback(() => {
    setSelectedInstances([]);
    setIsAllSelected(false);
  }, []);

  const selectAll = useCallback(() => {
    setIsAllSelected(true);
    setSelectedInstances([]);
  }, []);

  useEffect(() => {
    if (!isAllSelected) {
      setSelectedInstanceIds(selectedInstances.map(({ id }) => id));
    }
  }, [selectedInstances, isAllSelected]);

  const isUpgradesPanelOpen = sidePath[0] === "upgrades";
  const hasSelectedInstances = selectedInstances.length > 0;

  // The selection lives in memory, so a reloaded or shared upgrades URL has
  // no instances to show; close the panel rather than show an empty form.
  useEffect(() => {
    if (isUpgradesPanelOpen && !hasSelectedInstances) {
      closeSidePanel();
    }
  }, [isUpgradesPanelOpen, hasSelectedInstances, closeSidePanel]);

  return (
    <PageMain>
      <PageHeader
        title="Instances"
        helperContent={
          <InteractiveTooltip
            className={classes.instancesPageHelperContent}
            label={`New instance registration information, documentation link available. Account name: ${currentAccount.name}`}
            message={
              <>
                Account name: {currentAccount.name}
                <br />
                <Link
                  className={classes.instancesPageDocumentationLink}
                  href={MANAGE_INSTANCES_DOCUMENTATION_URL}
                  target="_blank"
                  rel="nofollow noopener noreferrer"
                  aria-label="Learn how to register new instances to your Landscape organization (opens a new tab to Landscape documentation)"
                >
                  Learn how to register new instances to your Landscape
                  organization
                </Link>
              </>
            }
          >
            <Icon name={ICONS.information} aria-hidden />
          </InteractiveTooltip>
        }
        actions={[
          <InstancesPageActions
            key="actions"
            isGettingInstances={isGettingInstances}
            selectedInstances={selectedInstances}
            isAllSelected={isAllSelected}
            onRemoveSuccess={clearSelection}
          />,
        ]}
      />
      <PageContent hasTable>
        <InstancesContainer
          instanceCount={instancesCount}
          instances={instances}
          selectedInstances={selectedInstances}
          setSelectedInstances={setSelectedInstances}
          onChangeFilter={clearSelection}
          isGettingInstances={isGettingInstances}
          isAllSelected={isAllSelected}
          onSelectAll={selectAll}
          onClearSelection={clearSelection}
        />
      </PageContent>
      <SidePanel
        isOpen={isUpgradesPanelOpen && hasSelectedInstances}
        onClose={closeSidePanel}
        size="large"
      >
        {isUpgradesPanelOpen && hasSelectedInstances && (
          <SidePanel.Suspense key="upgrades">
            <SidePanel.Header>Upgrades</SidePanel.Header>
            <SidePanel.Content>
              <Upgrades selectedInstances={selectedInstances} />
            </SidePanel.Content>
          </SidePanel.Suspense>
        )}
      </SidePanel>
      {TSV_EXPORTS_ENABLED && (
        <SidePanel
          isOpen={sidePath.join(",") === "export"}
          onClose={popSidePathUntilClear}
          size="medium"
        >
          {sidePath.join(",") === "export" && (
            <SidePanel.Suspense key="export">
              <SidePanel.Header>
                {getExportTitle({
                  isAllSelected,
                  selectedCount: selectedInstances.length,
                  totalCount: instancesCount,
                  selectionForms: ["instance"],
                })}
              </SidePanel.Header>
              <SidePanel.Content>
                <InstancesExportForm
                  exportParams={instanceListParams}
                  selectedInstanceIds={
                    isAllSelected
                      ? undefined
                      : selectedInstances.map(({ id }) => id)
                  }
                />
              </SidePanel.Content>
            </SidePanel.Suspense>
          )}
        </SidePanel>
      )}
      {isReportViewEnabled && (
        <SidePanel
          isOpen={sidePath[0] === "report"}
          onClose={popSidePathUntilClear}
          size="medium"
        >
          {sidePath[0] === "report" && (
            <SidePanel.Suspense key="report">
              <ReportView
                selectedInstanceIds={
                  isAllSelected
                    ? undefined
                    : selectedInstances.map(({ id }) => id)
                }
                isAllSelected={isAllSelected}
                allSelectedQuery={
                  isAllSelected ? (instanceListParams.query ?? "") : undefined
                }
              />
            </SidePanel.Suspense>
          )}
        </SidePanel>
      )}
    </PageMain>
  );
};

export default InstancesPage;
