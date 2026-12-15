import { AppErrorBoundary } from "@/components/layout/AppErrorBoundary";
import { NO_DATA_TEXT } from "@/components/layout/NoData";
import { API_URL, DISPLAY_DATE_TIME_FORMAT } from "@/constants";
import type { StaffAccount } from "@/features/super-admin";
import date from "@/libs/date";
import { PATHS, ROUTES } from "@/libs/routes";
import { setEndpointStatus } from "@/tests/controllers/controller";
import { authResponse } from "@/tests/mocks/auth";
import { features } from "@/tests/mocks/features";
import { createStaffAccounts } from "@/tests/mocks/staffAccounts";
import { renderWithProviders } from "@/tests/render";
import server from "@/tests/server";
import { ENDPOINT_STATUS_API_ERROR_MESSAGE } from "@/tests/server/handlers/_constants";
import { setStaffGlobalRoles } from "@/tests/server/handlers/staffAccounts";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AccountDetailPage from "./AccountDetailPage";

// Super admin mode only exists on SaaS; the deployment mode is not under
// test here.
vi.mock("@/hooks/useEnv", () => import("@/tests/mocks/env"));

const ROUTE_PATTERN = `/${PATHS.superAdmin.root}/${PATHS.superAdmin.account}`;

const getAccount = (name: string): StaffAccount => {
  const account = createStaffAccounts().find(
    (staffAccount) => staffAccount.account === name,
  );

  assert(account);

  return account;
};

const getFeatureName = (databaseKey: number): string => {
  const feature = features.find(
    ({ database_key }) => database_key === databaseKey,
  );

  assert(feature);

  return feature.name;
};

const signedInStatus = (globalRoles: string[]) => ({
  status: "variant" as const,
  path: "me",
  response: { ...authResponse, global_roles: globalRoles },
});

/** Signs in a staff member with `globalRoles`, for the app and for the mock API. */
const signInAs = (globalRoles: string[]) => {
  setStaffGlobalRoles(globalRoles);
  setEndpointStatus(signedInStatus(globalRoles));
};

const renderAccount = (name: string, tab?: string) =>
  renderWithProviders(
    <AccountDetailPage />,
    undefined,
    ROUTES.superAdmin.account(name, tab ? { tab } : undefined),
    ROUTE_PATTERN,
  );

const findSection = async (title: string) => {
  const heading = await screen.findByRole("heading", { name: title });
  const section = heading.closest("section");

  assert(section);

  return within(section);
};

/** Records the body of every account PATCH, then lets the mock API handle it. */
const recordPatches = (name: string): unknown[] => {
  const bodies: unknown[] = [];

  server.use(
    http.patch(`${API_URL}accounts/${name}`, async ({ request }) => {
      bodies.push(await request.clone().json());
    }),
  );

  return bodies;
};

/** A feature's switch, once it is usable: auth has loaded and no change is in flight. */
const findEnabledSwitch = async (featureName: string) => {
  await waitFor(() => {
    expect(screen.getByRole("switch", { name: featureName })).toBeEnabled();
  });

  return screen.getByRole("switch", { name: featureName });
};

