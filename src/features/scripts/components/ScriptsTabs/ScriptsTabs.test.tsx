import { setEndpointStatus } from "@/tests/controllers/controller";
import { scriptProfiles } from "@/tests/mocks/scriptProfiles";
import { renderWithProviders } from "@/tests/render";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import ScriptsTabs from "./ScriptsTabs";
import { TABS } from "./constants";

const [scriptProfile] = scriptProfiles;

describe("Scripts Tabs", () => {
  const user = userEvent.setup();

  beforeEach(() => {
    setEndpointStatus("default");
  });

  it("should switch between script tabs", async () => {
    renderWithProviders(<ScriptsTabs />);

    const scriptsTab = screen.getByRole("tab", {
      name: TABS[0].label,
    });

    expect(scriptsTab).toBeInTheDocument();
    expect(scriptsTab).toHaveAttribute("aria-selected", "true");

    const profilesTab = screen.getByRole("tab", {
      name: TABS[1].label,
    });
    expect(profilesTab).toBeInTheDocument();
    expect(profilesTab).toHaveAttribute("aria-selected", "false");

    await user.click(profilesTab);
    expect(profilesTab).toHaveAttribute("aria-selected", "true");
    expect(scriptsTab).toHaveAttribute("aria-selected", "false");
  });

  it("archives a script profile through the Profiles tab", async () => {
    renderWithProviders(<ScriptsTabs />, undefined, "/?tab=profiles");

    // Wait for the access-groups query to settle so the table columns stop
    // rebuilding (which would otherwise remount and close the actions menu).
    await screen.findAllByText("Global access");

    await user.click(
      await screen.findByRole("button", {
        name: `"${scriptProfile.title}" profile actions`,
      }),
    );

    await user.click(await screen.findByRole("menuitem", { name: /archive/i }));

    expect(
      await screen.findByText("Archive script profile"),
    ).toBeInTheDocument();

    await user.type(
      screen.getByRole("textbox"),
      `archive ${scriptProfile.title}`,
    );

    await user.click(screen.getByRole("button", { name: "Archive" }));

    expect(
      await screen.findByText("Script profile archived"),
    ).toBeInTheDocument();
  });
});
