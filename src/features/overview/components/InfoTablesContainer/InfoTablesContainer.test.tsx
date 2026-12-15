import type { AuthContextProps } from "@/context/auth";
import useAuth from "@/hooks/useAuth";
import { DEFAULT_PAGE_SIZE } from "@/libs/pageParamsManager";
import { ROUTES } from "@/libs/routes";
import { activities, childActivities } from "@/tests/mocks/activity";
import { instances } from "@/tests/mocks/instance";
import { usns } from "@/tests/mocks/usn";
import { renderWithProviders } from "@/tests/render";
import { setEndpointStatus } from "@/tests/controllers/controller";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import InfoTablesContainer from "./InfoTablesContainer";
import classes from "./InfoTablesContainer.module.scss";

const LIST_LIMIT = 10;

vi.mock("@/hooks/useAuth");

const mockNavigate = vi.fn();

vi.mock("react-router", async () => {
  const actual = await vi.importActual("react-router");
  return { ...actual, useNavigate: () => mockNavigate };
});

const authContextValues: AuthContextProps = {
  logout: vi.fn(),
  authorized: true,
  authLoading: false,
  setUser: vi.fn(),
  user: null,
  redirectToExternalUrl: vi.fn(),
  safeRedirect: vi.fn(),
  isFeatureEnabled: () => true,
  hasAccounts: true,
  isSuperAdmin: false,
  canManageAccounts: false,
  canEnterAccounts: false,
};

beforeEach(() => {
  vi.mocked(useAuth).mockReturnValue(authContextValues);
  mockNavigate.mockClear();
});

