import { PageParamFilter, TableFilterChips } from "@/components/filter";
import HeaderWithSearch from "@/components/form/HeaderWithSearch";
import usePageParams from "@/hooks/usePageParams";
import { Button } from "@canonical/react-ds-global";
import type { FC } from "react";
import classes from "./ScriptsHeader.module.scss";
import { STATUS_OPTIONS } from "./constants";

const ScriptsHeader: FC = () => {
  const { createPageParamsSetter } = usePageParams();

  return (
    <>
      <HeaderWithSearch
        actions={
          <div className={classes.actions}>
            <PageParamFilter
              pageParamKey="status"
              options={STATUS_OPTIONS}
              label="Status"
            />
            <Button
              type="button"
              importance="secondary"
              icon="plus"
              onClick={createPageParamsSetter({ sidePath: ["add"], name: "" })}
            >
              Add script
            </Button>
          </div>
        }
      />
      <TableFilterChips
        filtersToDisplay={["status"]}
        statusOptions={STATUS_OPTIONS}
      />
    </>
  );
};

export default ScriptsHeader;
