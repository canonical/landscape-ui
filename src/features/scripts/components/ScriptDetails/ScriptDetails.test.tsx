import { expectLoadingState } from "@/tests/helpers";
import { detailedScriptsData } from "@/tests/mocks/script";
import { renderWithProviders } from "@/tests/render";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, it } from "vitest";
import { setEndpointStatus } from "@/tests/controllers/controller";
import { getLocationDisplay, LocationDisplay } from "@/tests/LocationDisplay";
import ScriptDetails from "./ScriptDetails";

const renderScriptDetails = (scriptId: number, search = "") =>
  renderWithProviders(
    <>
      <ScriptDetails />
      <LocationDisplay />
    </>,
    undefined,
    `/scripts?tab=scripts&sidePath=view&name=${scriptId}${search}`,
  );

const archivedScriptId = detailedScriptsData.find(
  (script) => script.status === "ARCHIVED",
)?.id;

const activeScriptId = detailedScriptsData.find(
  (script) => script.status === "ACTIVE",
)?.id;

const redactedScriptId = detailedScriptsData.find(
  (script) => script.status === "REDACTED",
)?.id;

const notExecutableScriptId = detailedScriptsData.find(
  (script) => script.status === "ACTIVE" && !script.is_executable,
)?.id;

const notRedactableScriptId = detailedScriptsData.find(
  (script) => script.status === "ACTIVE" && !script.is_redactable,
)?.id;

describe("ScriptDetails", () => {
  const user = userEvent.setup();

  beforeEach(() => {
    setEndpointStatus("default");
  });

  assert(archivedScriptId);
  assert(activeScriptId);
  assert(redactedScriptId);
  assert(notExecutableScriptId);
  assert(notRedactableScriptId);

  it("should display details for an active script", async () => {
    const { container } = renderScriptDetails(activeScriptId);

    await expectLoadingState();

    const buttons = ["Edit", "Run", "Archive", "Redact"];
    expect(container).toHaveTexts(buttons);
  });

  it("should disable the Run button when the script is not executable", async () => {
    renderScriptDetails(notExecutableScriptId);

    await expectLoadingState();

    const runButton = await screen.findByRole("button", { name: /run/i });
    expect(runButton).toHaveAttribute("aria-disabled", "true");
  });

  it("should disable the Redact button when the script is not redactable", async () => {
    renderScriptDetails(notRedactableScriptId);

    await expectLoadingState();

    const deleteButton = await screen.findByRole("button", {
      name: /redact new v2 script/i,
    });
    expect(deleteButton).toHaveAttribute("aria-disabled", "true");
  });

  it("opens redact confirmation modal when clicking Redact button", async () => {
    renderScriptDetails(activeScriptId);

    await expectLoadingState();

    const deleteButton = await screen.findByRole("button", {
      name: /redact new v2 script/i,
    });
    await user.click(deleteButton);

    const modalBody = await screen.findByText(
      /permanently remove its contents from Landscape/i,
    );
    expect(modalBody).toBeInTheDocument();
  });

  it("should display details for an archived script", async () => {
    renderScriptDetails(archivedScriptId);

    await expectLoadingState();

    const editButton = screen.queryByRole("button", {
      name: /edit/i,
    });

    expect(editButton).not.toBeInTheDocument();

    const archiveNotification = await screen.findByText(
      /the script was archived by/i,
    );
    expect(archiveNotification).toBeInTheDocument();
  });

  it("should display details for a redacted script", async () => {
    renderScriptDetails(redactedScriptId);

    await expectLoadingState();

    const editButton = screen.queryByRole("button", {
      name: /edit/i,
    });

    expect(editButton).not.toBeInTheDocument();

    const redactedNotification = await screen.findByText(
      /the script was redacted by/i,
    );
    expect(redactedNotification).toBeInTheDocument();

    expect(
      screen.queryByRole("navigation", { name: "Script details" }),
    ).not.toBeInTheDocument();
  });

  it("opens modal when clicking on Archive button", async () => {
    renderScriptDetails(activeScriptId);

    await expectLoadingState();

    const archiveButton = await screen.findByRole("button", {
      name: /archive/i,
    });

    await user.click(archiveButton);

    const modalTitle = await screen.findByText(
      /archiving the script will prevent it from running in the future./i,
    );
    expect(modalTitle).toBeInTheDocument();
  });

  it("should display the script title as the panel header", async () => {
    renderScriptDetails(activeScriptId);

    const script = detailedScriptsData.find(({ id }) => id === activeScriptId);
    assert(script);

    expect(
      await screen.findByRole("heading", { name: script.title }),
    ).toBeInTheDocument();
  });

  it("pushes the edit segment to the side path when clicking Edit button", async () => {
    renderScriptDetails(activeScriptId);

    await expectLoadingState();

    const editButton = await screen.findByRole("button", { name: /^edit$/i });
    await user.click(editButton);

    expect(getLocationDisplay()).toHaveTextContent(
      `sidePath=view%2Cedit&name=${activeScriptId}`,
    );
  });

  it("pushes the run segment to the side path when clicking Run button", async () => {
    renderScriptDetails(activeScriptId);

    await expectLoadingState();

    const runButton = await screen.findByRole("button", { name: /^run$/i });
    await user.click(runButton);

    expect(getLocationDisplay()).toHaveTextContent(
      `sidePath=view%2Crun&name=${activeScriptId}`,
    );
  });
});
