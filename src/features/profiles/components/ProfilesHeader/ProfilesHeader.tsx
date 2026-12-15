import type { FC } from "react";
import HeaderWithSearch from "@/components/form/HeaderWithSearch";
import { PageParamFilter, TableFilterChips } from "@/components/filter";
import PassRateFilter from "@/components/filter/PassRateFilter";
import type { FilterKey } from "@/components/filter/TableFilterChips/types";
import classes from "./ProfilesHeader.module.scss";
import { STATUS_OPTIONS } from "./constants";
import { canArchiveProfile, ProfileTypes } from "../../helpers";
import AddProfileButton from "../AddProfileButton";

interface ProfilesHeaderProps {
  readonly type: ProfileTypes;
  readonly hasActiveScripts?: boolean;
}

const ProfilesHeader: FC<ProfilesHeaderProps> = ({
  type,
  hasActiveScripts,
}) => {
  const hasFilters = canArchiveProfile(type);

  const getFilters = (): FilterKey[] => {
    switch (type) {
      case ProfileTypes.script:
        return ["status"];
      case ProfileTypes.usg:
        return ["status", "passRateFrom", "passRateTo"];
      default:
        return [];
    }
  };

  const getActionsClass = () => {
    switch (type) {
      case ProfileTypes.script:
        return classes.actions;
      case ProfileTypes.usg:
        return classes.filters;
      default:
        return undefined;
    }
  };

  return (
    <>
      <HeaderWithSearch
        actions={
          <div className={getActionsClass()}>
            {hasFilters && (
              <>
                <PageParamFilter
                  pageParamKey="status"
                  label="Status"
                  options={STATUS_OPTIONS}
                />
                {type === ProfileTypes.script ? (
                  <AddProfileButton
                    isInsideScriptHeader={true}
                    hasActiveScripts={hasActiveScripts}
                  />
                ) : (
                  <PassRateFilter />
                )}
              </>
            )}
          </div>
        }
      />
      {hasFilters && (
        <TableFilterChips
          filtersToDisplay={getFilters()}
          statusOptions={STATUS_OPTIONS}
        />
      )}
    </>
  );
};

export default ProfilesHeader;
