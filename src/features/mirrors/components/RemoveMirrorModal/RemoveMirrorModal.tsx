import useDebug from "@/hooks/useDebug";
import type { FC } from "react";
import { useDeleteMirror } from "../../api";
import useNotify from "@/hooks/useNotify";
import usePageParams from "@/hooks/usePageParams";
import TextConfirmationModal from "@/components/form/TextConfirmationModal";
import useMirrorRemovalNotification from "../../hooks/useMirrorRemovalNotification";
import { isAxiosError } from "axios";
import type { MirrorServiceDeleteMirrorError } from "@canonical/landscape-openapi";

const hasPublicationsError = (error: unknown) =>
  isAxiosError<MirrorServiceDeleteMirrorError>(error) &&
  (error.response?.data.details?.some(
    (detail) => detail.reason === "MIRROR_HAS_PUBLICATIONS",
  ) ||
    error.response?.data.message?.startsWith(
      "Mirror has existing publications",
    ));

interface RemoveMirrorModalProps {
  readonly close: () => void;
  readonly isOpen: boolean;
  readonly mirrorDisplayName: string;
  readonly mirrorName: string;
}

const RemoveMirrorModal: FC<RemoveMirrorModalProps> = ({
  close,
  isOpen,
  mirrorDisplayName,
  mirrorName,
}) => {
  const debug = useDebug();
  const { notify } = useNotify();
  const { closeSidePanel } = usePageParams();

  const notifyPublicationsBlockRemoval =
    useMirrorRemovalNotification(mirrorName);

  const { mutateAsync: deleteMirror, isPending: isDeletingMirror } =
    useDeleteMirror(mirrorName);

  const tryRemoveMirror = async () => {
    if (isDeletingMirror) {
      return;
    }

    try {
      await deleteMirror({});

      closeSidePanel();

      notify.success({
        title: `You have successfully removed ${mirrorDisplayName}`,
        message: "The mirror has been removed from Landscape.",
      });
      close();
    } catch (error) {
      if (hasPublicationsError(error)) {
        close();
        notifyPublicationsBlockRemoval();
      } else {
        debug(error);
      }
    }
  };

  return (
    <TextConfirmationModal
      isOpen={isOpen}
      confirmationText={`remove ${mirrorDisplayName}`}
      confirmButtonLabel="Remove mirror"
      onConfirm={tryRemoveMirror}
      confirmButtonAppearance="negative"
      title={`Remove ${mirrorDisplayName}`}
      close={close}
      confirmButtonDisabled={isDeletingMirror}
      confirmButtonLoading={isDeletingMirror}
      renderInPortal
    >
      <p className="u-margin--bottom">
        This action will remove the mirror from Landscape and it won’t be
        available to be published in the future.{" "}
        <strong>This action is irreversible.</strong>
      </p>
    </TextConfirmationModal>
  );
};

export default RemoveMirrorModal;
