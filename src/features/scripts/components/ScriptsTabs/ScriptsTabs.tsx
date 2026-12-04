import { AppErrorBoundary } from "@/components/layout/AppErrorBoundary";
import LoadingState from "@/components/layout/LoadingState";
import { ProfilesProvider } from "@/context/profiles";
import usePageParams from "@/hooks/usePageParams";
import useSidePanel from "@/hooks/useSidePanel";
import classes from "@/pages/dashboard/instances/[single]/SingleInstanceTabs/SingleInstanceTabs.module.scss";
import { Tabs } from "@canonical/react-components";
import type { FC } from "react";
import { lazy, Suspense } from "react";
import { useLocation } from "react-router";
import { TABS } from "./constants";

const ScriptsPanel = lazy(async () => import("../ScriptsContainer"));
const ScriptProfilesTab = lazy(
  async () => import("@/features/script-profiles/components/ScriptProfilesTab"),
);

const ScriptsTabs: FC = () => {
  const { tab, setPageParams } = usePageParams();
  const { closeSidePanel } = useSidePanel();
  const { pathname } = useLocation();

  const currentTab = tab ? `tab-link-${tab}` : TABS[0].id;

  return (
    <>
      <Tabs
        listClassName="u-no-margin--bottom"
        links={TABS.map((item) => ({
          ...item,
          active: item.id === currentTab,
          onClick: () => {
            setPageParams({ tab: item.id.replace("tab-link-", "") });
            closeSidePanel();
          },
        }))}
      />
      <div
        tabIndex={0}
        role="tabpanel"
        aria-labelledby={currentTab}
        className={classes.tabPanel}
      >
        <AppErrorBoundary>
          {"tab-link-scripts" === currentTab && (
            <Suspense fallback={<LoadingState />}>
              <ScriptsPanel />
            </Suspense>
          )}
          {"tab-link-profiles" === currentTab && (
            <Suspense fallback={<LoadingState />}>
              <ProfilesProvider path={pathname}>
                <ScriptProfilesTab />
              </ProfilesProvider>
            </Suspense>
          )}
        </AppErrorBoundary>
      </div>
    </>
  );
};

export default ScriptsTabs;
