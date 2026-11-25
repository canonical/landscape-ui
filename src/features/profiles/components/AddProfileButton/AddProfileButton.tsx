import { Button } from "@canonical/react-ds-global";
import { type FC } from "react";
import { Tooltip } from "@/components/ui";
import useProfiles from "@/hooks/useProfiles";
import usePageParams from "@/hooks/usePageParams";

interface AddProfileButtonProps {
  readonly isInsideScriptHeader?: boolean;
  readonly hasActiveScripts?: boolean;
}

const AddProfileButton: FC<AddProfileButtonProps> = ({
  isInsideScriptHeader = false,
  hasActiveScripts,
}) => {
  const { createPageParamsSetter } = usePageParams();
  const { isProfileLimitReached } = useProfiles();

  const disabledReason =
    isInsideScriptHeader && hasActiveScripts === false
      ? "Add an active script before adding a script profile."
      : undefined;

  const openAddSidePanel = createPageParamsSetter({
    sidePath: ["add"],
    name: "",
  });

  const button = (
    <Button
      type="button"
      importance={isInsideScriptHeader ? "secondary" : "primary"}
      anticipation={isInsideScriptHeader ? undefined : "constructive"}
      icon="plus"
      onClick={openAddSidePanel}
      disabled={isProfileLimitReached || hasActiveScripts === false}
      aria-description={disabledReason}
    >
      Add profile
    </Button>
  );

  return disabledReason ? (
    <Tooltip
      message={disabledReason}
      preferredDirections={["inline-start", "block-start", "block-end"]}
    >
      {button}
    </Tooltip>
  ) : (
    button
  );
};

export default AddProfileButton;
