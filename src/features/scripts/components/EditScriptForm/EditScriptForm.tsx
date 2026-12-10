import CodeEditor from "@/components/form/CodeEditor";
import SidePanelFormButtons from "@/components/form/SidePanelFormButtons";
import useAuth from "@/hooks/useAuth";
import useDebug from "@/hooks/useDebug";
import useNotify from "@/hooks/useNotify";
import usePageParams from "@/hooks/usePageParams";
import type { ApiError } from "@/types/api/ApiError";
import { getFormikError } from "@/utils/formikErrors";
import { Button, Form, Icon, Input } from "@canonical/react-components";
import { isAxiosError } from "axios";
import { useFormik } from "formik";
import type { FormikHelpers } from "formik";
import type { FC } from "react";
import { useEffect, useRef, useState } from "react";
import { useBoolean } from "usehooks-ts";
import {
  useCreateScriptAttachment,
  useEditScript,
  useRemoveScriptAttachment,
} from "../../api";
import { DEFAULT_SCRIPT } from "../../constants";
import {
  getCreateAttachmentsPromises,
  getEditScriptParams,
} from "../../helpers";
import type { Script, ScriptFormValues } from "../../types";
import EditScriptConfirmationModal from "../EditScriptConfirmationModal";
import ScriptFormAttachments from "../ScriptFormAttachments";
import {
  getInitialValues,
  getValidationSchema,
  removeFileExtension,
} from "./helpers";

interface EditScriptFormProps {
  readonly script: Script;
}

const EditScriptForm: FC<EditScriptFormProps> = ({ script }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [titleFocusRequest, setTitleFocusRequest] = useState(0);

  useEffect(() => {
    if (titleFocusRequest > 0) {
      formRef.current
        ?.querySelector<HTMLInputElement>('input[name="title"]')
        ?.focus();
    }
  }, [titleFocusRequest]);
  const {
    value: showConfirmationModal,
    setTrue: showModal,
    setFalse: closeModal,
  } = useBoolean();

  const { sidePath, popSidePath, popSidePathUntilClear, closeSidePanel } =
    usePageParams();
  const { isFeatureEnabled } = useAuth();
  const debug = useDebug();
  const { notify } = useNotify();

  const { createScriptAttachment } = useCreateScriptAttachment();
  const { removeScriptAttachment } = useRemoveScriptAttachment();
  const { editScript, isEditing } = useEditScript();

  const handleSubmit = async (
    values: ScriptFormValues,
    { setFieldError }: FormikHelpers<ScriptFormValues>,
  ) => {
    try {
      const newAttachments = Object.values(values.attachments).filter(
        (a) => a !== null,
      );
      const promises: Promise<unknown>[] = [
        editScript(getEditScriptParams({ scriptId: script.id, values })),
      ];
      if (values.attachmentsToRemove.length) {
        for (const filename of values.attachmentsToRemove) {
          promises.push(
            removeScriptAttachment({ script_id: script.id, filename }),
          );
        }
      }
      if (newAttachments.length) {
        promises.push(
          ...(await getCreateAttachmentsPromises({
            attachments: newAttachments,
            createScriptAttachment,
            script_id: script.id,
          })),
        );
      }
      await Promise.all(promises);

      closeModal();
      closeSidePanel();

      notify.success({
        title: `You have successfully submitted a new version of ${script.title}`,
        message:
          "All its associated profiles will now be run using this new version.",
      });
    } catch (error) {
      closeModal();

      if (isAxiosError<ApiError>(error) && error.response?.data) {
        const { error: errorCode } = error.response.data;
        const isDuplicateTitleError = errorCode === "DuplicateScript";

        if (isDuplicateTitleError) {
          setFieldError(
            "title",
            isFeatureEnabled("script-profiles")
              ? "Title already used by an active, archived, or redacted script."
              : "Title already used by an active or archived script.",
          );
          setTitleFocusRequest((count) => count + 1);
          return;
        }
      }

      debug(error);
    }
  };

  const formik = useFormik<ScriptFormValues>({
    initialValues: getInitialValues(script),
    validationSchema: getValidationSchema(),
    onSubmit: handleSubmit,
  });

  const requestSubmit = async () => {
    const errors = await formik.validateForm();

    if (Object.keys(errors).length) {
      await formik.setTouched({ title: true, code: true }, false);
      return;
    }

    showModal();
  };

  const handleInputChange = async ({
    target: { files },
  }: React.ChangeEvent<HTMLInputElement>) => {
    const file = files?.[0];

    if (!file) {
      return;
    }

    const contentsPromise = formik.setFieldValue("code", await file.text());
    if (formik.values.title) {
      await contentsPromise;
      return;
    }
    await Promise.all([
      formik.setFieldValue("title", removeFileExtension(file.name)),
      contentsPromise,
    ]);
  };

  const handleEditorChange = async (value?: string) => {
    await formik.setFieldValue("code", value);
  };

  const clickFileInput = () => inputRef.current?.click();

  return (
    <Form ref={formRef} onSubmit={formik.handleSubmit} noValidate>
      <Input
        type="text"
        label="Title"
        required
        {...formik.getFieldProps("title")}
        error={getFormikError(formik, "title")}
      />

      <input
        ref={inputRef}
        className="u-hide"
        type="file"
        data-testid="edit-script-upload-input"
        onChange={handleInputChange}
      />

      <CodeEditor
        label="Code"
        value={formik.values.code}
        onChange={handleEditorChange}
        error={getFormikError(formik, "code")}
        required
        defaultValue={DEFAULT_SCRIPT}
        headerContent={
          <Button
            className="u-no-margin--bottom"
            appearance="base"
            hasIcon
            onClick={clickFileInput}
            type="button"
          >
            <Icon name="upload" />
            <span>Populate from file</span>
          </Button>
        }
      />

      <>
        <p className="u-margin--bottom">
          <strong>List of attachments</strong>
        </p>
        <p className="u-text--muted u-margin--bottom">
          Attachments that will be sent along with the script. You can attach up
          to 5 files, for a maximum of 1.00MB. Filenames must be unique. On the
          client, the attachments will be placed in the directory whose name is
          accessible through the environment variable LANDSCAPE_ATTACHMENTS.
          They&apos;ll be deleted once the script has been run.
        </p>
      </>

      <ScriptFormAttachments
        attachments={formik.values.attachments}
        attachmentsToRemove={formik.values.attachmentsToRemove}
        getFileInputError={(key) =>
          getFormikError(formik, ["attachments", key])
        }
        initialAttachments={script.attachments}
        onFileInputChange={(key) => async (e) =>
          formik.setFieldValue(
            `attachments.${key}`,
            e.target.files?.[0] ?? null,
          )
        }
        onInitialAttachmentDelete={async (filename) =>
          formik.setFieldValue("attachmentsToRemove", [
            ...formik.values.attachmentsToRemove,
            filename,
          ])
        }
        scriptId={script.id}
      />

      <SidePanelFormButtons
        onSubmit={requestSubmit}
        hasBackButton={sidePath.length > 1}
        onBackButtonPress={popSidePath}
        onCancel={popSidePathUntilClear}
        submitButtonText="Submit new version"
      />

      {showConfirmationModal && (
        <EditScriptConfirmationModal
          script={script}
          onConfirm={formik.handleSubmit}
          confirmButtonLabel="Submit new version"
          isConfirming={isEditing}
          onClose={closeModal}
        />
      )}
    </Form>
  );
};

export default EditScriptForm;