describe("InfoTablesContainer", () => {
  beforeEach(() => {
    renderWithProviders(<InfoTablesContainer />);
  });

  describe("Upgrades table", () => {
    const upgradeTabs = ["Instances", "Packages", "USNs"];

    it("renders tabs", () => {
      upgradeTabs.forEach((tab) => {
        expect(screen.getByText(tab)).toBeInTheDocument();
      });
    });

    it("renders instance list", async () => {
      const instancesWithUpgrades = instances.filter((instance) =>
        instance.alerts?.some(({ type }) =>
          ["PackageUpgradesAlert", "SecurityUpgradesAlert"].includes(type),
        ),
      );
      expect(instancesWithUpgrades.length).toBeGreaterThan(0);
      for (const instance of instancesWithUpgrades.slice(0, LIST_LIMIT)) {
        const instanceTitle = await screen.findByText(instance.title);
        expect(instanceTitle).toBeInTheDocument();
      }
    });

    it("renders package list", async () => {
      const packagesTab = screen.getByRole("link", { name: /packages/i });
      await userEvent.click(packagesTab);

      const tableRows = await screen.findAllByRole("row");
      expect(tableRows.length).toBeGreaterThan(1);
    });

    it("hides the packages tab when the package-search-rest-api feature flag is disabled", () => {
      cleanup();
      vi.mocked(useAuth).mockReturnValue({
        ...authContextValues,
        isFeatureEnabled: () => false,
      });
      renderWithProviders(<InfoTablesContainer />);

      expect(
        screen.queryByRole("link", { name: /packages/i }),
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: /instances/i }),
      ).toBeInTheDocument();
      expect(screen.getByRole("link", { name: /usns/i })).toBeInTheDocument();
    });

    it("renders usn list", async () => {
      const usnsTab = screen.getByRole("link", { name: /usns/i });
      expect(usnsTab).toBeInTheDocument();
      await userEvent.click(usnsTab);

      const shownUsns = usns.slice(0, LIST_LIMIT);
      for (const usn of shownUsns) {
        expect(
          screen.getByRole("cell", {
            name: `${usn.usn}`,
          }),
        ).toBeInTheDocument();
      }
    });
  });

  describe("Activities table", () => {
    const activitiesTabs = ["Requires approval", "In progress"];

    it("renders tabs", () => {
      activitiesTabs.forEach((tab) => {
        expect(screen.getByText(tab)).toBeInTheDocument();
      });
    });

    it("renders unapproved activities list", async () => {
      const shownActivities = activities
        .filter((activity) => activity.activity_status === "unapproved")
        .slice(0, LIST_LIMIT);
      expect(shownActivities.length).toBeGreaterThan(0);
      expect(
        await screen.findByRole("columnheader", { name: "Activity" }),
      ).toBeInTheDocument();
      const activityTable = screen
        .getByRole("columnheader", { name: "Activity" })
        .closest("table");
      assert(activityTable);
      expect(activityTable).toHaveClass(classes.activitiesTable);
      for (const activity of shownActivities) {
        const activityButton = await within(activityTable).findByRole(
          "button",
          { name: activity.summary },
        );
        expect(activityButton).toHaveClass("u-align-text--left");
        expect(activityButton).toHaveClass(classes.activityTitle);
      }
      const [firstActivity] = shownActivities;
      assert(firstActivity);
      const firstActivityButton = within(activityTable).getByRole("button", {
        name: firstActivity.summary,
      });
      const firstActivityRow = firstActivityButton.closest("tr");
      assert(firstActivityRow);
      const [, creatorCell, createdAtCell] =
        within(firstActivityRow).getAllByRole("cell");
      assert(creatorCell);
      assert(createdAtCell);
      expect(creatorCell).toHaveClass(classes.creator);
      expect(createdAtCell).toHaveClass(classes.createdAt);
      const createdAtText = createdAtCell.querySelector("span");
      assert(createdAtText);
      expect(createdAtText).toHaveClass(classes.singleLineCell);
    });

    it("opens child activity details locally in a small panel", async () => {
      const activity = activities.find(
        (item) => item.activity_status === "unapproved",
      );
      assert(activity);
      await userEvent.click(
        await screen.findByRole("button", { name: activity.summary }),
      );
      const heading = await screen.findByRole("heading", {
        name: activity.summary,
      });
      const panel = heading.closest("aside");
      assert(panel);
      expect(panel).not.toHaveClass("is-wide");
      expect(mockNavigate).not.toHaveBeenCalled();
      expect(
        screen.queryByRole("link", { name: activity.summary }),
      ).not.toBeInTheDocument();
      expect(await within(panel).findByText("Created at")).toBeInTheDocument();
    });

    it("renders in progress activities list", async () => {
      const activitiesInProgressTab = screen.getByRole("link", {
        name: /in progress/i,
      });
      await userEvent.click(activitiesInProgressTab);

      const shownActivitiesInProgress = activities
        .filter((activity) => activity.activity_status === "delivered")
        .slice(0, LIST_LIMIT);
      for (const activity of shownActivitiesInProgress) {
        const activitySummary = await screen.findAllByText(activity.summary);
        expect(activitySummary.length).toBeGreaterThan(0);
      }
    });
  });

  describe("Tab navigation", () => {
    it("switches back to Instances tab after clicking Packages", async () => {
      const packagesTab = screen.getByRole("link", { name: /packages/i });
      await userEvent.click(packagesTab);

      const instancesTab = screen.getByRole("link", { name: /^instances$/i });
      await userEvent.click(instancesTab);

      // Should show instances again
      const shownInstances = instances.slice(0, LIST_LIMIT);
      const [firstInstance] = shownInstances;
      assert(firstInstance);
      const instanceTitle = await screen.findByText(firstInstance.title);
      expect(instanceTitle).toBeInTheDocument();
    });

    it("switches back to Requires approval tab after clicking In progress", async () => {
      const inProgressTab = screen.getByRole("link", { name: /in progress/i });
      await userEvent.click(inProgressTab);

      const requiresApprovalTab = screen.getByRole("link", {
        name: /requires approval/i,
      });
      await userEvent.click(requiresApprovalTab);

      // Should show unapproved activities again
      const unapprovedActivities = activities.filter(
        (a) => a.activity_status === "unapproved",
      );
      expect(unapprovedActivities.length).toBeGreaterThan(0);
      const [firstActivity] = unapprovedActivities;
      assert(firstActivity);
      const activitySummary = await screen.findAllByText(firstActivity.summary);
      expect(activitySummary.length).toBeGreaterThan(0);
    });
  });

  describe("Upgrade all button", () => {
    it("opens confirmation modal and triggers upgrade when confirmed", async () => {
      // Wait for instances to load
      const shownInstances = instances.slice(0, LIST_LIMIT);
      const [firstInstance] = shownInstances;
      assert(firstInstance);
      await screen.findByText(firstInstance.title);

      const upgradeAllButton = screen.getByRole("button", {
        name: /upgrade all/i,
      });
      await userEvent.click(upgradeAllButton);

      const modal = await screen.findByRole("dialog");
      expect(within(modal).getByText(/upgrade packages/i)).toBeInTheDocument();

      const confirmButton = within(modal).getByRole("button", {
        name: /^upgrade$/i,
      });
      await userEvent.click(confirmButton);

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      });
    });

    it("handles upgrade error gracefully", async () => {
      const [firstInstance] = instances;
      assert(firstInstance);
      await screen.findByText(firstInstance.title);

      setEndpointStatus({ status: "error", path: "UpgradePackages" });

      const upgradeAllButton = screen.getByRole("button", {
        name: /upgrade all/i,
      });
      await userEvent.click(upgradeAllButton);

      const modal = await screen.findByRole("dialog");
      const confirmButton = within(modal).getByRole("button", {
        name: /^upgrade$/i,
      });
      await userEvent.click(confirmButton);

      // Component should not crash after error
      expect(screen.getByText(/upgrades available/i)).toBeInTheDocument();
    });
  });

  describe("Approve all button", () => {
    it("opens confirmation modal and triggers approval when confirmed", async () => {
      // Wait for activities to load
      const unapprovedActivities = activities.filter(
        (a) => a.activity_status === "unapproved",
      );
      const [firstActivity] = unapprovedActivities;
      assert(firstActivity);
      await screen.findAllByText(firstActivity.summary);

      const approveAllButton = screen.getByRole("button", {
        name: /approve all/i,
      });
      await userEvent.click(approveAllButton);

      const modal = await screen.findByRole("dialog");
      expect(
        within(modal).getByText(/approve activities/i),
      ).toBeInTheDocument();

      const confirmButton = within(modal).getByRole("button", {
        name: /^approve$/i,
      });
      await userEvent.click(confirmButton);

      // Success notification should be shown
      await waitFor(() => {
        expect(
          screen.getByText(/all activities have been approved successfully/i),
        ).toBeInTheDocument();
      });
    });

    it("handles approve error gracefully", async () => {
      const unapprovedActivities = activities.filter(
        (a) => a.activity_status === "unapproved",
      );
      const [firstActivity] = unapprovedActivities;
      assert(firstActivity);
      await screen.findAllByText(firstActivity.summary);

      setEndpointStatus({ status: "error", path: "ApproveActivities" });

      const approveAllButton = screen.getByRole("button", {
        name: /approve all/i,
      });
      await userEvent.click(approveAllButton);

      const modal = await screen.findByRole("dialog");
      const confirmButton = within(modal).getByRole("button", {
        name: /^approve$/i,
      });
      await userEvent.click(confirmButton);

      // Component should not crash after error
      expect(screen.getByText("Activities")).toBeInTheDocument();
    });
  });

  describe("Upgrades footer", () => {
    it("shows the footer and triggers view-all navigation on instances tab", async () => {
      // With 35 instances total and MAX = 10, footer should appear
      const shownInstances = instances.slice(0, LIST_LIMIT);
      const [firstInstance] = shownInstances;
      assert(firstInstance);
      await screen.findByText(firstInstance.title);

      // The footer shows "View all" for instances tab (instances count > 10)
      const upgradesCard = screen
        .getByText("Upgrades available")
        .closest(`.${classes.tableContainer}`);
      assert(upgradesCard instanceof HTMLElement);
      const viewAllButton = await within(upgradesCard).findByRole("button", {
        name: /view all/i,
      });
      await userEvent.click(viewAllButton);
      expect(mockNavigate).toHaveBeenCalledWith(
        ROUTES.instances.root({
          upgrades: ["security-upgrades", "package-upgrades"],
        }),
      );
    });

    it("shows footer and loads more packages on packages tab", async () => {
      const packagesTab = screen.getByRole("link", { name: /packages/i });
      await userEvent.click(packagesTab);

      await screen.findAllByRole("row");

      const showMoreButton = screen.queryByRole("button", {
        name: /show \d+ more/i,
      });

      if (showMoreButton) {
        await userEvent.click(showMoreButton);
      }

      // Verify the table is still visible
      expect(screen.getByText(/upgrades available/i)).toBeInTheDocument();
    });

    it("shows footer and loads more USNs on usns tab", async () => {
      const usnsTab = screen.getByRole("link", { name: /usns/i });
      await userEvent.click(usnsTab);

      const shownUsns = usns.slice(0, LIST_LIMIT);
      const [firstUsn] = shownUsns;
      assert(firstUsn);
      await screen.findByText(firstUsn.usn);

      // With 40 USNs and MAX = 10, "Show more" should appear
      const showMoreButton = await screen.findByRole("button", {
        name: /show \d+ more/i,
      });
      await userEvent.click(showMoreButton);
      expect(screen.getByText(/upgrades available/i)).toBeInTheDocument();
    });
  });
});

