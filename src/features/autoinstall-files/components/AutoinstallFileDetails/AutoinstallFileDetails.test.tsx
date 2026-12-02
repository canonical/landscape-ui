import { resetScreenSize, setScreenSize } from "@/tests/helpers";
import { getLocationDisplay, LocationDisplay } from "@/tests/LocationDisplay";
import { autoinstallFiles } from "@/tests/mocks/autoinstallFiles";
import { renderWithProviders } from "@/tests/render";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { describe, expect, it } from "vitest";
import AutoinstallFileDetails from "./AutoinstallFileDetails";

describe("AutoinstallFileDetails", () => {
  const [defaultFile, nonDefaultFile] = autoinstallFiles;

  const defaultProps: ComponentProps<typeof AutoinstallFileDetails> = {
    autoinstallFile: defaultFile,
  };

  beforeEach(() => {
    setScreenSize("lg");
  });

  it("renders action buttons", () => {
    renderWithProviders(<AutoinstallFileDetails {...defaultProps} />);
    expect(screen.getByRole("button", { name: /edit/i })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /set as default/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /remove/i })).toBeInTheDocument();
  });

  it("renders collapsed action buttons", async () => {
    resetScreenSize();
    renderWithProviders(<AutoinstallFileDetails {...defaultProps} />);

    const actionsButton = screen.getByRole("button", { name: /actions/i });
    await userEvent.click(actionsButton);

    expect(screen.getByRole("button", { name: /edit/i })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /set as default/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /remove/i })).toBeInTheDocument();
  });

  it("disables set-as-default and remove buttons for the default file", () => {
    renderWithProviders(
      <AutoinstallFileDetails
        {...defaultProps}
        autoinstallFile={{ ...defaultFile, is_default: true }}
      />,
    );
    expect(
      screen.getByRole("button", { name: /set as default/i }),
    ).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("button", { name: /remove/i })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  it("enables set-as-default and remove buttons for non-default files", () => {
    renderWithProviders(
      <AutoinstallFileDetails
        {...defaultProps}
        autoinstallFile={nonDefaultFile}
      />,
    );
    expect(
      screen.getByRole("button", { name: /set as default/i }),
    ).not.toHaveAttribute("aria-disabled");
    expect(screen.getByRole("button", { name: /remove/i })).not.toHaveAttribute(
      "aria-disabled",
    );
  });

  it("pushes the edit form onto the side path when clicking the edit button", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <>
        <AutoinstallFileDetails {...defaultProps} />
        <LocationDisplay />
      </>,
      undefined,
      `/?sidePath=view&name=${defaultFile.id}`,
    );
    await user.click(screen.getByRole("button", { name: /edit/i }));
    expect(getLocationDisplay()).toHaveTextContent(
      `/?sidePath=view%2Cedit&name=${defaultFile.id}`,
    );
  });

  it("opens delete modal when clicking the remove button", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <AutoinstallFileDetails
        {...defaultProps}
        autoinstallFile={nonDefaultFile}
      />,
    );
    await user.click(screen.getByRole("button", { name: /remove/i }));
    await waitFor(() => {
      expect(
        screen.getByRole("heading", {
          name: new RegExp(nonDefaultFile.filename, "i"),
        }),
      ).toBeInTheDocument();
    });
  });

  it("opens the tab from the panel tab slot", () => {
    renderWithProviders(
      <AutoinstallFileDetails {...defaultProps} />,
      undefined,
      "/settings/employees?tab=autoinstall-files&tab=panel:version-history",
    );
    expect(
      screen.getByRole("link", { name: /version history/i }),
    ).toHaveAttribute("aria-current", "page");
  });
});
