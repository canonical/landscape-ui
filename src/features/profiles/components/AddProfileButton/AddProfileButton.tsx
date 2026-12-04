import { Button, Icon } from "@canonical/react-components";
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

  const settings = isInsideScriptHeader
    ? { className: "u-no-margin--bottom" }
    : { appearance: "positive", light: true };

  const ARIASettings =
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
      appearance={settings.appearance}
      className={settings.className}
      onClick={openAddSidePanel}
      hasIcon
      disabled={isProfileLimitReached || hasActiveScripts === false}
      aria-description={ARIASettings}
    >
      <Icon name="plus" light={settings.light} />
      <span>Add profile</span>
    </Button>
  );

  return isInsideScriptHeader && hasActiveScripts === false ? (
    <Tooltip
      message="Add an active script before adding a script profile."
      preferredDirections={["inline-start", "block-start", "block-end"]}
    >
      {button}
    </Tooltip>
  ) : (
    button
  );
};

export default AddProfileButton;
