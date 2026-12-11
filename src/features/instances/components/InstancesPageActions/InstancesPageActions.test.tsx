import * as Constants from "@/constants";
import { API_URL } from "@/constants";
import { features } from "@/tests/mocks/features";
import { getLocationDisplay, LocationDisplay } from "@/tests/LocationDisplay";
import { resetScreenSize, setScreenSize } from "@/tests/helpers";
import {
  instances,
  ubuntuInstance,
  windowsInstance,
} from "@/tests/mocks/instance";
import { renderWithProviders } from "@/tests/render";
import server from "@/tests/server";
import { generatePaginatedResponse } from "@/tests/server/handlers/_helpers";
import { cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, onTestFinished, vi } from "vitest";
import InstancesPageActions from "./InstancesPageActions";
import { pluralize } from "@/utils/_helpers";
import { setEndpointStatus } from "@/tests/controllers/controller";
import type { UbuntuProInfo } from "@/types/Instance";
import { detachUbuntuProActivity } from "@/tests/mocks/ubuntuPro";
import { DEB_MANAGEMENT_INSTANCE_LIMIT } from "@/features/packages";

const selected = instances.slice(0, 2);
const noOsInstance = {
  ...ubuntuInstance,
  distribution: null,
  distribution_info: null,
};
const overLimitSelection = Array.from(
  { length: DEB_MANAGEMENT_INSTANCE_LIMIT + 1 },
  (_, index) => ({ ...ubuntuInstance, id: index + 1 }),
);
const ubuntuProInfo = {
  result: "success",
  attached: true,
} as unknown as UbuntuProInfo;

const MENU_LABELS = [
  "Operations",
  "Grouping",
  "Ubuntu Pro",
  "Deb management",
  "Snap management",
];

const OPERATIONS_LABELS = [
  "Shut down",
  "Restart",
  "Remove from Landscape",
  "Upgrade",
  "Upgrade distributions",
  "Export selection as TSV",
  "View report",
  "Run script",
];

const GROUPING_LABELS = ["Assign access group", "Assign tag"];

const UBUNTU_PRO_LABELS = ["Attach token", "Detach token"];

const SNAP_MANAGEMENT_LABELS = [
  "Install",
  "Uninstall",
  "Refresh",
  "Hold",
  "Unhold",
  "Change channel",
];

const defaultProps: ComponentProps<typeof InstancesPageActions> = {
  isGettingInstances: false,
  selectedInstances: selected,
  isAllSelected: false,
};

const renderPageActions = (
  props: Partial<ComponentProps<typeof InstancesPageActions>> = {},
) => renderWithProviders(<InstancesPageActions {...defaultProps} {...props} />);

