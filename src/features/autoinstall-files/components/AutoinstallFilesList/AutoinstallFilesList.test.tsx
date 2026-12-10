import { getLocationDisplay, LocationDisplay } from "@/tests/LocationDisplay";
import { autoinstallFiles } from "@/tests/mocks/autoinstallFiles";
import { renderWithProviders } from "@/tests/render";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import AutoinstallFilesList from "./AutoinstallFilesList";

describe("AutoinstallFilesList", () => {
  it("opens the file details through the URL when clicking a file name", async () => {
    const [file] = autoinstallFiles;

    renderWithProviders(
      <>
        <AutoinstallFilesList autoinstallFiles={autoinstallFiles} />
        <LocationDisplay />
      </>,
    );

    await userEvent.click(screen.getByRole("button", { name: file.filename }));

    expect(getLocationDisplay()).toHaveTextContent(
      `/?sidePath=view&name=${file.id}`,
    );
  });
});
