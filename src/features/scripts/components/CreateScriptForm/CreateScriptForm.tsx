import CodeEditor from "@/components/form/CodeEditor";
import SidePanelFormButtons from "@/components/form/SidePanelFormButtons";
import useAuth from "@/hooks/useAuth";
import useDebug from "@/hooks/useDebug";
import useNotify from "@/hooks/useNotify";
import useRoles from "@/hooks/useRoles";
import type { ApiError } from "@/types/api/ApiError";
import type { SelectOption } from "@/types/SelectOption";
import { getFormikError } from "@/utils/formikErrors";
import { Button, Form, Icon, Input, Select } from "@canonical/react-components";
import { isAxiosError } from "axios";
import { useFormik } from "formik";
import type { FormikHelpers } from "formik";
import type { FC } from "react";
import { useEffect, useRef, useState } from "react";
import { useCreateScript, useCreateScriptAttachment } from "../../api";
import { DEFAULT_SCRIPT } from "../../constants";
import {
  getCreateAttachmentsPromises,
  getCreateScriptParams,
  removeFileExtension,
} from "../../helpers";
import type { ScriptFormValues } from "../../types";
import ScriptFormAttachments from "../ScriptFormAttachments";
import { SCRIPT_FORM_INITIAL_VALUES } from "./constants";
import { getValidationSchema } from "./helpers";

interface CreateScriptFormProps {
  readonly onSuccess: () => void;
  readonly onCancel: () => void;
}

const CreateScriptForm: FC<CreateScriptFormProps> = ({
  onSuccess,
  onCancel,
}) => {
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

  const { isFeatureEnabled } = useAuth();
  const debug = useDebug();
  const { notify } = useNotify();
  const { getAccessGroupQuery } = useRoles();

  const { createScript } = useCreateScript();
  const { createScriptAttachment } = useCreateScriptAttachment();
  const { data: accessGroupsResults } = getAccessGroupQuery();

  const accessGroupsData = accessGroupsResults?.data ?? [];

  const accessGroupOptions: SelectOption[] = accessGroupsData.map(
    (accessGroup) => ({
      label: accessGroup.title,
      value: accessGroup.name,
    }),
  );

  const handleSubmit = async (
    values: ScriptFormValues,
    { setFieldError }: FormikHelpers<ScriptFormValues>,
  ) => {
    const newAttachments = Object.values(values.attachments).filter(
      (a) => a !== null,
    );
    try {
      const newScript = await createScript(getCreateScriptParams(values));
      if (newAttachments.length) {
        await Promise.all(
          await getCreateAttachmentsPromises({
            attachments: newAttachments,
            createScriptAttachment,
            script_id: newScript.data.id,
          }),
        );
      }
      onSuccess();

      notify.success({
        title: `You have successfully added ${values.title}`,
        message: "The script is now available to run or use in profiles.",
      });
    } catch (error) {
      // This overrides the error message to be a bit more detailed.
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
    initialValues: SCRIPT_FORM_INITIAL_VALUES,
    validationSchema: getValidationSchema(),
    onSubmit: handleSubmit,
  });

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
        data-testid="create-script-upload-input"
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

      <Select
        label="Access group"
        {...formik.getFieldProps("access_group")}
        options={accessGroupOptions}
        error={getFormikError(formik, "access_group")}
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
        initialAttachments={[]}
        onFileInputChange={(key) => async (e) =>
          formik.setFieldValue(
            `attachments.${key}`,
            e.target.files?.[0] ?? null,
          )
        }
      />

      <SidePanelFormButtons
        submitButtonText="Add script"
        submitButtonLoading={formik.isSubmitting}
        onCancel={onCancel}
      />
    </Form>
  );
};

export default CreateScriptForm;
