import { setEndpointStatus } from "@/tests/controllers/controller";
import { scriptProfiles } from "@/tests/mocks/scriptProfiles";
import { renderWithProviders } from "@/tests/render";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import ScriptsTabs from "./ScriptsTabs";

const [scriptProfile] = scriptProfiles;

describe("Scripts Tabs", () => {
  const user = userEvent.setup();

  beforeEach(() => {
    setEndpointStatus("default");
  });

  it("should switch between script tabs", async () => {
    renderWithProviders(<ScriptsTabs />, undefined, "/scripts");

    const nav = screen.getByRole("navigation", { name: "Scripts" });
    expect(nav).toBeInTheDocument();

    const scriptsTab = screen.getByRole("link", { name: "Scripts" });
    const profilesTab = screen.getByRole("link", { name: "Profiles" });

    expect(scriptsTab).toHaveAttribute("aria-current", "page");
    expect(profilesTab).not.toHaveAttribute("aria-current");
    expect(profilesTab).toHaveAttribute("href", "/scripts?tab=profiles");

    await user.click(profilesTab);

    await waitFor(() => {
      expect(screen.getByRole("link", { name: "Profiles" })).toHaveAttribute(
        "aria-current",
        "page",
      );
    });
    expect(screen.getByRole("link", { name: "Scripts" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("should open the tab from a direct link", () => {
    renderWithProviders(<ScriptsTabs />, undefined, "/scripts?tab=profiles");

    expect(screen.getByRole("link", { name: "Profiles" })).toHaveAttribute(
      "aria-current",
      "page",
    );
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
