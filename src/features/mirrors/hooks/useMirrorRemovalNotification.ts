import useNotify from "@/hooks/useNotify";
import { ROUTES } from "@/libs/routes";
import { useNavigate } from "react-router";

export default function useMirrorRemovalNotification(mirrorName: string) {
  const { notify } = useNotify();
  const navigate = useNavigate();

  return () => {
    notify.error({
      title: "Cannot remove mirror",
      message:
        "Remove all publications associated with this mirror before removing it.",
      actions: [
        {
          label: "View publications",
          onClick: () => {
            navigate(
              ROUTES.repositories.publications({
                query: `source:${mirrorName}`,
              }),
            );
          },
        },
      ],
    });
  };
}
