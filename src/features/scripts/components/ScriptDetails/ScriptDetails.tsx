import TextConfirmationModal from "@/components/form/TextConfirmationModal";
import LoadingState from "@/components/layout/LoadingState";
import SidePanel from "@/components/layout/SidePanel";
import { DISPLAY_DATE_TIME_FORMAT } from "@/constants";
import usePageParams from "@/hooks/usePageParams";
import { Button, Icon, ICONS, Notification } from "@canonical/react-components";
import date from "@/libs/date";
import type { FC } from "react";
import { lazy, Suspense } from "react";
import { useGetPageScript } from "../../api";
import { useArchiveScriptModal, useDeleteScriptModal } from "../../hooks";
import type { ScriptTabId } from "../../types";
import { useBoolean } from "usehooks-ts";

const ScriptDetailsTabs = lazy(async () => import("../ScriptDetailsTabs"));

interface ScriptDetailsProps {
  readonly initialTabId?: ScriptTabId;
}

const ScriptDetails: FC<ScriptDetailsProps> = ({ initialTabId }) => {
  const {
    setTrue: openModal,
    setFalse: closeModal,
    value: modalOpen,
  } = useBoolean();

  const {
    value: deleteModalOpen,
    setTrue: openDeleteModal,
    setFalse: closeDeleteModal,
  } = useBoolean();

  const { createSidePathPusher } = usePageParams();

  const { script } = useGetPageScript();

  const {
    archiveModalBody,
    archiveModalButtonLabel,
    archiveModalTitle,
    isArchivingScript,
    onConfirmArchive,
  } = useArchiveScriptModal({
    script: script ?? null,
    afterSuccess: closeModal,
  });

  const {
    deleteModalBody,
    deleteModalButtonLabel,
    deleteModalTitle,
    isRemoving,
    onConfirmDelete,
  } = useDeleteScriptModal({
    script: script ?? null,
    afterSuccess: closeDeleteModal,
  });

  if (!script) {
    return <SidePanel.LoadingState />;
  }

  if (script.status === "REDACTED") {
    return (
      <>
        <SidePanel.Header>{script.title}</SidePanel.Header>
        <SidePanel.Content>
          <Notification severity="caution" className="u-no-margin">
            <b>Script redacted:</b> The script was redacted by{" "}
            {script.last_edited_by.name} on{" "}
            {date(script.last_edited_at).format(DISPLAY_DATE_TIME_FORMAT)}
          </Notification>
        </SidePanel.Content>
      </>
    );
  }

  return (
    <>
      <SidePanel.Header>{script.title}</SidePanel.Header>
      <SidePanel.Content>
        {script.status === "ARCHIVED" ? (
          <Notification severity="caution">
            <b>Script archived:</b> The script was archived by{" "}
            {script.last_edited_by.name} on{" "}
            {date(script.last_edited_at).format(DISPLAY_DATE_TIME_FORMAT)}
          </Notification>
        ) : null}

        {script.status === "ACTIVE" && (
          <div className="p-segmented-control">
            <div className="p-segmented-control__list">
              <Button
                type="button"
                className="p-segmented-control__button"
                onClick={createSidePathPusher("edit")}
                hasIcon
                disabled={!script.is_editable}
              >
                <Icon name="edit" />
                <span>Edit</span>
              </Button>

              <Button
                type="button"
                className="p-segmented-control__button"
                onClick={createSidePathPusher("run")}
                hasIcon
                disabled={!script.is_executable}
              >
                <Icon name="play" />
                <span>Run</span>
              </Button>

              <Button
                className="p-segmented-control__button"
                type="button"
                onClick={openModal}
                hasIcon
                aria-label={`Archive ${script.title}`}
                disabled={!script.is_editable}
              >
                <Icon name="archive--negative" />
                <span className="u-text--negative">Archive</span>
              </Button>

              <Button
                className="p-segmented-control__button"
                type="button"
                onClick={openDeleteModal}
                hasIcon
                aria-label={`Redact ${script.title}`}
                disabled={!script.is_redactable}
              >
                <Icon name={`${ICONS.delete}--negative`} />
                <span className="u-text--negative">Redact</span>
              </Button>
            </div>
          </div>
        )}

        <Suspense fallback={<LoadingState />}>
          <ScriptDetailsTabs script={script} initialTabId={initialTabId} />
        </Suspense>
      </SidePanel.Content>

      <TextConfirmationModal
        isOpen={modalOpen}
        confirmationText={`archive ${script.title}`}
        title={archiveModalTitle}
        confirmButtonLabel={archiveModalButtonLabel}
        confirmButtonAppearance="negative"
        confirmButtonDisabled={isArchivingScript}
        confirmButtonLoading={isArchivingScript}
        onConfirm={onConfirmArchive}
        close={closeModal}
        renderInPortal
      >
        <>{archiveModalBody}</>
      </TextConfirmationModal>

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
        renderInPortal
      >
        {deleteModalBody}
      </TextConfirmationModal>
    </>
  );
};

export default ScriptDetails;
