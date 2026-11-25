import { Tooltip } from "@/components/ui";
import { Icon, ICONS } from "@canonical/react-components";
import type { Profile, ProfileActions } from "../../types";
import {
  getTriggerText,
  isPackageProfile,
  isProfileArchived,
  isRebootProfile,
  isRemovalProfile,
  isScriptProfile,
  isUsgProfile,
  isWslProfile,
  ProfileTypes,
} from "../../helpers";
import ProfileAssociatedInstancesLink from "../ProfileAssociatedInstancesLink";
import { LIST_ACTIONS_COLUMN_PROPS } from "@/components/layout/ListActions";
import NoData from "@/components/layout/NoData";
import { getTitleByName } from "@/utils/_helpers";
import { createTablePropGetters } from "@/utils/table";
import { Button } from "@canonical/react-ds-global";
import type { CellProps, Column } from "react-table";
import ProfilesListActions from "./components/ProfilesListActions";
import date from "@/libs/date";
import { DISPLAY_DATE_TIME_FORMAT } from "@/constants";
import { ActivityDetailsLink } from "@/features/activities";
import type { AxiosResponse } from "axios";
import type { ScriptProfile } from "@/features/script-profiles";
import {
  type USGProfile,
  USG_PROFILE_ASSOCIATED_INSTANCES_LIMIT,
  USG_PROFILE_MODE_LABELS,
  USGProfileAuditPassRate,
  USGProfileLastRunWithSchedule,
} from "@/features/usg-profiles";
import AssociatedInstancesCell from "./components/AssociatedInstancesCell";
import { MIN_TABLE_WIDTH } from "./constants";
import classes from "./ProfilesList.module.scss";

export const { getCellProps } = createTablePropGetters<Profile>({
  itemTypeName: "profile",
  headerColumnId: "title",
});

const getStatus = (profile: ScriptProfile | USGProfile) => {
  if (isProfileArchived(profile)) {
    return { label: "Archived", icon: "status-queued-small" };
  }

  if (
    isUsgProfile(profile) &&
    profile.associated_instances > USG_PROFILE_ASSOCIATED_INSTANCES_LIMIT
  ) {
    return {
      label: (
        <div style={{ display: "inline-flex", gap: "1rem" }}>
          <span>Over limit</span>
          <Tooltip message="Only the first 5,000 instances are covered. Instances beyond the limit are not covered.">
            <div style={{ transform: "translateX(16px)" }}>
              <Icon name={ICONS.help} />
            </div>
          </Tooltip>
        </div>
      ),
      icon: "status-failed-small",
    };
  }

  return { label: "Active", icon: "status-succeeded-small" };
};

export const getMinWidth = (type: ProfileTypes) => {
  switch (type) {
    case ProfileTypes.usg:
      return MIN_TABLE_WIDTH.usg;
    case ProfileTypes.upgrade:
      return MIN_TABLE_WIDTH.upgrade;
    default:
      return undefined;
  }
};

type ColumnNames = "name" | "accessGroup" | "associated" | "actions";

export const getGeneralColumns = (
  type: ProfileTypes,
  onNameClick: (profile: Profile, action: ProfileActions) => void,
  accessGroupData: AxiosResponse | undefined,
): Record<ColumnNames, Column<Profile>> => ({
  name: {
    accessor: "title",
    Header: "Profile name",
    id: "title",
    meta: {
      ariaLabel: ({ original: profile }) => `"${profile.title}" profile name`,
    },
    Cell: ({ row: { original: profile } }: CellProps<Profile>) => (
      <Button
        type="button"
        variant="link"
        className={classes.nameButton}
        onClick={() => {
          onNameClick(profile, "view");
        }}
        aria-label={`Open "${profile.title}" profile details`}
      >
        {profile.title}
      </Button>
    ),
  },
  accessGroup: {
    accessor: "access_group",
    Header: "Access group",
    meta: {
      ariaLabel: ({ original: profile }) =>
        `"${profile.title}" profile access group`,
    },
    Cell: ({ row: { original: profile } }: CellProps<Profile>) =>
      getTitleByName(profile.access_group, accessGroupData),
  },
  associated: {
    accessor: "associated",
    Header: "Associated",
    meta: {
      ariaLabel: ({ original: profile }) =>
        `"${profile.title}" profile associated instances`,
    },
    Cell: ({ row: { original: profile } }: CellProps<Profile>) => (
      <AssociatedInstancesCell type={type} profile={profile} />
    ),
  },
  actions: {
    ...LIST_ACTIONS_COLUMN_PROPS,
    meta: {
      ariaLabel: ({ original: profile }) =>
        `"${profile.title}" profile actions`,
    },
    Cell: ({ row: { original: profile } }: CellProps<Profile>) => (
      <ProfilesListActions profile={profile} type={type} />
    ),
  },
});

