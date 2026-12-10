import SearchableSelect from "@/components/form/SearchableSelect";
import SidePanelFormButtons from "@/components/form/SidePanelFormButtons";
import Blocks from "@/components/layout/Blocks";
import useDebug from "@/hooks/useDebug";
import usePageParams from "@/hooks/usePageParams";
import { getFormikError } from "@/utils/formikErrors";
import { Form, Icon } from "@canonical/react-components";
import { useFormik } from "formik";
import { useMemo, useState, type FC } from "react";
import useNotify from "@/hooks/useNotify";
import type { SelectOption } from "@/types/SelectOption";
import type {
  Local,
  Publication,
  PublicationTarget,
} from "@canonical/landscape-openapi";
import {
  PublicationSettingsBlock,
  usePublishPublication,
  VALIDATION_SCHEMA_EXISTING,
} from "@/features/publications";
import ReadOnlyField from "@/components/form/ReadOnlyField";
import PublishRepositoryContentsBlock from "../PublishRepositoryContentsBlock";
import {
  useCancelOperation,
  useGetOperation,
  useCanCancelOperations,
} from "@/features/operations";
import classes from "./PublishRepositoryExistingForm.module.scss";

interface PublishRepositoryExistingFormProps {
  readonly repository: Local;
  readonly publications: Publication[];
  readonly publicationTargets: PublicationTarget[];
}

const PublishRepositoryExistingForm: FC<PublishRepositoryExistingFormProps> = ({
  repository,
  publications,
  publicationTargets,
}) => {
  const debug = useDebug();
  const { notify } = useNotify();
  const { popSidePathUntilClear, closeSidePanel } = usePageParams();
  const { publishPublication, isPublishingPublication } =
    usePublishPublication();
  const { cancelOperation } = useCancelOperation();
  const canCancelOperations = useCanCancelOperations();

  const [publication, setPublication] = useState<Publication | undefined>(
    publications[0],
  );
  const { operation, isGettingOperation } = useGetOperation(
    publication?.lastOperation ?? "",
  );
  const isInProgress = !!operation && !operation.done;

  const handleSubmit = async (values: { name: string }) => {
    try {
      if (isInProgress) {
        if (!canCancelOperations) return;

        try {
          await cancelOperation(operation.name);
        } catch {
          // Ignore cancelation failures and try to publish anyway
        }
      }
      await publishPublication({ name: values.name });

      closeSidePanel();

      notify.success({
        title: `You have marked ${repository.displayName} to be published`,
        message:
          "An activity has been queued to publish the selected publication to the designated target.",
      });
    } catch (error) {
      debug(error);
    }
  };

  const publicationOptions = useMemo<SelectOption[]>(
    () => [
      ...publications.map(({ displayName, name }) => ({
        label: displayName,
        value: name ?? "",
      })),
    ],
    [publications],
  );

  const formik = useFormik({
    initialValues: { name: publicationOptions[0]?.value || "" },
    onSubmit: handleSubmit,
    validationSchema: VALIDATION_SCHEMA_EXISTING,
    validateOnMount: true,
  });

  // This should never happen because this form is only enabled when there are
  // publications, but handling it reduces the cyclomatic complexity.
  if (!publication) {
    throw new Error("Selected publication not found");
  }

  const targetDisplayName = publicationTargets.find(
    ({ name }) => name === publication.publicationTarget,
  )?.displayName;

  const helpText = isGettingOperation ? (
    <span>
      <Icon
        name="spinner--muted"
        className={`${classes.loadingIcon} u-animation--spin`}
      />{" "}
      Checking publication status... please wait.
    </span>
  ) : undefined;

  const warning =
    canCancelOperations && isInProgress
      ? "This publication is already being published. If you proceed and this is not yet complete, the ongoing publication will be canceled and restarted."
      : undefined;

  const getErrors = () => {
    if (formik.touched.name && isInProgress && !canCancelOperations) {
      return "The selected publication is already being published. You must wait for this action to be completed to republish it.";
    }
    return getFormikError(formik, "name");
  };

  return (
    <Form onSubmit={formik.handleSubmit} noValidate>
      <Blocks>
        <Blocks.Item title="Details">
          <SearchableSelect
            label="Publication name"
            required
            formik={formik}
            name="name"
            options={publicationOptions}
            searchPlaceholder="Search publications"
            error={getErrors()}
            caution={warning}
            help={helpText}
            onValueChange={(value) => {
              setPublication(publications.find(({ name }) => name === value));
            }}
          />

          <ReadOnlyField
            label="Publication target"
            value={targetDisplayName ?? publication.publicationTarget}
            tooltipMessage="The publication target is defined by the publication."
          />

          <ReadOnlyField
            label="Signing GPG key"
            value={publication.gpgKey?.armor}
            tooltipMessage="The GPG key is defined by the publication."
          />
        </Blocks.Item>

        <PublishRepositoryContentsBlock repository={repository} />

        <PublicationSettingsBlock publication={publication} />
      </Blocks>

      <SidePanelFormButtons
        submitButtonLoading={formik.isSubmitting || isPublishingPublication}
        submitButtonDisabled={isGettingOperation}
        submitButtonText="Publish repository"
        onCancel={popSidePathUntilClear}
      />
    </Form>
  );
};

export default PublishRepositoryExistingForm;
