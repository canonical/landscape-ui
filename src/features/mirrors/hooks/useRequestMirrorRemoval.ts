import { useGetPublicationsBySource } from "@/features/publications";
import useNotify from "@/hooks/useNotify";
import { useBoolean } from "usehooks-ts";
import useMirrorRemovalNotification from "./useMirrorRemovalNotification";

export default function useRequestMirrorRemoval(mirrorName: string) {
  const {
    value: isRemoveModalOpen,
    setTrue: openRemoveModal,
    setFalse: closeRemoveModal,
  } = useBoolean();
  const {
    isFetchingPublications: isCheckingPublications,
    refetchPublications,
  } = useGetPublicationsBySource(mirrorName, { enabled: false });
  const notifyPublicationsBlockRemoval =
    useMirrorRemovalNotification(mirrorName);
  const { notify } = useNotify();

  const requestRemove = async () => {
    if (isCheckingPublications || !mirrorName) {
      return;
    }
    const result = await refetchPublications();
    if (result.isError) {
      notify.error({
        title: "Cannot remove mirror",
        message:
          "Unable to load associated publications. Try again before removing this mirror.",
      });
      return;
    }
    if (result.data?.length) {
      notifyPublicationsBlockRemoval();
      return;
    }
    openRemoveModal();
  };

  return {
    requestRemove,
    isCheckingPublications,
    isRemoveModalOpen,
    closeRemoveModal,
  };
}
