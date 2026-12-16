import InfoGrid from "@/components/layout/InfoGrid";
import type { User } from "@/types/User";
import type { FC } from "react";
import {
  useGetStaffInstanceGroups,
  useGetStaffInstanceUserGroups,
} from "../../api";
import { getUserStatusLabel } from "./helpers";

interface SupportInstanceUserDetailsProps {
  /** The account the instance belongs to. */
  readonly name: string;
  readonly instanceId: number;
  readonly user: User;
}

/** An instance user's details, read-only. */
const SupportInstanceUserDetails: FC<SupportInstanceUserDetailsProps> = ({
  name,
  instanceId,
  user,
}) => {
  const { staffInstanceGroups } = useGetStaffInstanceGroups(name, instanceId);
  const { staffInstanceUserGroups } = useGetStaffInstanceUserGroups(
    name,
    instanceId,
    user.username,
  );

  const primaryGroup = staffInstanceGroups.find(
    ({ gid }) => gid === user.primary_gid,
  )?.name;
  const userGroups = staffInstanceUserGroups
    .map((group) => group.name)
    .join(", ");

  return (
    <InfoGrid spaced>
      <InfoGrid.Item label="Username" large value={user.username} />

      <InfoGrid.Item label="Name" large value={user.name} />

      <InfoGrid.Item label="Status" large value={getUserStatusLabel(user)} />

      {user.pending_activity && (
        <InfoGrid.Item
          label="Pending activity"
          large
          value={user.pending_activity.summary}
        />
      )}

      <InfoGrid.Item label="Primary group" large value={primaryGroup} />

      <InfoGrid.Item
        label="Additional groups"
        large
        value={userGroups}
        type="truncated"
      />

      <InfoGrid.Item label="Location" large value={user.location} />

      <InfoGrid.Item label="Home phone" large value={user.home_phone} />

      <InfoGrid.Item label="Work phone" large value={user.work_phone} />
    </InfoGrid>
  );
};

export default SupportInstanceUserDetails;
