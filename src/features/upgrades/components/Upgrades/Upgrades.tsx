import SidePanelFormButtons from "@/components/form/SidePanelFormButtons";
import { AppErrorBoundary } from "@/components/layout/AppErrorBoundary";
import LoadingState from "@/components/layout/LoadingState";
import { hasSecurityUpgrades, hasUpgrades } from "@/features/instances";
import { usePackages } from "@/features/packages";
import { useUsns } from "@/features/usns";
import useAuth from "@/hooks/useAuth";
import useDebug from "@/hooks/useDebug";
import useNotify from "@/hooks/useNotify";
import usePageParams from "@/hooks/usePageParams";
import type { Instance } from "@/types/Instance";
import { pluralize } from "@/utils/_helpers";
import { Form, Tabs } from "@canonical/react-components";
import { useFormik } from "formik";
import type { FC } from "react";
import { Suspense, useRef, useState } from "react";
import UpgradeInfo from "../UpgradeInfo";
import { TAB_LINKS, TAB_PANELS, VALIDATION_SCHEMA } from "./constants";
import {
  getExcludedPackagesWithNames,
  getInitialValues,
  getTabLinks,
} from "./helpers";
import type { UpgradesFormProps } from "./types";

interface UpgradesProps {
  readonly selectedInstances: Instance[];
}

const Upgrades: FC<UpgradesProps> = ({ selectedInstances }) => {
  const [activeTabLinkId, setActiveTabLinkId] = useState<string>(
    TAB_LINKS[0].id,
  );
  // The packages tab lists upgrade candidates, whose ids the upgrade endpoint
  // ignores, so their names are kept to resolve installed ids on submit.
  const packageNamesByIdRef = useRef(new Map<number, string>());

  const affectedInstances = selectedInstances.filter(({ alerts }) =>
    hasUpgrades(alerts),
  );

  const instancesWithUsn = affectedInstances.filter(({ alerts }) =>
    hasSecurityUpgrades(alerts),
  );

  const debug = useDebug();
  const { notify } = useNotify();
  const { closeSidePanel } = usePageParams();
  const { isFeatureEnabled } = useAuth();
  const { upgradeInstancesPackagesQuery } = usePackages();
  const { upgradeUsnsQuery } = useUsns();

  const { mutateAsync: upgradeInstancesPackages } =
    upgradeInstancesPackagesQuery;
  const { mutateAsync: upgradeUsns } = upgradeUsnsQuery;

  const handleSubmit = async (values: UpgradesFormProps) => {
    try {
      if (activeTabLinkId === "tab-link-usns") {
        await upgradeUsns({
          computers: instancesWithUsn.map(({ id }) => ({
            id,
            exclude_usns: values.excludedUsns,
          })),
        });
      } else {
        await upgradeInstancesPackages({
          computers: getExcludedPackagesWithNames(
            values.excludedPackages,
            packageNamesByIdRef.current,
          ),
        });
      }

      closeSidePanel();

      notify.success({
        title: "You queued packages to be upgraded",
        message: `Packages on ${pluralize(selectedInstances.length, ["instance"], "exact")} will be upgraded and are queued in Activities`,
      });
    } catch (error) {
      debug(error);
    }
  };

  const formik = useFormik({
    initialValues: getInitialValues(affectedInstances),
    onSubmit: handleSubmit,
    validationSchema: VALIDATION_SCHEMA,
  });

  const handleExcludedPackagesChange = async (
    newExcludedPackages: UpgradesFormProps["excludedPackages"],
  ) => formik.setFieldValue("excludedPackages", newExcludedPackages);

  return (
    <Form onSubmit={formik.handleSubmit}>
      <UpgradeInfo instances={selectedInstances} />

      <Tabs
        links={getTabLinks({
          activeTabLinkId,
          onTabLinkClick: (id) => {
            setActiveTabLinkId(id);
          },
          withPackagesTab: isFeatureEnabled("package-search-rest-api"),
          withUsnsTab: instancesWithUsn.length > 0,
        })}
      />

      <AppErrorBoundary>
        <div tabIndex={0} role="tabpanel" aria-labelledby={activeTabLinkId}>
          {activeTabLinkId === "tab-link-instances" && (
            <Suspense fallback={<LoadingState />}>
              <TAB_PANELS.instances
                excludedPackages={formik.values.excludedPackages}
                instances={affectedInstances}
                onExcludedPackagesChange={handleExcludedPackagesChange}
              />
            </Suspense>
          )}
          {activeTabLinkId === "tab-link-packages" && (
            <Suspense fallback={<LoadingState />}>
              <TAB_PANELS.packages
                excludedPackages={formik.values.excludedPackages}
                instances={affectedInstances}
                onExcludedPackagesChange={handleExcludedPackagesChange}
                onPackagesLoad={(packages) => {
                  for (const { id, name } of packages) {
                    packageNamesByIdRef.current.set(id, name);
                  }
                }}
              />
            </Suspense>
          )}
          {activeTabLinkId === "tab-link-usns" && (
            <Suspense fallback={<LoadingState />}>
              <TAB_PANELS.usns
                excludedUsns={formik.values.excludedUsns}
                instances={instancesWithUsn}
                onExcludedUsnsChange={async (usns) =>
                  formik.setFieldValue("excludedUsns", usns)
                }
              />
            </Suspense>
          )}
        </div>
      </AppErrorBoundary>

      <SidePanelFormButtons
        submitButtonLoading={formik.isSubmitting}
        submitButtonText="Upgrade"
        onCancel={closeSidePanel}
      />
    </Form>
  );
};

export default Upgrades;