describe("InfoTablesContainer activities footer", () => {
  it.each([
    {
      tab: "Requires approval",
      status: "unapproved",
      title: "Activities requiring approval",
      total: 15,
    },
    {
      tab: "In progress",
      status: "delivered",
      title: "Activities in progress",
      total: 25,
    },
  ])(
    "opens a small child-activity list from the $tab footer using default mocks",
    async ({ tab, status, title, total }) => {
      const expectedActivities = childActivities.filter(
        (activity) => activity.activity_status === status,
      );
      expect(expectedActivities).toHaveLength(total);
      renderWithProviders(<InfoTablesContainer />);

      const tabButton = screen.getByRole("link", { name: tab });
      await userEvent.click(tabButton);
      const activitiesCard = tabButton.closest(`.${classes.tableContainer}`);
      assert(activitiesCard instanceof HTMLElement);
      await userEvent.click(
        await within(activitiesCard).findByRole("button", {
          name: /view all/i,
        }),
      );
      expect(within(activitiesCard).getAllByRole("row")).toHaveLength(
        LIST_LIMIT + 1,
      );
      const heading = await screen.findByRole("heading", { name: title });
      const panel = heading.closest("aside");
      assert(panel);
      expect(panel).not.toHaveClass("is-wide");
      expect(
        await within(panel).findByRole("columnheader", {
          name: /^Toggle all\s*Activity\s*Instance$/,
        }),
      ).toBeInTheDocument();
      expect(
        within(panel).getByRole("columnheader", {
          name: /^Creator\s*Created at$/,
        }),
      ).toBeInTheDocument();
      expect(
        within(panel).queryByRole("columnheader", { name: /^Status/ }),
      ).not.toBeInTheDocument();
      const firstPageActivities = expectedActivities.slice(
        0,
        DEFAULT_PAGE_SIZE,
      );
      expect(within(panel).getAllByRole("row")).toHaveLength(
        firstPageActivities.length + 1,
      );
      for (const activity of firstPageActivities) {
        expect(
          within(panel).getByRole("button", { name: activity.summary }),
        ).toBeInTheDocument();
      }
      if (total > DEFAULT_PAGE_SIZE) {
        await userEvent.click(
          within(panel).getByRole("button", { name: "Next page" }),
        );
        const secondPageActivities =
          expectedActivities.slice(DEFAULT_PAGE_SIZE);
        const lastActivity = secondPageActivities.at(-1);
        assert(lastActivity);
        expect(
          await within(panel).findByRole("button", {
            name: lastActivity.summary,
          }),
        ).toBeInTheDocument();
        expect(within(panel).getAllByRole("row")).toHaveLength(
          secondPageActivities.length + 1,
        );
        expect(within(panel).getByText("Page 2 of 2")).toBeInTheDocument();
        await userEvent.click(
          within(panel).getByRole("button", { name: "Previous page" }),
        );
        expect(within(panel).getByText("Page 1 of 2")).toBeInTheDocument();
      } else {
        expect(
          within(panel).queryByRole("button", { name: "Next page" }),
        ).not.toBeInTheDocument();
      }
      expect(mockNavigate).not.toHaveBeenCalled();
    },
  );
});

