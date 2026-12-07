import CodeEditor from "@/components/form/CodeEditor";
import SidePanelFormButtons from "@/components/form/SidePanelFormButtons";
import InfoItem from "@/components/layout/InfoItem";
import LoadingState from "@/components/layout/LoadingState";
import SidePanel from "@/components/layout/SidePanel";
import { DISPLAY_DATE_FORMAT } from "@/constants";
import usePageParams from "@/hooks/usePageParams";
import { Input } from "@canonical/react-components";
import date from "@/libs/date";
import type { FC } from "react";
import { useGetAutoinstallFile } from "../../api";
import {
  AUTOINSTALL_FILE_EXTENSION,
  AUTOINSTALL_FILE_LANGUAGE,
} from "../../constants";
import { removeAutoinstallFileExtension } from "../../helpers";
import AutoinstallFileSidePanelTitle from "../AutoinstallFileSidePanelTitle";
import classes from "./AutoinstallFileVersion.module.scss";

interface AutoinstallFileVersionProps {
  readonly onReturnToVersionHistory?: () => void;
}

const AutoinstallFileVersion: FC<AutoinstallFileVersionProps> = ({
  onReturnToVersionHistory,
}) => {
  const { name, version, setPageParams } = usePageParams();
  const id = Number(name);
  const versionNumber = Number(version);

  const { autoinstallFile, isAutoinstallFileLoading, autoinstallFileError } =
    useGetAutoinstallFile({ id, with_metadata: true });

  const {
    autoinstallFile: autoinstallFileVersion,
    isAutoinstallFileLoading: isAutoinstallFileVersionLoading,
    autoinstallFileError: autoinstallFileVersionError,
  } = useGetAutoinstallFile({ id, version: versionNumber });

  if (isAutoinstallFileLoading) {
    return <SidePanel.LoadingState />;
  }

  if (!autoinstallFile) {
    throw new Error(
      autoinstallFileError?.message ?? "Autoinstall file not found",
    );
  }

  const versionInfo = autoinstallFile.metadata.versions.find(
    (info) => info.version === versionNumber,
  );

  if (!versionInfo) {
    throw new Error(`Autoinstall file version "${version}" was not found`);
  }

  if (autoinstallFileVersionError) {
    throw autoinstallFileVersionError;
  }

  if (!isAutoinstallFileVersionLoading && !autoinstallFileVersion) {
    throw new Error(`Autoinstall file version "${version}" was not found`);
  }

  const goBack = () => {
    onReturnToVersionHistory?.();
    setPageParams({
      sidePath: ["view"],
    });
  };

  return (
    <>
      <SidePanel.Header>
        <AutoinstallFileSidePanelTitle
          file={autoinstallFile}
          version={versionInfo.version}
        />
      </SidePanel.Header>
      <SidePanel.Content>
        <div className={classes.inputContainer}>
          <Input
            wrapperClassName={classes.inputWrapper}
            type="text"
            label="File name"
            value={removeAutoinstallFileExtension(autoinstallFile.filename)}
            disabled
          />

          <span className={classes.inputDescription}>
            {AUTOINSTALL_FILE_EXTENSION}
          </span>
        </div>

        <InfoItem
          label="Date created"
          value={date(versionInfo.created_at).format(DISPLAY_DATE_FORMAT)}
        />

        {isAutoinstallFileVersionLoading ? (
          <LoadingState />
        ) : (
          <CodeEditor
            label="Code"
            value={autoinstallFileVersion?.contents}
            options={{ readOnly: true }}
            language={AUTOINSTALL_FILE_LANGUAGE}
          />
        )}

        <SidePanelFormButtons
          hasActionButtons={false}
          hasBackButton
          onBackButtonPress={goBack}
        />
      </SidePanel.Content>
    </>
  );
};

export default AutoinstallFileVersion;
