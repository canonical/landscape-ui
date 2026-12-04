import NoData from "@/components/layout/NoData";
import { DISPLAY_DATE_TIME_FORMAT } from "@/constants";
import { installedSnaps } from "@/tests/mocks/snap";
import { renderWithProviders } from "@/tests/render";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import date from "@/libs/date";
import { describe, expect, vi } from "vitest";
import SnapsList from "./SnapsList";
import { setScreenSize } from "@/tests/helpers";

async function findSnapByName(name: string) {
  return screen.findByRole("button", {
    name: `Show details of snap ${name}`,
  });
}

async function clickSnapOnTable(name: string) {
  const snap = await findSnapByName(name);
  await userEvent.click(snap);
}

const props = {
  instanceTitle: "Application Server 1",
  installedSnaps: installedSnaps,
  selectedSnaps: [],
  isSnapsLoading: false,
  setSelectedSnaps: vi.fn(),
};

describe("SnapsList", () => {
  it("renders a list of installed snaps", async () => {
    renderWithProviders(<SnapsList {...props} />);

    for (const installedSnap of installedSnaps) {
      const snap = await screen.findByRole("button", {
        name: `Show details of snap ${installedSnap.snap.name}`,
      });

      expect(snap).toBeInTheDocument();
    }
  });

  describe("Table Interactions", () => {
    it("shows held snap icon in the snaps table", async () => {
      renderWithProviders(<SnapsList {...props} />);
      const heldSnap = installedSnaps.find((snap) => snap.held_until !== null);
      assert(heldSnap);

      const cells = screen.getAllByRole("cell", {
        name: /version/i,
      });

      const cellWithVersion = cells.find((cell) => {
        return cell.textContent === heldSnap.version;
      });

      assert(cellWithVersion);

      expect(cellWithVersion).toHaveIcon("pause");
    });

    it("shows version tooltip when hovering on held snap", async () => {
      renderWithProviders(<SnapsList {...props} />);
      const heldSnap = installedSnaps.find((snap) => snap.held_until !== null);
      assert(heldSnap);

      const cells = screen.getAllByRole("cell", {
        name: /version/i,
      });

      const cellWithVersion = cells.find((cell) => {
        return cell.textContent === heldSnap.version;
      });

      assert(cellWithVersion);

      const versionInfo = cellWithVersion.querySelector("span");
      expect(versionInfo).toBeInTheDocument();

      assert(versionInfo);

      await userEvent.hover(versionInfo);
      const tooltip = await screen.findByRole("tooltip");
      expect(tooltip).toHaveTextContent("This snap is held");
      expect(tooltip).toBeVisible();
    });

    it("should select all snaps when clicking ToggleAll checkbox", async () => {
      const { rerender } = renderWithProviders(<SnapsList {...props} />);

      const toggleAllCheckbox = await screen.findByRole("checkbox", {
        name: /toggle all/i,
      });
      await userEvent.click(toggleAllCheckbox);

      expect(props.setSelectedSnaps).toHaveBeenCalledWith([...installedSnaps]);
      rerender(<SnapsList {...props} selectedSnaps={[...installedSnaps]} />);
      const checkedCheckboxes = screen.getAllByRole("checkbox", {
        checked: true,
      });

      expect(checkedCheckboxes).toHaveLength(installedSnaps.length + 1);
    });

    it("should select snap when clicking on its row checkbox", async () => {
      renderWithProviders(<SnapsList {...props} />);

      const [selectedSnap] = installedSnaps;
      const snapCheckbox = await screen.findByRole("checkbox", {
        name: selectedSnap.snap.name,
      });
      await userEvent.click(snapCheckbox);

      expect(props.setSelectedSnaps).toHaveBeenCalledWith([selectedSnap]);
    });
  });

  describe("Sidepanel", () => {
    const [selectedSnap] = installedSnaps;

    beforeEach(async () => {
      setScreenSize("xl");
      renderWithProviders(<SnapsList {...props} />);
      await clickSnapOnTable(selectedSnap.snap.name);
    });

    it("should open side panel when snap in table is clicked", async () => {
      const form = await screen.findByRole("complementary");
      const heading = within(form).getByText(
        `${selectedSnap.snap.name} details`,
      );
      expect(heading).toBeVisible();
    });

    it("should show side panel action buttons", async () => {
      const buttonsNames = ["Change channel", "Uninstall", "Hold", "Refresh"];
      const form = await screen.findByRole("complementary");

      buttonsNames.forEach((buttonName) => {
        const button = within(form).getByText(buttonName);
        expect(button).toBeInTheDocument();
      });
    });

    it("should show correct side panel details for a snap", async () => {
      const fieldsToCheck = [
        { label: "Name", value: selectedSnap.snap.name },
        { label: "Channel", value: selectedSnap.tracking_channel },
        { label: "Version", value: selectedSnap.version },
        { label: "Confinement", value: selectedSnap.confinement },
        {
          label: "Held until",
          value: date(selectedSnap.held_until).isValid() ? (
            date(selectedSnap.held_until).format(DISPLAY_DATE_TIME_FORMAT)
          ) : (
            <NoData />
          ),
        },
        {
          label: "Summary",
          value: selectedSnap.snap.summary ?? <NoData />,
        },
        {
          label: "Publisher",
          value: selectedSnap.snap.publisher.username,
        },
      ];
      const form = await screen.findByRole("complementary");
      fieldsToCheck.forEach((field) => {
        expect(form).toHaveInfoItem(field.label, field.value);
      });
    });
  });
});
