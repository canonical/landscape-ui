import TextConfirmationModal from "@/components/form/TextConfirmationModal";
import ListActions from "@/components/layout/ListActions";
import usePageParams from "@/hooks/usePageParams";
import type { Action } from "@/types/Action";
import type { FC } from "react";
import { useBoolean } from "usehooks-ts";
import { useArchiveScriptModal, useDeleteScriptModal } from "../../hooks";
import type { Script } from "../../types";

interface ScriptListActionsProps {
  readonly script: Script;
}

const ScriptListActions: FC<ScriptListActionsProps> = ({ script }) => {
  const { createPageParamsSetter } = usePageParams();

  const {
    value: archiveModalOpen,
    setTrue: openArchiveModal,
    setFalse: closeArchiveModal,
  } = useBoolean();

  const {
    value: deleteModalOpen,
    setTrue: openDeleteModal,
    setFalse: closeDeleteModal,
  } = useBoolean();

  const {
    archiveModalBody,
    archiveModalButtonLabel,
    archiveModalTitle,
    isArchivingScript,
    onConfirmArchive,
  } = useArchiveScriptModal({
    script,
    afterSuccess: closeArchiveModal,
  });

  const {
    deleteModalBody,
    deleteModalButtonLabel,
    deleteModalTitle,
    isRemoving,
    onConfirmDelete,
  } = useDeleteScriptModal({
    script,
    afterSuccess: closeDeleteModal,
  });

  const { is_executable, is_redactable, is_editable } = script;

  const openPanel = (segment: string) =>
    createPageParamsSetter({ sidePath: [segment], name: String(script.id) });

  const nondestructiveActions: Action[] = [
    {
      icon: "show",
      label: "View details",
      "aria-label": `View details for ${script.title} script`,
      onClick: openPanel("view"),
    },
  ];

  const destructiveActions: Action[] = [];

  if (script.status === "ACTIVE") {
    nondestructiveActions.push(
      {
        icon: "play",
        label: "Run script",
        "aria-label": `Run ${script.title} script`,
        onClick: openPanel("run"),
        disabled: !is_executable,
      },
      {
        icon: "edit",
        label: "Edit",
        "aria-label": `Edit ${script.title} script`,
        onClick: openPanel("edit"),
        disabled: !is_editable,
      },
    );

    destructiveActions.push({
      icon: "archive",
      label: "Archive",
      "aria-label": `Archive ${script.title} script`,
      onClick: openArchiveModal,
      disabled: !is_editable,
    });
  }

  if (script.status !== "REDACTED") {
    destructiveActions.push({
      icon: "delete",
      label: "Redact",
      "aria-label": `Redact ${script.title} script`,
      onClick: openDeleteModal,
      disabled: !is_redactable,
    });
  }

  return (
    <>
      <ListActions
        toggleAriaLabel={`${script.title} actions`}
        actions={nondestructiveActions}
        destructiveActions={destructiveActions}
      />

      <TextConfirmationModal
        isOpen={deleteModalOpen}
        confirmationText={`redact ${script.title}`}
        title={deleteModalTitle}
        confirmButtonLabel={deleteModalButtonLabel}
        confirmButtonAppearance="negative"
        confirmButtonDisabled={isRemoving}
        confirmButtonLoading={isRemoving}
        onConfirm={onConfirmDelete}
        close={closeDeleteModal}
      >
        {deleteModalBody}
      </TextConfirmationModal>

      <TextConfirmationModal
        isOpen={archiveModalOpen}
        confirmationText={`archive ${script.title}`}
        title={archiveModalTitle}
        confirmButtonLabel={archiveModalButtonLabel}
        confirmButtonAppearance="negative"
        confirmButtonDisabled={isArchivingScript}
        confirmButtonLoading={isArchivingScript}
        onConfirm={onConfirmArchive}
        close={closeArchiveModal}
      >
        {archiveModalBody}
      </TextConfirmationModal>
    </>
  );
};

export default ScriptListActions;
