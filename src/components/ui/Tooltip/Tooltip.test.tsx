import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import Tooltip from "./Tooltip";

describe("Tooltip", () => {
  it("associates the target with the portalled Pragma tooltip and reveals it on hover", async () => {
    const user = userEvent.setup();

    render(
      <Tooltip message="More information">
        <button type="button">Details</button>
      </Tooltip>,
    );

    const button = screen.getByRole("button", { name: "Details" });
    expect(button.parentElement).toHaveAttribute("aria-describedby");
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

    await user.hover(button);

    const tooltip = await screen.findByRole("tooltip");
    expect(tooltip).toHaveTextContent("More information");
    expect(button.parentElement).toHaveAttribute(
      "aria-describedby",
      tooltip.id,
    );
  });

  it("reveals the tooltip on keyboard focus and closes on Escape", async () => {
    const user = userEvent.setup();

    render(
      <Tooltip message="Keyboard help">
        <button type="button">Details</button>
      </Tooltip>,
    );

    await user.tab();
    expect(screen.getByRole("button", { name: "Details" })).toHaveFocus();
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Keyboard help",
    );

    await user.keyboard("{Escape}");
    await vi.waitFor(() => {
      expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    });
  });

  it("marks the tooltip target permeable so Vanilla children keep their styles", () => {
    render(
      <Tooltip
        message="More information"
        targetElementClassName="custom-target"
      >
        <button type="button">Details</button>
      </Tooltip>,
    );

    const target = screen.getByRole("button", {
      name: "Details",
    }).parentElement;
    expect(target).toHaveClass("ds-permeable", "custom-target");
  });

  it("updates a runtime message without unmounting the target element", async () => {
    const user = userEvent.setup();

    const { rerender } = render(
      <Tooltip message="First message">
        <button type="button">Details</button>
      </Tooltip>,
    );

    const initialButton = screen.getByRole("button", { name: "Details" });
    await user.tab();
    expect(initialButton).toHaveFocus();
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "First message",
    );

    rerender(
      <Tooltip message="Second message">
        <button type="button">Details</button>
      </Tooltip>,
    );

    expect(screen.getByRole("button", { name: "Details" })).toBe(initialButton);
    expect(initialButton).toHaveFocus();
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Second message",
    );
    expect(screen.queryByText("First message")).not.toBeInTheDocument();
  });

  it("reveals the tooltip on hover for a natively disabled button and dismisses on unhover or Escape", async () => {
    const user = userEvent.setup();

    render(
      <Tooltip message="Unavailable right now">
        <button type="button" disabled>
          Disabled action
        </button>
      </Tooltip>,
    );

    const button = screen.getByRole("button", { name: "Disabled action" });
    expect(button).toBeDisabled();
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

    await user.hover(button);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Unavailable right now",
    );

    await user.unhover(button);
    await vi.waitFor(() => {
      expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    });

    await user.hover(button);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Unavailable right now",
    );

    await user.keyboard("{Escape}");
    await vi.waitFor(() => {
      expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    });
  });
});