export const getStatusColumn = (): Column<Profile> => ({
  Header: "Status",
  accessor: (row) => (isUsgProfile(row) ? "status" : "archived"),
  meta: {
    ariaLabel: ({ original: profile }) => `"${profile.title}" profile status`,
  },
  getCellIcon: ({ row: { original: profile } }: CellProps<Profile>) => {
    if (isUsgProfile(profile) || isScriptProfile(profile)) {
      return getStatus(profile).icon;
    }

    return null;
  },
  Cell: ({ row: { original: profile } }: CellProps<Profile>) => {
    if (isUsgProfile(profile) || isScriptProfile(profile)) {
      return getStatus(profile).label;
    }

    return null;
  },
});

export const getComplianceColumns = (type: ProfileTypes): Column<Profile>[] => [
  {
    Header: "Compliant",
    meta: {
      ariaLabel: ({ original: profile }) =>
        `"${profile.title}" profile compliant instances`,
    },
    Cell: ({ row: { original: profile } }: CellProps<Profile>) => {
      if (isWslProfile(profile) || isPackageProfile(profile)) {
        return (
          <ProfileAssociatedInstancesLink
            profile={profile}
            count={
              profile.computers.constrained.length -
              profile.computers["non-compliant"].length
            }
            query={`${type}:${profile.id}:compliant`}
          />
        );
      }

      return null;
    },
  },
  {
    Header: "Not compliant",
    meta: {
      ariaLabel: ({ original: profile }) =>
        `"${profile.title}" profile non-compliant instances`,
    },
    Cell: ({ row: { original: profile } }: CellProps<Profile>) => {
      if (isWslProfile(profile) || isPackageProfile(profile)) {
        return (
          <ProfileAssociatedInstancesLink
            profile={profile}
            count={profile.computers["non-compliant"].length}
            query={`${type}:${profile.id}:noncompliant`}
          />
        );
      }

      return null;
    },
  },
];

export const getUsgColumns = (): Column<Profile>[] => [
  {
    accessor: "last_run_results",
    className: "large-cell",
    Header: "Pass rate",
    meta: {
      ariaLabel: ({ original: profile }) =>
        `"${profile.title}" profile last audit pass rate`,
    },
    Cell: ({ row: { original: profile } }: CellProps<Profile>) => {
      if (isUsgProfile(profile)) {
        return <USGProfileAuditPassRate profile={profile} />;
      }

      return null;
    },
  },
  {
    accessor: "schedule",
    className: "medium-cell",
    Header: (
      <div>
        Last run
        <br />
        <span className="u-text--muted">Schedule</span>
      </div>
    ),
    meta: {
      ariaLabel: ({ original: profile }) =>
        `"${profile.title}" profile last run and schedule`,
    },
    Cell: ({ row: { original: profile } }: CellProps<Profile>) => {
      if (isUsgProfile(profile)) {
        return <USGProfileLastRunWithSchedule profile={profile} />;
      }

      return null;
    },
  },
  {
    accessor: "mode",
    Header: "Mode",
    meta: {
      ariaLabel: ({ original: profile }) => `"${profile.title}" profile mode`,
    },
    Cell: ({ row: { original: profile } }: CellProps<Profile>) => {
      if (isUsgProfile(profile)) {
        return USG_PROFILE_MODE_LABELS[profile.mode];
      }

      return null;
    },
  },
];

export const getScriptColumns = (): Column<Profile>[] => [
  {
    Header: "Last run",
    accessor: "activities.last_activity.creation_time",
    className: "medium-cell",
    meta: {
      ariaLabel: ({ original: profile }) =>
        `"${profile.title}" profile last run`,
    },
    Cell: ({ row: { original: profile } }: CellProps<Profile>) => {
      if (isScriptProfile(profile)) {
        const { last_activity } = profile.activities;
        return last_activity ? (
          <ActivityDetailsLink activity={last_activity}>
            {date(last_activity.creation_time)
              .utc()
              .format(DISPLAY_DATE_TIME_FORMAT)}
          </ActivityDetailsLink>
        ) : (
          <NoData />
        );
      }

      return null;
    },
  },
  {
    Header: "Trigger",
    accessor: "trigger",
    className: "medium-cell",
    meta: {
      ariaLabel: ({ original: profile }) =>
        `"${profile.title}" profile trigger`,
    },
    Cell: ({ row: { original: profile } }: CellProps<Profile>) => {
      if (isScriptProfile(profile)) {
        return getTriggerText(profile);
      }

      return null;
    },
  },
];

export const getRebootColumn = (): Column<Profile> => ({
  accessor: "next_run",
  Header: "Next restart",
  meta: {
    ariaLabel: ({ original: profile }) =>
      `"${profile.title}" profile next restart`,
  },
  Cell: ({ row: { original: profile } }: CellProps<Profile>) => {
    if (isRebootProfile(profile)) {
      return date(profile.next_run).utc().format(DISPLAY_DATE_TIME_FORMAT);
    }

    return null;
  },
});

export const getRemovalColumn = (): Column<Profile> => ({
  accessor: "days_without_exchange",
  Header: "Removal timeframe",
  meta: {
    ariaLabel: ({ original: profile }) =>
      `"${profile.title}" profile removal timeframe`,
  },
  Cell: ({ row: { original: profile } }: CellProps<Profile>) => {
    if (isRemovalProfile(profile)) {
      return `${profile.days_without_exchange} days`;
    }

    return null;
  },
});