describe("AccountDetailPage (integration)", () => {
  const user = userEvent.setup();

  /** Clicks a feature's switch and returns the confirmation dialog it opens. */
  const requestChange = async (databaseKey: number) => {
    await user.click(await findEnabledSwitch(getFeatureName(databaseKey)));

    return within(await screen.findByRole("dialog"));
  };

  /** Changes a feature and confirms it. */
  const changeFeature = async (
    databaseKey: number,
    action: "Enable" | "Disable",
  ) => {
    const dialog = await requestChange(databaseKey);

    await user.click(dialog.getByRole("button", { name: action }));
  };

  beforeEach(() => {
    signInAs(["AccountManager"]);
  });

  it("renders the tabs with Info selected", async () => {
    renderAccount("acme");

    const nav = within(
      await screen.findByRole("navigation", { name: "Account details" }),
    );
    const tabs = nav.getAllByRole("link");

    expect(tabs.map((tab) => tab.textContent)).toEqual([
      "Info",
      "Administrators",
      "Licenses",
      "Features",
      "WSL",
    ]);
    expect(nav.getByRole("link", { name: "Info" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("renders the status and the details of the account on the Info tab", async () => {
    // Its subdomain differs from its name, so each can be found by its text.
    const account = getAccount("jane-free-1");

    renderAccount(account.account);

    expect(
      await screen.findByRole("heading", { name: account.company, level: 2 }),
    ).toBeInTheDocument();

    const status = await findSection("Status");

    expect(status.getByText("Active")).toBeInTheDocument();
    expect(status.getByText(String(account.computers))).toBeInTheDocument();
    expect(
      status.getByText(
        date(account.last_login_time).format(DISPLAY_DATE_TIME_FORMAT),
      ),
    ).toBeInTheDocument();

    const details = await findSection("Account details");

    expect(details.getByText(account.account)).toBeInTheDocument();
    expect(details.getByText(account.company)).toBeInTheDocument();
    expect(details.getByText(String(account.subdomain))).toBeInTheDocument();
    expect(
      details.getByText(
        date(account.creation_time).format(DISPLAY_DATE_TIME_FORMAT),
      ),
    ).toBeInTheDocument();
  });

  it("falls back to the Info tab for an unknown tab", async () => {
    renderAccount("acme", "no-such-tab");

    expect(await screen.findByRole("link", { name: "Info" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("heading", { name: "Status" })).toBeInTheDocument();
  });

  it("links back to the accounts list", async () => {
    renderAccount("acme");

    expect(
      await screen.findByRole("link", { name: "Accounts" }),
    ).toHaveAttribute("href", ROUTES.superAdmin.accounts());
  });

  it("switches to the Administrators tab", async () => {
    const account = getAccount("acme");
    const [administrator] = account.administrators;

    assert(administrator);

    renderAccount(account.account);

    const administratorsTab = await screen.findByRole("link", {
      name: "Administrators",
    });
    await user.click(administratorsTab);

    expect(await screen.findByText(administrator.name)).toBeInTheDocument();
    expect(screen.getByText(administrator.email)).toBeInTheDocument();
    expect(administratorsTab).toHaveAttribute("aria-current", "page");
    expect(
      screen.queryByRole("heading", { name: "Status" }),
    ).not.toBeInTheDocument();
  });

  it("renders the licenses on the Licenses tab", async () => {
    const account = getAccount("acme");
    const [license] = account.licenses;

    assert(license);

    renderAccount(account.account, "licenses");

    const panel = within(await screen.findByRole("table"));

    expect(panel.getByText(license.type)).toBeInTheDocument();
    expect(panel.getByText(String(license.seats))).toBeInTheDocument();
    expect(
      panel.getByText(date(license.expires).format(DISPLAY_DATE_TIME_FORMAT)),
    ).toBeInTheDocument();
  });

  it("renders the empty message for an account without licenses", async () => {
    renderAccount("initech", "licenses");

    expect(
      await screen.findByText("This account has no licenses."),
    ).toBeInTheDocument();
  });

  it("renders a disabled account with its reason and without a last login", async () => {
    const account = getAccount("initech");

    renderAccount(account.account);

    const status = await findSection("Status");

    expect(status.getByText("Disabled")).toBeInTheDocument();
    expect(
      status.getByText(String(account.disabled_reason)),
    ).toBeInTheDocument();
    expect(status.getByText(NO_DATA_TEXT)).toBeInTheDocument();
  });

  it("takes the feature state from the account, not from the registry's enabled bit", async () => {
    const account = getAccount("acme");

    renderAccount(account.account, "features");

    // Every registry entry is `enabled: true` for the caller's own account.
    for (const feature of features) {
      const featureSwitch = await screen.findByRole("switch", {
        name: feature.name,
      });

      if (account.enabled_features.includes(feature.database_key)) {
        expect(featureSwitch).toBeChecked();
      } else {
        expect(featureSwitch).not.toBeChecked();
      }
    }
  });

  it("asks for confirmation before changing a feature", async () => {
    const account = getAccount("acme");
    const patches = recordPatches(account.account);

    renderAccount(account.account, "features");

    const dialog = await requestChange(5);

    expect(
      dialog.getByRole("heading", { name: `Enable ${getFeatureName(5)}` }),
    ).toBeInTheDocument();
    expect(dialog.getByText(account.company)).toBeInTheDocument();
    expect(patches).toEqual([]);
    expect(
      screen.getByRole("switch", { name: getFeatureName(5) }),
    ).not.toBeChecked();
  });

  it("changes nothing when the confirmation is cancelled", async () => {
    const patches = recordPatches("acme");

    renderAccount("acme", "features");

    const dialog = await requestChange(4);

    await user.click(dialog.getByRole("button", { name: "Cancel" }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(patches).toEqual([]);
    expect(
      screen.getByRole("switch", { name: getFeatureName(4) }),
    ).toBeChecked();
  });

  it("sends the full replacement set when a feature is enabled", async () => {
    const patches = recordPatches("acme");

    renderAccount("acme", "features");

    await changeFeature(5, "Enable");

    await waitFor(() => {
      expect(patches).toEqual([{ enabled_features: [4, 5, 7] }]);
    });
    await waitFor(() => {
      expect(
        screen.getByRole("switch", { name: getFeatureName(5) }),
      ).toBeChecked();
    });
  });

  it("sends the full replacement set when a feature is disabled", async () => {
    const patches = recordPatches("acme");

    renderAccount("acme", "features");

    await changeFeature(4, "Disable");

    await waitFor(() => {
      expect(patches).toEqual([{ enabled_features: [7] }]);
    });
    await waitFor(() => {
      expect(
        screen.getByRole("switch", { name: getFeatureName(4) }),
      ).not.toBeChecked();
    });
  });

  it("leaves out enabled keys the registry no longer knows", async () => {
    const account = getAccount("acme");

    // 9 was retired from the registry; the server rejects it in a PATCH.
    setEndpointStatus([
      signedInStatus(["AccountManager"]),
      {
        status: "variant",
        path: "accounts/:name",
        response: { ...account, enabled_features: [4, 9] },
      },
    ]);
    const patches = recordPatches("acme");

    renderAccount("acme", "features");

    await changeFeature(5, "Enable");

    await waitFor(() => {
      expect(patches).toEqual([{ enabled_features: [4, 5] }]);
    });
  });

  it("restores the switch when the change is rejected", async () => {
    setEndpointStatus([
      signedInStatus(["AccountManager"]),
      { status: "error", path: "editAccount" },
    ]);

    renderAccount("acme", "features");

    await changeFeature(5, "Enable");

    expect(
      await screen.findByText(ENDPOINT_STATUS_API_ERROR_MESSAGE),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(
        screen.getByRole("switch", { name: getFeatureName(5) }),
      ).not.toBeChecked();
    });
  });

  it("disables the switches for read-tier staff", async () => {
    signInAs(["SupportProvider"]);

    renderAccount("acme", "features");

    expect(
      await screen.findByText("Only account managers can change features."),
    ).toBeInTheDocument();

    for (const feature of features) {
      expect(
        await screen.findByRole("switch", { name: feature.name }),
      ).toBeDisabled();
    }
  });

  it("handles an account that does not exist", async () => {
    renderAccount("no-such-account");

    expect(await screen.findByText("Account not found")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to accounts" }),
    ).toHaveAttribute("href", ROUTES.superAdmin.accounts());
    expect(
      screen.queryByRole("navigation", { name: "Account details" }),
    ).not.toBeInTheDocument();
  });

  it("surfaces an account request that fails for another reason", async () => {
    setEndpointStatus([
      signedInStatus(["AccountManager"]),
      { status: "error", path: "accounts/:name" },
    ]);

    renderWithProviders(
      <AppErrorBoundary>
        <AccountDetailPage />
      </AppErrorBoundary>,
      undefined,
      ROUTES.superAdmin.account("acme"),
      ROUTE_PATTERN,
    );

    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
    expect(screen.queryByText("Account not found")).not.toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
  });
});
