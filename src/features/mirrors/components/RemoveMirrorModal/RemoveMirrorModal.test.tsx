import { renderWithProviders } from "@/tests/render";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RemoveMirrorModal from "./RemoveMirrorModal";
import type { ComponentProps } from "react";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { mirrors } from "@/tests/mocks/mirrors";
import { API_URL_DEB_ARCHIVE } from "@/constants";
import { setEndpointStatus } from "@/tests/controllers/controller";
import server from "@/tests/server";
import { http, HttpResponse } from "msw";
import { getLocationDisplay, LocationDisplay } from "@/tests/LocationDisplay";

describe("RemoveMirrorModal", () => {
  const close = vi.fn();
  const props: ComponentProps<typeof RemoveMirrorModal> = {
    close,
    isOpen: true,
    mirrorDisplayName: mirrors[0].displayName,
    mirrorName: mirrors[0].name,
  };

  beforeEach(() => {
    close.mockReset();
    setEndpointStatus("default");
  });

  it("does not render while closed", () => {
    renderWithProviders(<RemoveMirrorModal {...props} isOpen={false} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("removes a mirror after typed confirmation", async () => {
    const user = userEvent.setup();
    renderWithProviders(<RemoveMirrorModal {...props} />);
    await user.type(
      screen.getByPlaceholderText(`remove ${props.mirrorDisplayName}`),
      `remove ${props.mirrorDisplayName}`,
    );
    await user.click(screen.getByRole("button", { name: /remove mirror/i }));
    expect(
      await screen.findByText(
        `You have successfully removed ${props.mirrorDisplayName}`,
      ),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(close).toHaveBeenCalled();
    });
  });

  it.each([true, false])(
    "closes confirmation and shows actionable validation on a backend publication conflict (structured: %s)",
    async (structured) => {
      const deleteRequest = vi.fn(({ request }: { request: Request }) => {
        expect(new URL(request.url).searchParams.has("force")).toBe(false);
        return HttpResponse.json(
          {
            code: 9,
            message: structured
              ? "Publications prevent removal."
              : "Mirror has existing publications that would be orphaned if it were deleted. Resend with force: true to delete it anyways.",
            ...(structured
              ? {
                  details: [
                    {
                      "@type": "type.googleapis.com/google.rpc.ErrorInfo",
                      reason: "MIRROR_HAS_PUBLICATIONS",
                      domain: "debarchive",
                    },
                  ],
                }
              : {}),
          },
          { status: 400 },
        );
      });
      server.use(
        http.delete(`${API_URL_DEB_ARCHIVE}${props.mirrorName}`, deleteRequest),
      );
      const user = userEvent.setup();
      renderWithProviders(
        <>
          <RemoveMirrorModal {...props} />
          <LocationDisplay />
        </>,
      );
      await user.type(
        screen.getByPlaceholderText(`remove ${props.mirrorDisplayName}`),
        `remove ${props.mirrorDisplayName}`,
      );
      await user.click(screen.getByRole("button", { name: /remove mirror/i }));
      expect(
        await screen.findByText(
          "Remove all publications associated with this mirror before removing it.",
        ),
      ).toBeInTheDocument();
      expect(close).toHaveBeenCalled();
      expect(screen.queryByText(/Resend with force/)).not.toBeInTheDocument();
      await user.click(
        screen.getByRole("button", { name: "View publications" }),
      );
      expect(getLocationDisplay()).toHaveTextContent(
        `/repositories/publications?query=source%3A${encodeURIComponent(props.mirrorName)}`,
      );
      expect(deleteRequest).toHaveBeenCalledTimes(1);
    },
  );
});
