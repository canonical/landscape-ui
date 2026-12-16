import { Icon } from "@canonical/react-components";
import type { FC } from "react";
import classes from "./UsnPackagesError.module.scss";

const UsnPackagesError: FC = () => (
  <span className={classes.error}>
    <Icon name="error" />
    Could not load the affected packages.
  </span>
);

export default UsnPackagesError;
