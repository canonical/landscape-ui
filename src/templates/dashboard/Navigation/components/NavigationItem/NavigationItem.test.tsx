import { describe, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { renderWithProviders } from "@/tests/render";
import NavigationItem from "./NavigationItem";
import { MENU_ITEMS } from "@/templates/dashboard/Navigation/constants";
import type { MenuItem } from "@/templates/dashboard/Navigation/types";

const internalLinkNoChildren = MENU_ITEMS.find(
  (i) => !i.path.startsWith("http") && !i.items,
);
const instancesLink = MENU_ITEMS.find((i) => i.label === "Instances");
const externalLink = MENU_ITEMS.find((i) => i.path.startsWith("http"));
const linkWithChildren = MENU_ITEMS.find((i) => i.items && i.items.length > 0);
const linkWithDivider = MENU_ITEMS.find((i) => i.hasDivider);

if (
  !internalLinkNoChildren ||
  !instancesLink ||
  !externalLink ||
  !linkWithChildren ||
  !linkWithDivider
) {
  throw new Error("Required menu items not found in constants.");
}

const renderItem = (item: MenuItem, path = "/") =>
  renderWithProviders(<NavigationItem item={item} />, undefined, path);

describe("NavigationItem", () => {
  describe("render internal links without children", () => {
    it("renders correct path", () => {
      renderItem(internalLinkNoChildren, internalLinkNoChildren.path);

      const navItem = screen.getByRole("link", {
        name: internalLinkNoChildren.label,
      });

      expect(navItem).toHaveAttribute("href", internalLinkNoChildren.path);
    });

    it("sets current true when active", () => {
      renderItem(internalLinkNoChildren, internalLinkNoChildren.path);

      const navItem = screen.getByRole("link", {
        name: internalLinkNoChildren.label,
      });

      expect(navItem).toHaveAttribute("aria-current", "page");
    });

    it("sets false when not active", () => {
      renderItem(internalLinkNoChildren, "/");

      const navItem = screen.getByRole("link", {
        name: internalLinkNoChildren.label,
      });

      expect(navItem).not.toHaveAttribute("aria-current", "page");
    });
  });

  it.each([
    ["/instances", true],
    ["/instances/123", true],
    ["/instances/123/456?tab=overview", true],
    ["/instances-extra", false],
    ["/activities", false],
  ])("marks Instances current for %s: %s", (path, current) => {
    renderItem(instancesLink, path);

    const navItem = screen.getByRole("link", { name: "Instances" });
    if (current) {
      expect(navItem).toHaveAttribute("aria-current", "page");
    } else {
      expect(navItem).not.toHaveAttribute("aria-current");
    }
  });

  it("marks Instances current with the portal basename", () => {
    render(
      <MemoryRouter
        basename="/portal/"
        initialEntries={["/portal/instances/1"]}
      >
        <NavigationItem item={instancesLink} />
      </MemoryRouter>,
    );

    expect(screen.getByRole("link", { name: "Instances" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("does not mark other internal links current on descendant paths", () => {
    renderItem(internalLinkNoChildren, `${internalLinkNoChildren.path}/123`);

    expect(
      screen.getByRole("link", { name: internalLinkNoChildren.label }),
    ).not.toHaveAttribute("aria-current");
  });

  it("renders external link", () => {
    renderItem(linkWithDivider);

    const navItem = screen.getByRole("link", {
      name: linkWithDivider.label,
    });

    expect(navItem).toHaveAttribute("href", linkWithDivider.path);
    expect(navItem).toHaveAttribute("target", "_blank");
  });

  it("applies divider class", () => {
    renderItem(linkWithDivider);

    const listItem = screen.getByRole("listitem");

    expect(listItem.className).toContain("hasDivider");
  });

  it("renders items with children", () => {
    renderItem(linkWithChildren);

    const expandableItem = screen.getByRole("button", {
      name: linkWithChildren.label,
    });

    expect(expandableItem).toBeInTheDocument();
  });
});
