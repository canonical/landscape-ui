import CodeEditor from "@/components/form/CodeEditor";
import { DeliveryBlock } from "@/components/form/DeliveryScheduling";
import MultiSelectField from "@/components/form/MultiSelectField";
import SidePanelFormButtons from "@/components/form/SidePanelFormButtons";
import LoadingState from "@/components/layout/LoadingState";
import { getFeatures, useGetInstances } from "@/features/instances";
import { useGetTags } from "@/features/tags";
import useDebug from "@/hooks/useDebug";
import useNotify from "@/hooks/useNotify";
import usePageParams from "@/hooks/usePageParams";
import type { Instance } from "@/types/Instance";
import { getFormikError } from "@/utils/formikErrors";
import type { MultiSelectItem } from "@canonical/react-components";
import {
  Col,
  ConfirmationModal,
  Form,
  Input,
  Row,
} from "@canonical/react-components";
import { useFormik } from "formik";
import date from "@/libs/date";
import { type FC, useState } from "react";
import { useBoolean } from "usehooks-ts";
import { useEditScript, useRunScript } from "../../api";
import { getCode, getEncodedCode } from "../../helpers";
import type { Script } from "../../types";
import EditScriptConfirmationModal from "../EditScriptConfirmationModal";
import RunScriptFormInstanceList from "../RunScriptFormInstanceList";
import UnreportedOsWarning from "../UnreportedOsWarning";
import {
  INITIAL_VALUES,
  INSTANCE_OPTIONS_LIMIT,
  NO_TAGGED_FEATURED_INSTANCES_WARNING_MESSAGE,
  TAGGED_INSTANCES_PREVIEW_LIMIT,
  VALIDATION_SCHEMA,
} from "./constants";
import classes from "./RunScriptForm.module.scss";
import type { FormProps } from "./types";
import { pluralize } from "@/utils/_helpers";

interface RunScriptFormProps {
  readonly script: Script;
  readonly submittedCode?: string;
}

const MULTIPLE_INSTANCES_OS_WARNING_TITLE =
  "Operating system not reported on one or more selected instances";

const canTargetWithScript = (instance: Instance) =>
  !instance.distribution_info || getFeatures(instance).scripts;

