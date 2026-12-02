import SidePanelFormButtons from "@/components/form/SidePanelFormButtons";
import InfoItem from "@/components/layout/InfoItem";
import SidePanel from "@/components/layout/SidePanel";
import {
  CodeSnippet,
  ConfirmationModal,
  Form,
} from "@canonical/react-components";
import { useState, type FC } from "react";
import {
  useEditScript,
  useGetPageScript,
  useGetScriptVersion,
} from "../../api";
import type { ScriptFormValues } from "../../types";
import useDebug from "@/hooks/useDebug";
import usePageParams from "@/hooks/usePageParams";
import { getAuthorInfo, getCode, getEditScriptParams } from "../../helpers";

interface ScriptVersionHistoryDetailsProps {
  readonly onReturnToVersionHistory?: () => void;
}

const ScriptVersionHistoryDetails: FC<ScriptVersionHistoryDetailsProps> = ({
  onReturnToVersionHistory,
}) => {
  const [modalOpen, setModalOpen] = useState(false);

  const debug = useDebug();

  const {
    name,
    version: versionParam,
    sidePath,
    setPageParams,
    popSidePathUntilClear,
  } = usePageParams();

  const { script } = useGetPageScript();

  const { version, isVersionLoading, versionError } = useGetScriptVersion(
    { scriptId: Number(name), versionId: Number(versionParam) },
    { enabled: !!name && !!versionParam },
  );

  const { editScript, isEditing } = useEditScript();

  if (versionError) {
    throw versionError;
  }

  if (!versionParam) {
    throw new Error("Script version not specified");
  }

  if (!script || isVersionLoading) {
    return <SidePanel.LoadingState />;
  }

  if (!version) {
    throw new Error("Script version not found");
  }

  const goBack = () => {
    onReturnToVersionHistory?.();
    setPageParams({
      sidePath: sidePath.slice(0, -1),
    });
  };

  const handleOpenModal = () => {
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    setModalOpen(false);
  };

  const code = getCode({
    code: version.code,
    interpreter: version.interpreter,
  });

  const handleSubmit = async () => {
    try {
      const values = {
        code,
        title: version.title,
      } as ScriptFormValues;

      const params = getEditScriptParams({
        scriptId: script.id,
        values: values,
      });

      await editScript(params);

      goBack();
    } catch (error) {
      setModalOpen(false);
      debug(error);
    }
  };

  return (
    <>
      <SidePanel.Header>{version.title}</SidePanel.Header>
      <SidePanel.Content>
        <Form noValidate onSubmit={handleSubmit}>
          <InfoItem
            label="author"
            value={getAuthorInfo({
              author: version.created_by.name,
              date: version.created_at,
            })}
          />

          <CodeSnippet
            blocks={[
              {
                title: "Code",
                code: code,
                wrapLines: true,
                appearance: "numbered",
              },
            ]}
          />

          <SidePanelFormButtons
            hasActionButtons={script.status !== "ARCHIVED"}
            submitButtonAppearance="secondary"
            submitButtonText="Use as new version"
            onSubmit={handleOpenModal}
            onCancel={popSidePathUntilClear}
            hasBackButton
            onBackButtonPress={goBack}
          />

          {modalOpen && (
            <ConfirmationModal
              title={`Submit new version of ${version.title}`}
              confirmButtonLabel="Submit new version"
              close={handleCloseModal}
              confirmButtonAppearance="positive"
              confirmButtonLoading={isEditing}
              confirmButtonDisabled={isEditing}
              onConfirm={handleSubmit}
              confirmButtonProps={{
                type: "button",
              }}
              cancelButtonProps={{
                type: "button",
              }}
              renderInPortal
            >
              <p className="u-margin--bottom">
                All future script runs will be done using the latest version of
                the code.
              </p>
            </ConfirmationModal>
          )}
        </Form>
      </SidePanel.Content>
    </>
  );
};

export default ScriptVersionHistoryDetails;