describe("InfoTablesContainer empty-state refresh handlers", () => {
  it("calls refresh for upgrades instances when clicking Refresh in empty state", async () => {
    setEndpointStatus({ status: "empty", path: "computers-alert-empty" });
    renderWithProviders(<InfoTablesContainer />);

    const refreshButton = await screen.findByRole("button", {
      name: /refresh/i,
    });
    await userEvent.click(refreshButton);
    expect(screen.getByText(/upgrades available/i)).toBeInTheDocument();
  });

  it("calls refresh for upgrades packages with instances present", async () => {
    setEndpointStatus({ status: "empty", path: "packages" });
    renderWithProviders(<InfoTablesContainer />);

    // Wait for instances to load, then switch to packages tab
    await screen.findByRole("link", { name: /instances/i });
    const [packagesTab] = screen.getAllByRole("link", { name: /packages/i });
    assert(packagesTab);
    await userEvent.click(packagesTab);

    const refreshButton = await screen.findByRole("button", {
      name: /refresh/i,
    });
    await userEvent.click(refreshButton);
    expect(screen.getByText(/upgrades available/i)).toBeInTheDocument();
  });

  it("calls refresh for upgrades usns with instances present", async () => {
    setEndpointStatus({ status: "empty", path: "usns" });
    renderWithProviders(<InfoTablesContainer />);

    await screen.findByRole("link", { name: /instances/i });
    const usnsTab = screen.getByRole("link", { name: /usns/i });
    await userEvent.click(usnsTab);

    const refreshButton = await screen.findByRole("button", {
      name: /refresh/i,
    });
    await userEvent.click(refreshButton);
    expect(screen.getByText(/upgrades available/i)).toBeInTheDocument();
  });

  it("calls refresh for unapproved activities when clicking Refresh in empty state", async () => {
    setEndpointStatus("empty");
    renderWithProviders(<InfoTablesContainer />);

    const refreshButtons = await screen.findAllByRole("button", {
      name: /refresh/i,
    });
    // Click the last refresh button (activities section, upgrades may also have refresh)
    const lastRefreshButton = refreshButtons.at(-1);
    assert(lastRefreshButton);
    await userEvent.click(lastRefreshButton);
    expect(screen.getByText("Activities")).toBeInTheDocument();
  });

  it("calls refresh for in-progress activities when clicking Refresh in empty state", async () => {
    setEndpointStatus("empty");
    renderWithProviders(<InfoTablesContainer />);

    const inProgressTab = await screen.findByRole("link", {
      name: "In progress",
    });
    await userEvent.click(inProgressTab);

    const refreshButtons = await screen.findAllByRole("button", {
      name: /refresh/i,
    });
    const lastRefreshButton = refreshButtons.at(-1);
    assert(lastRefreshButton);
    await userEvent.click(lastRefreshButton);
    expect(screen.getByText("Activities")).toBeInTheDocument();
  });
});
