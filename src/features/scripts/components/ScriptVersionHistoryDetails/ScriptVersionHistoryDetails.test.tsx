import SidePanel from "@/components/layout/SidePanel";
import { setEndpointStatus } from "@/tests/controllers/controller";
import { getLocationDisplay, LocationDisplay } from "@/tests/LocationDisplay";
import { detailedScriptsData, scriptVersion } from "@/tests/mocks/script";
import { renderWithProviders } from "@/tests/render";
import { ErrorBoundary } from "@sentry/react";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Suspense } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAuthorInfo } from "../../helpers";
import ScriptVersionHistoryDetails from "./ScriptVersionHistoryDetails";

const activeScript = detailedScriptsData.find(
  ({ status }) => status === "ACTIVE",
);

const archivedScript = detailedScriptsData.find(
  ({ status }) => status === "ARCHIVED",
);

const renderComponent = (
  scriptId = activeScript?.id,
  search = `&version=${scriptVersion.version_number}`,
  onReturnToVersionHistory?: () => void,
) =>
  renderWithProviders(
    <>
      <ErrorBoundary
        fallback={({ error }) => <p>{`Panel error: ${String(error)}`}</p>}
      >
        <Suspense fallback={<SidePanel.LoadingState />}>
          <ScriptVersionHistoryDetails
            onReturnToVersionHistory={onReturnToVersionHistory}
          />
        </Suspense>
      </ErrorBoundary>
      <LocationDisplay />
    </>,
    undefined,
    `/scripts?tab=scripts&sidePath=view,version&name=${scriptId}${search}`,
  );

describe("Script Version History Details", () => {
  const user = userEvent.setup();

  beforeEach(() => {
    setEndpointStatus("default");
  });

  assert(activeScript);
  assert(archivedScript);

  it("should render script version history details", async () => {
    renderComponent();

    expect(
      await screen.findByRole("heading", { name: scriptVersion.title }),
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        getAuthorInfo({
          author: scriptVersion.created_by.name,
          date: scriptVersion.created_at,
        }),
      ),
    ).toBeInTheDocument();

    expect(screen.getByText("Code")).toBeInTheDocument();
    expect(
      screen.getByText(`#!${scriptVersion.interpreter}`),
    ).toBeInTheDocument();
    expect(screen.getByText(scriptVersion.code)).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: /use as new version/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /back/i })).toBeInTheDocument();
  });

  it("should not render edit button if archived", async () => {
    renderComponent(archivedScript.id);

    expect(
      await screen.findByRole("button", { name: /back/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /use as new version/i }),
    ).not.toBeInTheDocument();
  });

  it("should open modal", async () => {
    renderComponent();

    const actionButton = await screen.findByRole("button", {
      name: /use as new version/i,
    });
    await user.click(actionButton);

    const modal = await screen.findByRole("dialog");
    expect(
      within(modal).getByRole("button", { name: /submit new version/i }),
    ).toBeInTheDocument();
    expect(
      within(modal).getByText(
        /all future script runs will be done using the latest version of the code./i,
      ),
    ).toBeInTheDocument();

    await user.click(within(modal).getByRole("button", { name: /cancel/i }));
    expect(modal).not.toBeInTheDocument();
  });

  it("should return to the version history tab after submitting a new version", async () => {
    const onReturnToVersionHistory = vi.fn();
    renderComponent(
      activeScript.id,
      `&version=${scriptVersion.version_number}`,
      onReturnToVersionHistory,
    );

    await user.click(
      await screen.findByRole("button", { name: /use as new version/i }),
    );
    await user.click(
      await screen.findByRole("button", { name: /submit new version/i }),
    );

    await waitFor(() => {
      expect(getLocationDisplay()).toHaveTextContent(
        `/scripts?tab=scripts&sidePath=view&name=${activeScript.id}`,
      );
    });
    expect(getLocationDisplay()).not.toHaveTextContent("version=");
    expect(onReturnToVersionHistory).toHaveBeenCalledOnce();
  });

  it("should return to the version history tab when Back button is clicked", async () => {
    const onReturnToVersionHistory = vi.fn();
    renderComponent(
      activeScript.id,
      `&version=${scriptVersion.version_number}`,
      onReturnToVersionHistory,
    );

    await user.click(await screen.findByRole("button", { name: /back/i }));

    expect(getLocationDisplay()).toHaveTextContent(
      `/scripts?tab=scripts&sidePath=view&name=${activeScript.id}`,
    );
    expect(getLocationDisplay()).not.toHaveTextContent("version=");
    expect(onReturnToVersionHistory).toHaveBeenCalledOnce();
  });

  it("should throw when the version cannot be loaded", async () => {
    setEndpointStatus({ status: "error", path: "scripts/versions/detail" });

    renderComponent();

    expect(
      await screen.findByText(/^Panel error: .*status code 500/, undefined, {
        timeout: 10000,
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /use as new version/i }),
    ).not.toBeInTheDocument();
  });

  it("should throw when the version is missing from the URL", async () => {
    renderComponent(activeScript.id, "");

    expect(
      await screen.findByText(
        "Panel error: Error: Script version not specified",
      ),
    ).toBeInTheDocument();
  });

  it("should handle error when submitting new version", async () => {
    setEndpointStatus({ status: "error", path: "EditScript" });
    renderComponent();

    await user.click(
      await screen.findByRole("button", { name: /use as new version/i }),
    );
    await user.click(
      await screen.findByRole("button", { name: /submit new version/i }),
    );

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(getLocationDisplay()).toHaveTextContent(
      `sidePath=view,version&name=${activeScript.id}&version=1`,
    );
  });
});
