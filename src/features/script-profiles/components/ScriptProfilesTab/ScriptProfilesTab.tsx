import { useGetScripts } from "@/features/scripts";
import { lazy, useEffect, type FC } from "react";
import {
  useArchiveScriptProfile,
  useGetPageScriptProfile,
  useGetScriptProfileLimits,
  useGetScriptProfiles,
} from "../../api";
import NoScriptsEmptyState from "../NoScriptsEmptyState";
import {
  ProfilesContainer,
  ProfileTypes,
  ViewProfileSidePanel,
} from "@/features/profiles";
import useProfiles from "@/hooks/useProfiles";
import SidePanel from "@/components/layout/SidePanel";
import useSetDynamicFilterValidation from "@/hooks/useDynamicFilterValidation";
import usePageParams from "@/hooks/usePageParams";
import EmptyState from "@/components/layout/EmptyState";
import { Button } from "@canonical/react-ds-global";

const ScriptProfileAddSidePanel = lazy(
  () => import("../ScriptProfileAddSidePanel"),
);

const ScriptProfileEditSidePanel = lazy(
  () => import("../ScriptProfileEditSidePanel"),
);

const ScriptProfilesTab: FC = () => {
  const {
    sidePath,
    lastSidePathSegment,
    popSidePathUntilClear,
    search,
    status,
  } = usePageParams();
  const isFiltering = !!search || !!status;

  const {
    scriptsCount: activeScriptsCount,
    isGettingScripts: isGettingActiveScripts,
    isFetchingScripts: isFetchingActiveScripts,
    hasGotScripts: hasGotActiveScripts,
  } = useGetScripts(
    { listenToUrlParams: false },
    {
      script_type: "active",
      limit: 0,
      offset: 0,
    },
  );

  const {
    scriptProfiles,
    scriptProfilesCount,
    isGettingScriptProfiles,
    hasGotScriptProfiles,
    isFetchingScriptProfiles,
    refetchScriptProfiles,
  } = useGetScriptProfiles();
  const shouldCheckAllScriptProfiles =
    !isFiltering && hasGotScriptProfiles && scriptProfilesCount === 0;

  const {
    scriptProfilesCount: allScriptProfilesCount,
    isGettingScriptProfiles: isGettingAllScriptProfiles,
    hasGotScriptProfiles: hasGotAllScriptProfiles,
    isFetchingScriptProfiles: isFetchingAllScriptProfiles,
  } = useGetScriptProfiles(
    { listenToUrlParams: false },
    { archived: "all", limit: 1, offset: 0 },
    { enabled: shouldCheckAllScriptProfiles },
  );

  const {
    scriptProfilesCount: activeScriptProfilesCount,
    isGettingScriptProfiles: isGettingActiveScriptProfiles,
  } = useGetScriptProfiles(
    { listenToUrlParams: false },
    { archived: "active" },
  );

  const { scriptProfileLimits, isGettingScriptProfileLimits } =
    useGetScriptProfileLimits();

  const {
    setIsProfileLimitReached,
    setProfileLimit,
    setRemoveProfile,
    setIsRemovingProfile,
  } = useProfiles();

  const { scriptProfile } = useGetPageScriptProfile();

  const { archiveScriptProfile, isArchivingScriptProfile } =
    useArchiveScriptProfile();

  useEffect(() => {
    setRemoveProfile(({ id }) => archiveScriptProfile({ id }));
    setIsRemovingProfile(isArchivingScriptProfile);
  }, [
    setRemoveProfile,
    setIsRemovingProfile,
    archiveScriptProfile,
    isArchivingScriptProfile,
  ]);

  useSetDynamicFilterValidation("sidePath", ["add", "edit", "view"]);

  const isScriptProfileLimitReached =
    !!scriptProfileLimits &&
    !!activeScriptProfilesCount &&
    activeScriptProfilesCount >= scriptProfileLimits.max_num_profiles;

  useEffect(() => {
    setIsProfileLimitReached(isScriptProfileLimitReached);
    setProfileLimit(scriptProfileLimits?.max_num_profiles ?? 0);
  }, [
    setIsProfileLimitReached,
    isScriptProfileLimitReached,
    scriptProfileLimits?.max_num_profiles,
    setProfileLimit,
  ]);

  const showEmptyState =
    shouldCheckAllScriptProfiles &&
    hasGotActiveScripts &&
    !isFetchingActiveScripts &&
    hasGotAllScriptProfiles &&
    !isFetchingAllScriptProfiles &&
    allScriptProfilesCount === 0;

  const isCheckingOnboarding =
    shouldCheckAllScriptProfiles &&
    (!hasGotAllScriptProfiles || allScriptProfilesCount === 0) &&
    (isFetchingActiveScripts ||
      isGettingAllScriptProfiles ||
      isFetchingAllScriptProfiles);

  const isPending =
    isGettingActiveScripts ||
    isCheckingOnboarding ||
    isGettingScriptProfiles ||
    isGettingActiveScriptProfiles ||
    isGettingScriptProfileLimits;

  if (showEmptyState && activeScriptsCount === 0) {
    return <NoScriptsEmptyState />;
  }

  const errorState = !hasGotScriptProfiles ? (
    <EmptyState
      title="Error loading script profiles"
      body="There was an issue loading the script profiles."
      cta={[
        <Button
          key="retry"
          type="button"
          importance="primary"
          disabled={isFetchingScriptProfiles}
          onClick={() => {
            void refetchScriptProfiles();
          }}
        >
          Try again
        </Button>,
      ]}
    />
  ) : undefined;

  return (
    <>
      <ProfilesContainer
        type={ProfileTypes.script}
        profiles={scriptProfiles}
        profilesCount={scriptProfilesCount}
        showEmptyState={showEmptyState}
        errorState={errorState}
        hasActiveScripts={
          hasGotActiveScripts ? activeScriptsCount > 0 : undefined
        }
        isPending={isPending}
      />

      <SidePanel onClose={popSidePathUntilClear} isOpen={!!sidePath.length}>
        {lastSidePathSegment === "add" && (
          <SidePanel.Suspense key="add">
            <ScriptProfileAddSidePanel />
          </SidePanel.Suspense>
        )}

        {lastSidePathSegment === "edit" && (
          <SidePanel.Suspense key="edit">
            <ScriptProfileEditSidePanel />
          </SidePanel.Suspense>
        )}

        {lastSidePathSegment === "view" && (
          <SidePanel.Suspense key="view">
            <ViewProfileSidePanel
              type={ProfileTypes.script}
              profile={scriptProfile}
            />
          </SidePanel.Suspense>
        )}
      </SidePanel>
    </>
  );
};

export default ScriptProfilesTab;
