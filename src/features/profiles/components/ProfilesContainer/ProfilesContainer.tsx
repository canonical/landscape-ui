import LoadingState from "@/components/layout/LoadingState";
import usePageParams from "@/hooks/usePageParams";
import { type FC, type ReactNode, Suspense } from "react";
import ProfilesHeader from "../ProfilesHeader";
import ProfilesList from "../ProfilesList";
import ProfilesEmptyState from "../ProfilesEmptyState";
import type { Profile } from "../../types";
import { TablePagination } from "@/components/layout/TablePagination";
import { Notification } from "@canonical/react-components";
import { canArchiveProfile, type ProfileTypes } from "../../helpers";
import { useBoolean } from "usehooks-ts";
import useProfiles from "@/hooks/useProfiles";

interface ProfilesContainerProps {
  readonly type: ProfileTypes;
  readonly profiles: Profile[];
  readonly isPending: boolean;
  readonly profilesCount?: number;
  readonly showEmptyState?: boolean;
  readonly hasActiveScripts?: boolean;
  readonly errorState?: ReactNode;
}
const ProfilesContainer: FC<ProfilesContainerProps> = ({
  type,
  profiles,
  isPending,
  profilesCount,
  showEmptyState,
  hasActiveScripts,
  errorState,
}) => {
  const { isProfileLimitReached, profileLimit } = useProfiles();
  const { search } = usePageParams();
  const { value: isNotificationVisible, setFalse: hideNotification } =
    useBoolean(true);

  if (isPending) {
    return <LoadingState />;
  }

  if (!errorState && (showEmptyState ?? (profiles.length === 0 && !search))) {
    return <ProfilesEmptyState type={type} />;
  }

  const removalType = canArchiveProfile(type) ? "archive" : "remove";

  return (
    <Suspense fallback={<LoadingState />}>
      <ProfilesHeader type={type} hasActiveScripts={hasActiveScripts} />
      {isNotificationVisible && isProfileLimitReached && (
        <Notification
          severity="caution"
          inline
          title="Profile limit reached:"
          onDismiss={hideNotification}
        >
          You&apos;ve reached the limit of {profileLimit} active {type}{" "}
          profiles. You must {removalType} an active profile to be able to add a
          new one.
        </Notification>
      )}
      {errorState ?? (
        <>
          <ProfilesList profiles={profiles} type={type} />
          {!!profilesCount && (
            <TablePagination
              totalItems={profilesCount}
              currentItemCount={profiles.length}
            />
          )}
        </>
      )}
    </Suspense>
  );
};

export default ProfilesContainer;