const RunScriptForm: FC<RunScriptFormProps> = ({ script, submittedCode }) => {
  const {
    value: isRunConfirmVisible,
    setTrue: showRunConfirm,
    setFalse: hideRunConfirm,
  } = useBoolean();

  const {
    value: isEditConfirmVisible,
    setTrue: showEditConfirm,
    setFalse: hideEditConfirm,
  } = useBoolean();

  const debug = useDebug();
  const { notify } = useNotify();
  const { sidePath, popSidePath, popSidePathUntilClear, closeSidePanel } =
    usePageParams();

  const { runScript } = useRunScript();
  const { editScript } = useEditScript();
  const [isTagDropdownOpen, setIsTagDropdownOpen] = useState(false);
  const [hasClosedTagDropdown, setHasClosedTagDropdown] = useState(false);

  const originalCode =
    submittedCode ??
    getCode({
      code: script.code,
      interpreter: script.interpreter,
    });

  const submitRun = async (values: FormProps) => {
    const valuesToSubmit = {
      query:
        values.queryType === "ids"
          ? `id:${values.instanceIds.join(" OR id:")}`
          : `tag:${values.tags.join(" OR tag:")}`,
      script_id: script.id,
      username: values.username,
      time_limit: Number(values.time_limit),
      deliver_after: values.deliver_immediately
        ? undefined
        : date(values.deliver_after)
            .toISOString()
            ?.replace(/\.\d+(?=Z$)/, ""),
    };

    if (!values.deliver_immediately) {
      valuesToSubmit.deliver_after = date(values.deliver_after)
        .toISOString()
        ?.replace(/\.\d+(?=Z$)/, "");
    }

    try {
      if (values.code !== originalCode) {
        await editScript({
          script_id: script.id,
          code: getEncodedCode(values.code),
        });
      }

      await runScript(valuesToSubmit);

      closeSidePanel();

      notify.success({
        message: `"${script.title}" script queued to execute successfully`,
        title: "Script execution queued",
      });
    } catch (error) {
      debug(error);
    }
  };

  const handleSubmit = async (values: FormProps) => {
    if (values.code !== originalCode) {
      showEditConfirm();
      return;
    }

    if (values.queryType === "tags") {
      showRunConfirm();
      return;
    }

    await submitRun(values);
  };

  const formik = useFormik({
    initialValues: { ...INITIAL_VALUES, code: originalCode },
    onSubmit: handleSubmit,
    validateOnMount: true,
    validationSchema: VALIDATION_SCHEMA,
  });

  const codeChanged = formik.values.code !== originalCode;

  const { tags, isGettingTags } = useGetTags();

  // NOT distribution:windows also drops instances with a NULL distribution.
  const accessGroupQuery = `access-group-recursive:${script.access_group}`;

  const { instancesCount, isGettingInstances: isGettingInstancesCount } =
    useGetInstances(
      { query: accessGroupQuery, limit: 1 },
      { listenToUrlParams: false },
    );

  // The full list only feeds the "Instance names" picker, so it is fetched
  // once that mode is selected.
  const { instances, isGettingInstances } = useGetInstances(
    { query: accessGroupQuery, limit: INSTANCE_OPTIONS_LIMIT },
    { listenToUrlParams: false },
    { enabled: formik.values.queryType === "ids" },
  );

  const {
    instances: taggedInstances,
    instancesCount: taggedInstancesCount,
    isGettingInstances: isGettingTaggedInstances,
    instancesError: taggedInstancesError,
  } = useGetInstances(
    {
      query: `${accessGroupQuery} ${formik.values.tags.map((tag) => `tag:${tag}`).join(" OR ")}`,
      limit: TAGGED_INSTANCES_PREVIEW_LIMIT,
    },
    { listenToUrlParams: false },
    {
      enabled: !!formik.values.tags.length,
    },
  );

  const tagOptions: MultiSelectItem[] =
    tags.map((tag) => ({
      label: tag,
      value: tag,
    })) ?? [];

  const eligibleInstances = instances.filter(canTargetWithScript);
  const instanceOptions = eligibleInstances.map(({ title, id }) => ({
    label: title,
    value: id,
  }));
  const selectedInstanceOptions = instanceOptions.filter(({ value }) =>
    formik.values.instanceIds.includes(value),
  );
  const hasSelectedInstanceWithUnreportedOs = eligibleInstances.some(
    ({ id, distribution_info }) =>
      !distribution_info && formik.values.instanceIds.includes(id),
  );

  const eligibleTaggedInstances = taggedInstances.filter(canTargetWithScript);
  const hasTaggedInstanceWithUnreportedOs = eligibleTaggedInstances.some(
    ({ distribution_info }) => !distribution_info,
  );

  const isTaggedInstancesPreviewPartial =
    taggedInstancesCount !== undefined &&
    taggedInstancesCount > taggedInstances.length;

  const isInstanceOptionsListPartial =
    instancesCount !== undefined && instancesCount > INSTANCE_OPTIONS_LIMIT;

  const noTaggedInstancesMessage = isTaggedInstancesPreviewPartial
    ? "None of the instances in the preview can run scripts. Other instances may match the selected tags."
    : NO_TAGGED_FEATURED_INSTANCES_WARNING_MESSAGE;

  const shouldShowNoTaggedInstancesWarning =
    hasClosedTagDropdown &&
    !isTagDropdownOpen &&
    formik.values.queryType === "tags" &&
    formik.values.tags.length > 0 &&
    !isGettingTaggedInstances &&
    !taggedInstancesError &&
    !eligibleTaggedInstances.length;

  const proceedWithRun = () => {
    if (formik.values.queryType === "tags") {
      showRunConfirm();
    } else {
      submitRun(formik.values);
    }
  };

  if (isGettingTags || isGettingInstancesCount) {
    return <LoadingState />;
  }

  if (taggedInstancesError) {
    debug(taggedInstancesError);
  }

  return (
    <>
      <Form onSubmit={formik.handleSubmit} noValidate>
        <p className="u-no-margin--bottom">* Select instances by:</p>
        <div className="is-required">
          <div>
            <div className={classes.radioGroup}>
              <Input
                type="radio"
                label="Tags"
                {...formik.getFieldProps("queryType")}
                onChange={async (event) => {
                  formik.getFieldProps("queryType").onChange(event);

                  await Promise.all([
                    formik.setFieldValue("tags", []),
                    formik.setFieldTouched("tags", false),

                    formik.setFieldValue("instanceIds", []),
                    formik.setFieldTouched("instanceIds", false),
                  ]);

                  setIsTagDropdownOpen(false);
                  setHasClosedTagDropdown(false);
                }}
                value="tags"
                checked={formik.values.queryType === "tags"}
              />

              <Input
                type="radio"
                label="Instance names"
                {...formik.getFieldProps("queryType")}
                value="ids"
                checked={formik.values.queryType === "ids"}
                disabled={!instancesCount}
                help={
                  !instancesCount &&
                  "There are no available instances in this script's access group."
                }
              />
            </div>
            <div className={classes.instanceSelectionContainer}>
              {formik.values.queryType === "tags" && (
                <MultiSelectField
                  placeholder="Select tags"
                  variant="condensed"
                  label="Tags"
                  labelClassName="u-off-screen"
                  required
                  {...formik.getFieldProps("tags")}
                  items={tagOptions}
                  selectedItems={tagOptions.filter(({ value }) =>
                    formik.values.tags.includes(value as string),
                  )}
                  onItemsUpdate={async (items) => {
                    formik.setFieldValue(
                      "tags",
                      items.map(({ value }) => value),
                    );
                  }}
                  onOpen={() => {
                    setIsTagDropdownOpen(true);
                  }}
                  onClose={() => {
                    setIsTagDropdownOpen(false);
                    setHasClosedTagDropdown(true);
                    formik.setFieldTouched("tags", true, false);
                  }}
                  error={getFormikError(formik, "tags")}
                  warning={
                    shouldShowNoTaggedInstancesWarning &&
                    noTaggedInstancesMessage
                  }
                />
              )}

              {formik.values.queryType === "ids" && isGettingInstances && (
                <LoadingState />
              )}

              {formik.values.queryType === "ids" && !isGettingInstances && (
                <MultiSelectField
                  placeholder="Select instances"
                  variant="condensed"
                  label="Instances"
                  labelClassName="u-off-screen"
                  required
                  {...formik.getFieldProps("instanceIds")}
                  items={instanceOptions}
                  selectedItems={selectedInstanceOptions}
                  onItemsUpdate={async (items) => {
                    formik.setFieldValue(
                      "instanceIds",
                      items.map(({ value }) => value),
                    );

                    formik.setFieldTouched("instanceIds", true, false);
                  }}
                  error={getFormikError(formik, "instanceIds")}
                  help={
                    isInstanceOptionsListPartial
                      ? `Showing eligible instances from the first ${INSTANCE_OPTIONS_LIMIT.toLocaleString()} of the ${pluralize(instancesCount, ["instance"], "exact")} in this script's access group. Use tags to target other instances.`
                      : !instanceOptions.length &&
                        "There are no eligible instances in this script's access group."
                  }
                />
              )}
              {formik.values.queryType === "ids" &&
                hasSelectedInstanceWithUnreportedOs && (
                  <UnreportedOsWarning
                    title={
                      selectedInstanceOptions.length > 1
                        ? MULTIPLE_INSTANCES_OS_WARNING_TITLE
                        : undefined
                    }
                  />
                )}
            </div>
          </div>
        </div>

        <Row className="u-no-padding--left u-no-padding--right">
          <Col size={6}>
            <Input
              type="text"
              label="Run as user"
              autoComplete="off"
              required
              {...formik.getFieldProps("username")}
              error={getFormikError(formik, "username")}
            />
          </Col>
          <Col size={6}>
            <Input
              type="text"
              label="Time limit (seconds)"
              autoComplete="off"
              required
              {...formik.getFieldProps("time_limit")}
              error={getFormikError(formik, "time_limit")}
            />
          </Col>
        </Row>

        <CodeEditor
          label="Script code"
          value={formik.values.code}
          onChange={async (value) => {
            await formik.setFieldValue("code", value ?? "");
          }}
          error={getFormikError(formik, "code")}
          required
        />

        <DeliveryBlock formik={formik} />

        <SidePanelFormButtons
          submitButtonLoading={formik.isSubmitting}
          onBackButtonPress={popSidePath}
          hasBackButton={sidePath.length > 1}
          onCancel={popSidePathUntilClear}
          submitButtonText={codeChanged ? "Save and run" : "Run script"}
          onSubmit={formik.submitForm}
        />
      </Form>

      {isEditConfirmVisible && (
        <EditScriptConfirmationModal
          script={script}
          confirmButtonLabel="Submit and run"
          isConfirming={formik.isSubmitting}
          onConfirm={() => {
            hideEditConfirm();
            proceedWithRun();
          }}
          onClose={hideEditConfirm}
        />
      )}

      {isRunConfirmVisible && eligibleTaggedInstances.length === 0 && (
        <ConfirmationModal
          renderInPortal
          confirmButtonLabel="OK"
          confirmButtonAppearance="positive"
          onConfirm={hideRunConfirm}
          cancelButtonProps={{ style: { display: "none" } }}
          title={
            isTaggedInstancesPreviewPartial
              ? "No eligible instances in the preview"
              : "No instances to run script on"
          }
          close={hideRunConfirm}
        >
          <p className="u-margin--bottom">
            {noTaggedInstancesMessage} Select different tags and try again.
          </p>
        </ConfirmationModal>
      )}

      {isRunConfirmVisible && eligibleTaggedInstances.length > 0 && (
        <ConfirmationModal
          renderInPortal
          title={`Run "${script.title}" script on ${formik.values.tags.length > 1 ? `${formik.values.tags.length} tags` : `${formik.values.tags[0]} tag`}`}
          confirmButtonLabel="Run script"
          onConfirm={() => {
            hideRunConfirm();
            submitRun(formik.values);
          }}
          confirmButtonDisabled={
            formik.isSubmitting ||
            !!taggedInstancesError ||
            isGettingTaggedInstances
          }
          confirmButtonLoading={isGettingTaggedInstances}
          close={hideRunConfirm}
          confirmButtonAppearance="positive"
        >
          {isTaggedInstancesPreviewPartial ? (
            <p className="u-margin--bottom">
              The selected {pluralize(formik.values.tags.length, ["tag"])}{" "}
              {formik.values.tags.length > 1 ? "match" : "matches"}{" "}
              {pluralize(taggedInstancesCount, ["instance"], "exact")}. The
              preview shows{" "}
              {pluralize(
                eligibleTaggedInstances.length,
                ["eligible instance"],
                "exact",
              )}
              .
            </p>
          ) : (
            <p className="u-margin--bottom">
              The following eligible instances are associated with the selected{" "}
              {pluralize(formik.values.tags.length, ["tag"])}.
            </p>
          )}
          <p className="u-margin--bottom">
            Running by tag targets all matching instances, not just those shown
            here.
          </p>
          {hasTaggedInstanceWithUnreportedOs && (
            <UnreportedOsWarning
              title={
                (taggedInstancesCount ?? taggedInstances.length) > 1
                  ? MULTIPLE_INSTANCES_OS_WARNING_TITLE
                  : undefined
              }
            />
          )}
          <RunScriptFormInstanceList
            instances={eligibleTaggedInstances}
            tags={formik.values.tags}
          />
        </ConfirmationModal>
      )}
    </>
  );
};

export default RunScriptForm;
