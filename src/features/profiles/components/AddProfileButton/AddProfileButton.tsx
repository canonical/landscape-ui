import { Button, Icon, Tooltip } from "@canonical/react-components";
import { type FC } from "react";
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

  const settings = isInsideScriptHeader
    ? { className: "u-no-margin--bottom" }
    : { appearance: "positive", light: true };

  const openAddSidePanel = createPageParamsSetter({
    sidePath: ["add"],
    name: "",
  });

  const button = (
    <Button
      type="button"
      appearance={settings.appearance}
      className={settings.className}
      onClick={openAddSidePanel}
      hasIcon
      disabled={isProfileLimitReached || hasActiveScripts === false}
      aria-description={
        hasActiveScripts === false
          ? "Add an active script before adding a script profile."
          : undefined
      }
    >
      <Icon name="plus" light={settings.light} />
      <span>Add profile</span>
    </Button>
  );

  return hasActiveScripts === false ? (
    <Tooltip
      message="Add an active script before adding a script profile."
      position="top-center"
    >
      <span>{button}</span>
    </Tooltip>
  ) : (
    button
  );
};

export default AddProfileButton;
