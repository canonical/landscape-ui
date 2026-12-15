import { renderWithProviders } from "@/tests/render";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import EmployeesTabs from ".";

describe("EmployeesTabs", () => {
  it("should switch tabs", async () => {
    renderWithProviders(<EmployeesTabs />, undefined, "/settings/employees");

    expect(screen.getByRole("link", { name: "Employees" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await userEvent.click(
      screen.getByRole("link", { name: "Autoinstall files" }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole("link", { name: "Autoinstall files" }),
      ).toHaveAttribute("aria-current", "page");
    });
  });
});