describe("InstancesPageActions", () => {
  beforeEach(() => {
    vi.spyOn(Constants, "TSV_EXPORTS_ENABLED", "get").mockReturnValue(true);
    setScreenSize("xxl");
    setEndpointStatus("default");
  });

  afterEach(() => {
    resetScreenSize();
    vi.restoreAllMocks();
  });

  it.each(MENU_LABELS.filter((label) => label !== "Snap management"))(
    "opens %s rightward on large screens",
    async (label) => {
      renderPageActions();

      const toggle = await screen.findByRole("button", { name: label });
      expect(toggle.closest(".p-contextual-menu")).toHaveClass(
        "p-contextual-menu--left",
      );
      await userEvent.click(toggle);

      expect(
        screen.getByRole("menu").closest(".p-contextual-menu"),
      ).toHaveClass("p-contextual-menu--left");
    },
  );

  it("opens the collapsed Actions submenus leftward", async () => {
    setScreenSize("sm");
    renderPageActions();

    await userEvent.click(screen.getByRole("button", { name: "Actions" }));
    await screen.findByRole("button", { name: "Deb management" });

    for (const label of MENU_LABELS) {
      expect(screen.getByRole("button", { name: label })).toHaveIcon(
        "chevron-left",
      );
    }
  });

  it.each([
    "Upgrade",
    "Install",
    "Uninstall",
    "Change version",
    "Hold",
    "Unhold",
  ])("shows the Deb management instance limit modal for %s", async (action) => {
    renderPageActions({ selectedInstances: overLimitSelection });

    await userEvent.click(
      await screen.findByRole("button", { name: MENU_LABELS[3] }),
    );
    await userEvent.click(screen.getByRole("menuitem", { name: action }));

    expect(
      screen.getByRole("dialog", { name: "Instance limit exceeded" }),
    ).toHaveTextContent(
      `Deb management features are only available for a selection of ${DEB_MANAGEMENT_INSTANCE_LIMIT} instances or fewer.`,
    );
  });

  it.each(["package-change-plans", "package-search-rest-api"] as const)(
    "hides Deb management when the %s feature is disabled",
    async (disabledFeature) => {
      server.use(
        http.get(`${API_URL}features`, () =>
          HttpResponse.json({
            results: features.map((feature) =>
              feature.key === disabledFeature
                ? { ...feature, enabled: false }
                : feature,
            ),
          }),
        ),
      );

      renderPageActions();

      await userEvent.click(
        screen.getByRole("button", { name: MENU_LABELS[0] }),
      );
      await screen.findByRole("menuitem", { name: /view report/i });

      expect(
        screen.queryByRole("button", { name: MENU_LABELS[3] }),
      ).not.toBeInTheDocument();
    },
  );

  it("should render correct action groups", async () => {
    renderPageActions();

    await screen.findByRole("button", { name: MENU_LABELS[3] });
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(MENU_LABELS.length);

    await userEvent.click(screen.getByRole("button", { name: MENU_LABELS[0] }));
    for (const label of OPERATIONS_LABELS) {
      expect(screen.getByRole("menuitem", { name: label })).toBeInTheDocument();
    }

    await userEvent.click(screen.getByRole("button", { name: MENU_LABELS[1] }));
    for (const label of GROUPING_LABELS) {
      expect(screen.getByRole("menuitem", { name: label })).toBeInTheDocument();
    }

    await userEvent.click(screen.getByRole("button", { name: MENU_LABELS[2] }));
    for (const label of UBUNTU_PRO_LABELS) {
      expect(screen.getByRole("menuitem", { name: label })).toBeInTheDocument();
    }

    await userEvent.click(screen.getByRole("button", { name: MENU_LABELS[4] }));
    for (const label of SNAP_MANAGEMENT_LABELS) {
      expect(screen.getByRole("menuitem", { name: label })).toBeInTheDocument();
    }
  });

  describe("Disabled and visible states", () => {
    it("should disable all groups when no instances are available to export", async () => {
      renderPageActions({ selectedInstances: [] });

      await screen.findByRole("button", { name: MENU_LABELS[3] });
      const buttons = screen.getAllByRole("button");

      expect(buttons).toHaveLength(MENU_LABELS.length);

      for (const button of buttons) {
        expect(button).toHaveClass("is-disabled");
      }
    });

    it("should disable buttons while getting instances", async () => {
      renderPageActions({
        isGettingInstances: true,
        selectedInstances: [],
      });

      await screen.findByRole("button", { name: MENU_LABELS[3] });
      const buttons = screen.getAllByRole("button");

      expect(buttons).toHaveLength(MENU_LABELS.length);

      for (const button of buttons) {
        expect(button).toHaveClass("is-disabled");
      }
    });

    it("'View report' menu item should be visible when feature enabled", async () => {
      renderPageActions();

      await userEvent.click(
        screen.getByRole("button", { name: MENU_LABELS[0] }),
      );

      const button = screen.getByRole("menuitem", { name: /view report/i });
      expect(button).toBeInTheDocument();
    });

    it("'View report' menu item should not be visible when feature disabled", async () => {
      server.use(
        http.get(`${API_URL}features`, () =>
          HttpResponse.json(
            generatePaginatedResponse({
              data: features.map((feature) =>
                feature.key === "instance-reports"
                  ? { ...feature, enabled: false }
                  : feature,
              ),
              offset: 0,
              limit: 20,
            }),
          ),
        ),
      );

      renderPageActions();

      await userEvent.click(
        screen.getByRole("button", { name: MENU_LABELS[0] }),
      );

      expect(
        screen.queryByRole("menuitem", { name: /view report/i }),
      ).not.toBeInTheDocument();
    });

    it("'Export selection as TSV' menu item should not be visible when feature disabled", async () => {
      vi.spyOn(Constants, "TSV_EXPORTS_ENABLED", "get").mockReturnValue(false);

      renderPageActions();

      await userEvent.click(
        screen.getByRole("button", { name: MENU_LABELS[0] }),
      );

      expect(
        screen.queryByRole("menuitem", {
          name: /export selection as tsv/i,
        }),
      ).not.toBeInTheDocument();
    });

    it("'Upgrade' menu item should be enabled without upgrades info", async () => {
      renderPageActions({
        selectedInstances: [
          {
            ...ubuntuInstance,
            upgrades: undefined,
          },
        ],
      });

      await userEvent.click(
        await screen.findByRole("button", { name: MENU_LABELS[0] }),
      );

      const button = screen.getByRole("menuitem", { name: /^upgrade$/i });
      expect(button).not.toHaveClass("is-disabled");
    });

    it("'Upgrade' menu item should be disabled if no upgrades are available", async () => {
      renderPageActions({
        selectedInstances: [
          {
            ...ubuntuInstance,
            alerts: [],
          },
        ],
      });

      await userEvent.click(
        await screen.findByRole("button", { name: MENU_LABELS[0] }),
      );

      const button = screen.getByRole("menuitem", { name: /^upgrade$/i });
      expect(button).toHaveClass("is-disabled");
    });

    it("'Upgrade distributions' menu item should be disabled if no release upgrades are available", async () => {
      renderPageActions({
        selectedInstances: [
          {
            ...ubuntuInstance,
            has_release_upgrades: false,
          },
        ],
      });

      await userEvent.click(
        screen.getByRole("button", { name: MENU_LABELS[0] }),
      );

      const button = screen.getByRole("menuitem", {
        name: /upgrade distributions/i,
      });
      expect(button).toHaveClass("is-disabled");
    });

    it("'Run script' menu item should be disabled if script feature is disabled", async () => {
      renderPageActions({ selectedInstances: [windowsInstance] });

      await userEvent.click(
        screen.getByRole("button", { name: MENU_LABELS[0] }),
      );

      const button = screen.getByRole("menuitem", { name: /run script/i });
      expect(button).toHaveClass("is-disabled");
    });

    it("'Run script' menu item should be enabled for an instance without a reported OS", async () => {
      renderPageActions({ selectedInstances: [noOsInstance] });

      await userEvent.click(
        screen.getByRole("button", { name: MENU_LABELS[0] }),
      );

      const button = screen.getByRole("menuitem", { name: /run script/i });
      expect(button).not.toHaveClass("is-disabled");
    });

    it("'Detach token' menu item should not be visible if pro licensing is disabled", async () => {
      setEndpointStatus({ status: "empty", path: "features" });

      renderPageActions();

      expect(
        screen.getByRole("button", { name: /attach token/i }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /detach token/i }),
      ).not.toBeInTheDocument();
    });

    it("'Replace token' menu item should be visible if instance has token", async () => {
      setEndpointStatus({ status: "empty", path: "features" });

      renderPageActions({
        selectedInstances: [
          {
            ...ubuntuInstance,
            ubuntu_pro_info: ubuntuProInfo,
          },
        ],
      });

      expect(
        screen.getByRole("button", { name: /replace token/i }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /attach token/i }),
      ).not.toBeInTheDocument();
    });

    it("'Ubuntu Pro' group should be disabled if no selected instance can hold a token", async () => {
      renderPageActions({ selectedInstances: [windowsInstance] });

      expect(
        await screen.findByRole("button", { name: MENU_LABELS[2] }),
      ).toHaveAttribute("aria-disabled", "true");
    });

    it("'Attach token' should target only the instances that can hold a token", async () => {
      renderPageActions({
        selectedInstances: [ubuntuInstance, windowsInstance],
      });

      await userEvent.click(
        await screen.findByRole("button", { name: MENU_LABELS[2] }),
      );
      await userEvent.click(
        screen.getByRole("menuitem", { name: /attach token/i }),
      );

      expect(
        screen.getByRole("heading", {
          name: "Attach Ubuntu Pro token to 1 instance",
        }),
      ).toBeInTheDocument();
    });

    it("'Detach token' should leave the Windows host out of the request", async () => {
      let capturedBody: { computer_ids: number[] } | undefined;
      server.use(
        http.post(`${API_URL}detach-token`, async ({ request }) => {
          capturedBody = (await request.json()) as { computer_ids: number[] };
          return HttpResponse.json(detachUbuntuProActivity);
        }),
      );

      renderPageActions({
        selectedInstances: [
          { ...ubuntuInstance, ubuntu_pro_info: ubuntuProInfo },
          windowsInstance,
        ],
      });

      await userEvent.click(
        await screen.findByRole("button", { name: MENU_LABELS[2] }),
      );
      await userEvent.click(
        screen.getByRole("menuitem", { name: /detach token/i }),
      );
      await userEvent.type(
        screen.getByPlaceholderText("detach ubuntu pro token"),
        "detach ubuntu pro token",
      );
      await userEvent.click(screen.getByRole("button", { name: /^detach$/i }));

      await waitFor(() => {
        expect(capturedBody?.computer_ids).toEqual([ubuntuInstance.id]);
      });
    });

    const UNSUPPORTED_MENUS = [
      [
        "Deb management",
        "None of the selected instances support deb package management.",
      ],
      [
        "Snap management",
        "None of the selected instances support snap management.",
      ],
    ];

    it.each(UNSUPPORTED_MENUS)(
      "disables %s and explains why when no selected instance supports it",
      async (label, message) => {
        renderPageActions({ selectedInstances: [windowsInstance] });

        const toggle = await screen.findByRole("button", {
          name: `${label} ${message}`,
        });
        expect(toggle).toHaveAttribute("aria-disabled", "true");

        await userEvent.hover(within(toggle).getByText(label));

        expect(await screen.findByRole("tooltip")).toHaveTextContent(message);
      },
    );

    it.each(UNSUPPORTED_MENUS)(
      "explains why %s is disabled in the collapsed Actions menu",
      async (label, message) => {
        setScreenSize("sm");
        renderPageActions({ selectedInstances: [windowsInstance] });

        await userEvent.click(screen.getByRole("button", { name: "Actions" }));
        const toggle = await screen.findByRole("button", {
          name: `${label} ${message}`,
        });
        expect(toggle).toHaveAttribute("aria-disabled", "true");

        await userEvent.hover(within(toggle).getByText(label));

        expect(await screen.findByRole("tooltip")).toHaveTextContent(message);
      },
    );

    it.each(["Deb management", "Snap management"])(
      "enables %s when some selected instances support it",
      async (label) => {
        renderPageActions({
          selectedInstances: [ubuntuInstance, windowsInstance],
        });

        expect(
          await screen.findByRole("button", { name: label }),
        ).not.toHaveAttribute("aria-disabled", "true");
      },
    );

    it.each(["Deb management", "Snap management"])(
      "disables %s without an explanation when nothing is selected",
      async (label) => {
        renderPageActions({ selectedInstances: [] });

        const toggle = await screen.findByRole("button", { name: label });
        expect(toggle).toHaveAttribute("aria-disabled", "true");
        expect(toggle).toHaveAccessibleName(label);
      },
    );

    it("'Snap management' should leave out instances without the snaps feature", async () => {
      const requestedIds: string[] = [];
      const captureSnapsRequest = ({ request }: { request: Request }) => {
        const url = new URL(request.url);
        if (request.method === "GET" && url.pathname.endsWith("/snaps")) {
          // The API client sends array params comma-joined, e.g. computer_ids=1,6.
          requestedIds.push(
            ...(url.searchParams.get("computer_ids")?.split(",") ?? []),
          );
        }
      };
      server.events.on("request:start", captureSnapsRequest);
      onTestFinished(() => {
        server.events.removeListener("request:start", captureSnapsRequest);
      });

      renderPageActions({
        selectedInstances: [ubuntuInstance, windowsInstance],
      });

      await userEvent.click(
        screen.getByRole("button", { name: MENU_LABELS[4] }),
      );
      await userEvent.click(
        screen.getByRole("menuitem", { name: "Uninstall" }),
      );
      await userEvent.click(await screen.findByRole("searchbox"));

      await waitFor(() => {
        expect(requestedIds).not.toHaveLength(0);
      });
      expect(requestedIds).toEqual([String(ubuntuInstance.id)]);
    });
  });

  describe("should proper handle button clicks", () => {
    beforeEach(() => {
      renderPageActions();
    });

    it("'Shutdown' menu item", async () => {
      await userEvent.click(
        screen.getByRole("button", { name: MENU_LABELS[0] }),
      );
      await userEvent.click(
        screen.getByRole("menuitem", { name: /shut down/i }),
      );

      const dialog = screen.getByRole("dialog", {
        name: `Shut down ${pluralize(selected.length, ["instance"], "exact")}`,
      });

      expect(dialog).toBeInTheDocument();

      await userEvent.click(
        within(dialog).getByRole("button", { name: /shut down/i }),
      );

      screen.getByText(
        `You queued ${pluralize(selected.length, ["instance"], "exact")} to be shut down.`,
      );

      expect(dialog).not.toBeInTheDocument();
    });

    it("'Restart' menu item", async () => {
      await userEvent.click(
        screen.getByRole("button", { name: MENU_LABELS[0] }),
      );
      await userEvent.click(screen.getByRole("menuitem", { name: /restart/i }));

      const dialog = screen.getByRole("dialog", {
        name: `Restart ${pluralize(selected.length, ["instance"], "exact")}`,
      });

      expect(dialog).toBeInTheDocument();

      await userEvent.click(
        within(dialog).getByRole("button", { name: /restart/i }),
      );

      screen.getByText(
        `You queued ${pluralize(selected.length, ["instance"], "exact")} to be restarted.`,
      );

      expect(dialog).not.toBeInTheDocument();
    });

    it("'Run script' menu item", async () => {
      await userEvent.click(
        screen.getByRole("button", { name: MENU_LABELS[0] }),
      );
      await userEvent.click(
        screen.getByRole("menuitem", { name: /run script/i }),
      );

      expect(
        screen.getByRole("heading", { name: /run script/i }),
      ).toBeInTheDocument();
    });

    it("'View report' menu item", async () => {
      cleanup();

      renderWithProviders(
        <>
          <InstancesPageActions {...defaultProps} />
          <LocationDisplay />
        </>,
      );

      await userEvent.click(
        screen.getByRole("button", { name: MENU_LABELS[0] }),
      );
      await userEvent.click(
        screen.getByRole("menuitem", { name: /view report/i }),
      );

      expect(getLocationDisplay()).toHaveTextContent("sidePath=report");
    });

    it("'Upgrade' menu item", async () => {
      cleanup();

      renderWithProviders(
        <>
          <InstancesPageActions {...defaultProps} />
          <LocationDisplay />
        </>,
      );

      await userEvent.click(
        await screen.findByRole("button", { name: MENU_LABELS[0] }),
      );
      await userEvent.click(
        screen.getByRole("menuitem", { name: /^upgrade$/i }),
      );

      expect(getLocationDisplay()).toHaveTextContent("sidePath=upgrades");
    });

    it("'Upgrade' menu item replaces an existing sidePath instead of appending", async () => {
      cleanup();

      renderWithProviders(
        <>
          <InstancesPageActions {...defaultProps} />
          <LocationDisplay />
        </>,
        undefined,
        "/?sidePath=report",
      );

      await userEvent.click(
        await screen.findByRole("button", { name: MENU_LABELS[0] }),
      );
      await userEvent.click(
        screen.getByRole("menuitem", { name: /^upgrade$/i }),
      );

      expect(getLocationDisplay()).toHaveTextContent("?sidePath=upgrades");
    });

    it("'Upgrade' deb management menu item opens the package upgrade form", async () => {
      await userEvent.click(
        await screen.findByRole("button", { name: MENU_LABELS[3] }),
      );
      await userEvent.click(
        screen.getByRole("menuitem", { name: /^upgrade$/i }),
      );

      expect(
        screen.getByRole("heading", {
          name: "Apply upgrades to 2 instances",
        }),
      ).toBeInTheDocument();
      expect(
        await screen.findByRole("checkbox", { name: "Toggle all packages" }),
      ).toBeInTheDocument();
    });

    it("'Upgrade distributions' menu item", async () => {
      await userEvent.click(
        screen.getByRole("button", { name: MENU_LABELS[0] }),
      );
      await userEvent.click(
        screen.getByRole("menuitem", { name: /upgrade distributions/i }),
      );

      expect(
        screen.getByRole("heading", { name: /upgrade distributions/i }),
      ).toBeInTheDocument();
    });

    it("'Remove from Landscape' menu item", async () => {
      const onRemoveSuccess = vi.fn();
      cleanup();
      renderPageActions({ onRemoveSuccess });

      await userEvent.click(
        screen.getByRole("button", { name: MENU_LABELS[0] }),
      );
      await userEvent.click(
        screen.getByRole("menuitem", { name: /remove from landscape/i }),
      );

      expect(
        screen.getByRole("heading", { name: /remove .* from Landscape/i }),
      ).toBeInTheDocument();

      await userEvent.type(
        screen.getByRole("textbox"),
        `remove ${selected.length} instances`,
      );
      await userEvent.click(screen.getByRole("button", { name: /^remove$/i }));

      await waitFor(() => {
        expect(onRemoveSuccess).toHaveBeenCalledTimes(1);
      });
    });

    it("'Assign access group' menu item", async () => {
      await userEvent.click(
        screen.getByRole("button", { name: MENU_LABELS[1] }),
      );
      await userEvent.click(
        screen.getByRole("menuitem", { name: /assign access group/i }),
      );

      expect(
        screen.getByRole("heading", { name: /assign access group/i }),
      ).toBeInTheDocument();
    });

    it("'Assign tags' menu item", async () => {
      await userEvent.click(
        screen.getByRole("button", { name: MENU_LABELS[1] }),
      );
      await userEvent.click(
        screen.getByRole("menuitem", { name: /assign tag/i }),
      );

      expect(
        screen.getByRole("heading", { name: /assign tags/i }),
      ).toBeInTheDocument();
    });

    it("'Attach token' menu item", async () => {
      await userEvent.click(
        await screen.findByRole("button", { name: MENU_LABELS[2] }),
      );
      await userEvent.click(
        screen.getByRole("menuitem", { name: /attach token/i }),
      );

      expect(
        screen.getByRole("heading", { name: /attach Ubuntu Pro token to .*/i }),
      ).toBeInTheDocument();
    });

    it("'Detach token' menu item", async () => {
      await userEvent.click(
        await screen.findByRole("button", { name: MENU_LABELS[2] }),
      );
      await userEvent.click(
        screen.getByRole("menuitem", { name: /detach token/i }),
      );

      expect(
        screen.getByRole("heading", { name: /detach Ubuntu Pro token/i }),
      ).toBeInTheDocument();
    });

    it.each([
      ["Install", "Install packages", "available"],
      ["Uninstall", "Uninstall packages", "installed"],
      ["Change version", "Change package version", "installed"],
      ["Hold", "Hold packages", "installed"],
      ["Unhold", "Unhold packages", "held"],
    ])("opens the %s package action form", async (action, title, search) => {
      await userEvent.click(
        await screen.findByRole("button", { name: MENU_LABELS[3] }),
      );
      await userEvent.click(screen.getByRole("menuitem", { name: action }));

      expect(
        await screen.findByRole("heading", { name: title }),
      ).toBeInTheDocument();
      expect(
        await screen.findByPlaceholderText(`Search ${search} packages`),
      ).toBeInTheDocument();
    });

    it("'Install' snap menu item", async () => {
      await userEvent.click(
        await screen.findByRole("button", { name: MENU_LABELS[4] }),
      );
      await userEvent.click(screen.getByRole("menuitem", { name: "Install" }));

      expect(
        screen.getByRole("heading", { name: /install snap/i }),
      ).toBeInTheDocument();
    });

    it("'Uninstall' snap menu item", async () => {
      await userEvent.click(
        await screen.findByRole("button", { name: MENU_LABELS[4] }),
      );
      await userEvent.click(
        screen.getByRole("menuitem", { name: "Uninstall" }),
      );

      expect(
        screen.getByRole("heading", { name: /uninstall snap/i }),
      ).toBeInTheDocument();
    });

    it("'Refresh' snap menu item", async () => {
      await userEvent.click(
        await screen.findByRole("button", { name: MENU_LABELS[4] }),
      );
      await userEvent.click(screen.getByRole("menuitem", { name: "Refresh" }));

      expect(
        screen.getByRole("heading", { name: /refresh snap/i }),
      ).toBeInTheDocument();
    });

    it("'Hold' snap menu item", async () => {
      await userEvent.click(
        await screen.findByRole("button", { name: MENU_LABELS[4] }),
      );
      await userEvent.click(screen.getByRole("menuitem", { name: "Hold" }));

      expect(
        screen.getByRole("heading", { name: /hold snap/i }),
      ).toBeInTheDocument();
    });

    it("'Unhold' snap menu item", async () => {
      await userEvent.click(
        await screen.findByRole("button", { name: MENU_LABELS[4] }),
      );
      await userEvent.click(screen.getByRole("menuitem", { name: "Unhold" }));

      expect(
        screen.getByRole("heading", { name: /unhold snap/i }),
      ).toBeInTheDocument();
    });

    it("'Change channel' snap menu item", async () => {
      await userEvent.click(
        await screen.findByRole("button", { name: MENU_LABELS[4] }),
      );
      await userEvent.click(
        screen.getByRole("menuitem", { name: "Change channel" }),
      );

      expect(
        screen.getByRole("heading", { name: /change snap channel/i }),
      ).toBeInTheDocument();
    });
  });

  it("handles click for 'Replace token' menu item", async () => {
    renderPageActions({
      selectedInstances: [
        {
          ...ubuntuInstance,
          ubuntu_pro_info: ubuntuProInfo,
        },
      ],
    });

    await userEvent.click(
      await screen.findByRole("button", { name: MENU_LABELS[2] }),
    );
    await userEvent.click(
      screen.getByRole("menuitem", { name: /replace token/i }),
    );

    expect(
      screen.getByRole("heading", { name: /replace Ubuntu Pro token/i }),
    ).toBeInTheDocument();
  });

  it("'Export' menu item pushes sidePath=export", async () => {
    renderWithProviders(
      <>
        <InstancesPageActions {...defaultProps} />
        <LocationDisplay />
      </>,
    );

    await userEvent.click(screen.getByRole("button", { name: MENU_LABELS[0] }));
    await userEvent.click(
      screen.getByRole("menuitem", { name: /^export selection as tsv$/i }),
    );

    expect(getLocationDisplay()).toHaveTextContent("sidePath=export");
  });

  it("'Export' menu item does not append duplicate export sidePath", async () => {
    renderWithProviders(
      <>
        <InstancesPageActions {...defaultProps} />
        <LocationDisplay />
      </>,
      undefined,
      "/?sidePath=export",
    );

    await userEvent.click(screen.getByRole("button", { name: MENU_LABELS[0] }));
    await userEvent.click(
      screen.getByRole("menuitem", { name: /^export selection as tsv$/i }),
    );

    expect(getLocationDisplay()).toHaveTextContent("sidePath=export");
    expect(getLocationDisplay()).not.toHaveTextContent(
      "sidePath=export,export",
    );
  });

  describe("Run script form warning", () => {
    it("uses the single-instance OS warning when one instance without a reported OS is selected", async () => {
      renderPageActions({
        selectedInstances: [noOsInstance],
      });

      await userEvent.click(
        screen.getByRole("button", { name: MENU_LABELS[0] }),
      );
      await userEvent.click(
        screen.getByRole("menuitem", { name: /Run script/i }),
      );

      expect(
        await screen.findByText("Operating system not reported"),
      ).toBeInTheDocument();
      expect(screen.queryByText(/this script will/i)).not.toBeInTheDocument();
    });

    it("warns about the OS and counts an instance without a reported OS as eligible", async () => {
      renderPageActions({
        selectedInstances: [noOsInstance, windowsInstance],
      });

      await userEvent.click(
        screen.getByRole("button", { name: MENU_LABELS[0] }),
      );
      await userEvent.click(
        screen.getByRole("menuitem", { name: /Run script/i }),
      );

      expect(
        await screen.findByText(
          "Operating system not reported on one or more instances",
        ),
      ).toBeInTheDocument();
      const summaryItems = screen.getAllByRole("listitem");
      expect(summaryItems).toHaveLength(2);
      expect(summaryItems[0]).toHaveTextContent("run on 1 instance");
      expect(summaryItems[1]).toHaveTextContent("not run on 1 instance");
    });

    it("should appear when some invalid instances are selected", async () => {
      const startIdx = 9;
      const endIdx = 12;

      renderPageActions({
        selectedInstances: instances.slice(startIdx, endIdx),
      });

      await userEvent.click(
        screen.getByRole("button", { name: MENU_LABELS[0] }),
      );

      await userEvent.click(
        screen.getByRole("menuitem", { name: /Run script/i }),
      );

      expect(await screen.findByText(/this script will/i)).toBeInTheDocument();
    });
  });
});
