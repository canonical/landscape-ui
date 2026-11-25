import { getLocationDisplay, LocationDisplay } from "@/tests/LocationDisplay";
import { renderWithProviders } from "@/tests/render";
import { withProfilesContext } from "@/tests/mocks/profilesContext";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import AddProfileButton from "./AddProfileButton";

describe("AddProfileButton", () => {
  it("displays specific appearance for scripts header", () => {
    renderWithProviders(
      <AddProfileButton isInsideScriptHeader />,
      undefined,
      undefined,
      undefined,
      withProfilesContext(),
    );

    const button = screen.getByRole("button", { name: /add profile/i });

    expect(button).toHaveClass("secondary");
    expect(button).not.toHaveClass("constructive");
    expect(button).toHaveIcon("plus");
  });

  it("opens add side panel", async () => {
    const user = userEvent.setup();

    renderWithProviders(
      <>
        <AddProfileButton />
        <LocationDisplay />
      </>,
      undefined,
      undefined,
      undefined,
      withProfilesContext(),
    );

    await user.click(screen.getByRole("button", { name: /add profile/i }));

    expect(getLocationDisplay()).toHaveTextContent("sidePath=add");
  });

  it("disables button when profile limit is reached", () => {
    renderWithProviders(
      <AddProfileButton />,
      undefined,
      undefined,
      undefined,
      withProfilesContext({
        isProfileLimitReached: true,
      }),
    );

    const button = screen.getByRole("button", { name: /add profile/i });

    expect(button).toHaveClass("primary", "constructive");
    expect(button).toHaveIcon("plus");
    expect(button).toBeDisabled();
  });

  it("explains why adding a script profile is disabled on hover and keyboard focus", async () => {
    const user = userEvent.setup();
    const message = "Add an active script before adding a script profile.";
    renderWithProviders(
      <AddProfileButton isInsideScriptHeader hasActiveScripts={false} />,
      undefined,
      undefined,
      undefined,
      withProfilesContext(),
    );

    const button = screen.getByRole("button", { name: "Add profile" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).toHaveAccessibleDescription(message);

    await user.hover(button);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(message);
    await user.unhover(button);

    await user.tab();
    expect(button).toHaveFocus();
    expect(await screen.findByRole("tooltip")).toHaveTextContent(message);
    expect(button).toHaveAccessibleDescription(message);
  });
});
