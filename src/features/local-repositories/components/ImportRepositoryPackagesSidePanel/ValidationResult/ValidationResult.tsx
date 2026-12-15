import type { FC } from "react";
import { Notification } from "@canonical/react-components";
import LocalRepositoryPackagesList from "../../LocalRepositoryPackagesList";
import type { PackagesValidationState } from "../../../types";

interface ValidationResultProps {
  readonly validationTask: PackagesValidationState;
}

const ValidationResult: FC<ValidationResultProps> = ({ validationTask }) => {
  const { error, count, response } = validationTask;

  if (error) {
    if (error.code === 4) {
      return (
        <Notification
          severity="caution"
          title="Fetching packages timed out"
          borderless
        >
          <span>
            You can still proceed to import packages, although this process may
            fail if we can&apos;t fetch the packages from the source provided.
          </span>
        </Notification>
      );
    }

    /* For informative validation errors we only need the first stackEntries line */
    return (
      <Notification
        severity="negative"
        title="Could not fetch packages"
        borderless
      >
        <span>{error.details[0]?.stackEntries?.[0] ?? error.message}</span>
      </Notification>
    );
  }

  if (!count) {
    return (
      <Notification
        severity="negative"
        title="No packages available from the URL provided"
        borderless
      />
    );
  }

  return (
    <>
      {count > 100 && (
        <Notification
          severity="caution"
          title={`Only the first 100 packages of ${count} are displayed`}
          borderless
        >
          <span>
            If you proceed with the import, all {count} packages will be
            imported.
          </span>
        </Notification>
      )}
      <LocalRepositoryPackagesList
        packages={response}
        header="Packages to import"
      />
    </>
  );
};

export default ValidationResult;
