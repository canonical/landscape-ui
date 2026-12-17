import AppErrorBoundary from "@/components/layout/AppErrorBoundary/AppErrorBoundary";
import { API_URL } from "@/constants";
import { MAX_USERS_LIMIT } from "@/features/users";
import { DEFAULT_PAGE_SIZE } from "@/libs/pageParamsManager";
import { setEndpointStatus } from "@/tests/controllers/controller";
import { instances } from "@/tests/mocks/instance";
import { users } from "@/tests/mocks/user";
import { userGroups } from "@/tests/mocks/userGroup";
import { renderWithProviders } from "@/tests/render";
import server from "@/tests/server";
import { setStaffGlobalRoles } from "@/tests/server/handlers/staffAccounts";
import type { User } from "@/types/User";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SupportInstanceUsers from "./SupportInstanceUsers";

const ACME = "acme";
const [instance] = instances;
assert(instance);

const unlockedUser = users.find(
  ({ enabled, pending_activity }) => enabled && !pending_activity,
);
const lockedUser = users.find(
  ({ enabled, pending_activity }) => !enabled && !pending_activity,
);
const pendingUser = users.find(({ pending_activity }) => pending_activity);
assert(unlockedUser && lockedUser && pendingUser?.pending_activity);
const pendingActivity = pendingUser.pending_activity;

const primaryGroup = userGroups.find(
  ({ gid }) => gid === unlockedUser.primary_gid,
);
assert(primaryGroup);

const makeUsers = (length: number): User[] =>
  Array.from({ length }, (_, index) => ({
    ...unlockedUser,
    uid: 1000 + index,
    username: `account-${index}`,
    name: `Account ${index}`,
  }));

const setUsers = (results: User[], count = results.length) => {
  setEndpointStatus({
    status: "variant",
    path: "users",
    response: { count, results, next: null, previous: null },
  });
};

const tab = <SupportInstanceUsers name={ACME} instance={instance} />;

const renderTab = (routePath = "/users") =>
  renderWithProviders(tab, undefined, routePath, "/users");

const renderTabInErrorBoundary = () =>
  renderWithProviders(
    <AppErrorBoundary>{tab}</AppErrorBoundary>,
    undefined,
    "/users",
    "/users",
  );

const findUserRow = async ({ username }: User) => {
  const button = await screen.findByRole("button", { name: username });
  const row = button.closest("tr");
  assert(row);

  return row;
};

const getIconHref = (row: HTMLElement) =>
  row.querySelector("use")?.getAttribute("href");

describe("SupportInstanceUsers (integration)", () => {
  const user = userEvent.setup();

  beforeEach(() => {
    setStaffGlobalRoles(["SupportProvider"]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows the users the account's tab shows for the instance", async () => {
    renderTab();

    for (const column of ["Username", "Status", "UID", "Full name"]) {
      expect(
        await screen.findByRole("columnheader", { name: column }),
      ).toBeInTheDocument();
    }

    const [, ...bodyRows] = screen.getAllByRole("row");
    expect(bodyRows).toHaveLength(users.length);

    const row = await findUserRow(unlockedUser);
    expect(row).toHaveTextContent("Unlocked");
    expect(row).toHaveTextContent(`${unlockedUser.uid}`);
    expect(row).toHaveTextContent(unlockedUser.name ?? "");

    expect(await findUserRow(lockedUser)).toHaveTextContent("Locked");
    expect(await findUserRow(pendingUser)).toHaveTextContent(
      `Pending activity to ${pendingActivity.operation}`,
    );

    expect(screen.getByText("Showing", { exact: false })).toHaveTextContent(
      `Showing ${users.length} of ${users.length}`,
    );
  });

  it("tells the statuses apart by icon shape, not only by colour", async () => {
    renderTab();

    const icons = [
      getIconHref(await findUserRow(unlockedUser)),
      getIconHref(await findUserRow(lockedUser)),
      getIconHref(await findUserRow(pendingUser)),
    ];

    expect(icons.every(Boolean)).toBe(true);
    expect(new Set(icons).size).toBe(icons.length);
  });

  it("requests every user of the account's instance, not the caller's", async () => {
    const requests: URL[] = [];

    server.use(
      http.get(`${API_URL}*`, ({ request }) => {
        requests.push(new URL(request.url));
      }),
    );

    renderTab();

    await findUserRow(unlockedUser);

    const usersRequests = requests.filter(({ pathname }) =>
      pathname.endsWith("/users"),
    );

    expect(usersRequests).not.toHaveLength(0);
    for (const { pathname, searchParams } of usersRequests) {
      expect(pathname).toContain(`accounts/${ACME}/users`);
      expect(searchParams.get("computer_id")).toBe(`${instance.id}`);
      expect(searchParams.get("limit")).toBe(`${MAX_USERS_LIMIT}`);
    }
  });

  it("narrows the list by username or full name", async () => {
    setUsers([
      { ...unlockedUser, uid: 1, username: "jdoe", name: "Jane Doe" },
      { ...unlockedUser, uid: 2, username: "rroe", name: "Richard Roe" },
    ]);

    renderTab();

    await screen.findByRole("button", { name: "jdoe" });

    await user.type(screen.getByRole("searchbox"), "richard{enter}");

    expect(
      await screen.findByRole("button", { name: "rroe" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "jdoe" }),
    ).not.toBeInTheDocument();

    await user.clear(screen.getByRole("searchbox"));
    await user.type(screen.getByRole("searchbox"), "JDOE{enter}");

    expect(
      await screen.findByRole("button", { name: "jdoe" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "rroe" }),
    ).not.toBeInTheDocument();
  });

  it("shows the empty message for a search that matches nothing", async () => {
    renderTab("/users?search=no-such-user");

    expect(
      await screen.findByText('No users found with the search "no-such-user".'),
    ).toBeInTheDocument();
    expect(screen.getByRole("searchbox")).toBeInTheDocument();
  });

  it("pages through the users it has loaded", async () => {
    const manyUsers = makeUsers(DEFAULT_PAGE_SIZE + 5);
    setUsers(manyUsers);

    renderTab();

    await screen.findByRole("button", { name: "account-0" });

    const [, ...firstPageRows] = screen.getAllByRole("row");
    expect(firstPageRows).toHaveLength(DEFAULT_PAGE_SIZE);
    expect(screen.getByText("Showing", { exact: false })).toHaveTextContent(
      `Showing ${DEFAULT_PAGE_SIZE} of ${manyUsers.length}`,
    );

    await user.click(screen.getByRole("button", { name: "Next page" }));

    expect(
      await screen.findByRole("button", {
        name: `account-${DEFAULT_PAGE_SIZE}`,
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "account-0" }),
    ).not.toBeInTheDocument();
  });

  it("says so when the instance has more users than it loads", async () => {
    setUsers(makeUsers(3), MAX_USERS_LIMIT + 1);

    renderTab();

    expect(
      await screen.findByText(
        `Showing the first ${MAX_USERS_LIMIT} of ${MAX_USERS_LIMIT + 1} users`,
      ),
    ).toBeInTheDocument();
  });

  it("opens a read-only details panel without actions", async () => {
    renderTab();

    await user.click(
      await screen.findByRole("button", { name: unlockedUser.username }),
    );

    const title = await screen.findByText("User details");
    const panel = title.closest("aside");
    assert(panel);
    const sidePanel = within(panel);

    // The details are lazy-loaded behind a Suspense fallback.
    expect(await sidePanel.findByText("Primary group")).toBeInTheDocument();
    for (const label of [
      "Username",
      "Name",
      "Status",
      "Additional groups",
      "Location",
      "Home phone",
      "Work phone",
    ]) {
      expect(sidePanel.getByText(label)).toBeInTheDocument();
    }

    expect(await sidePanel.findByText(primaryGroup.name)).toBeInTheDocument();
    expect(
      sidePanel.getByText(unlockedUser.location ?? ""),
    ).toBeInTheDocument();
    expect(sidePanel.queryByText("Password")).not.toBeInTheDocument();
    expect(sidePanel.queryByText("Pending activity")).not.toBeInTheDocument();

    for (const action of ["Edit", "Lock", "Unlock", "Delete"]) {
      expect(
        sidePanel.queryByRole("button", { name: action }),
      ).not.toBeInTheDocument();
    }
  });

  it("shows a user's pending activity in the details", async () => {
    renderTab();

    await user.click(
      await screen.findByRole("button", { name: pendingUser.username }),
    );

    const title = await screen.findByText("User details");
    const panel = title.closest("aside");
    assert(panel);
    const sidePanel = within(panel);

    expect(await sidePanel.findByText("Pending activity")).toBeInTheDocument();
    expect(sidePanel.getByText(pendingActivity.summary)).toBeInTheDocument();
  });

  it("requests the groups of the account's instance for the details", async () => {
    const requestedPaths: string[] = [];

    server.use(
      http.get(`${API_URL}*`, ({ request }) => {
        requestedPaths.push(new URL(request.url).pathname);
      }),
    );

    renderTab();

    await user.click(
      await screen.findByRole("button", { name: unlockedUser.username }),
    );

    const panel = (await screen.findByText("User details")).closest("aside");
    assert(panel);
    await within(panel).findByText(primaryGroup.name);

    const groupsPaths = requestedPaths.filter((path) =>
      path.endsWith("/groups"),
    );
    const instancePath = `accounts/${ACME}/computers/${instance.id}`;

    expect(groupsPaths).toHaveLength(2);
    expect(groupsPaths).toEqual(
      expect.arrayContaining([
        expect.stringContaining(`${instancePath}/groups`),
        expect.stringContaining(
          `${instancePath}/users/${unlockedUser.username}/groups`,
        ),
      ]),
    );
  });

  it("renders no action control and no selection in the list", async () => {
    renderTab();

    await findUserRow(unlockedUser);

    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
    expect(
      screen.queryByRole("columnheader", { name: "Actions" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Add user" }),
    ).not.toBeInTheDocument();

    // One button a row: the username that opens the details.
    const [, ...bodyRows] = screen.getAllByRole("row");
    expect(
      bodyRows.map((row) => within(row).getByRole("button").textContent),
    ).toEqual(users.map(({ username }) => username));
  });

  it("shows the plain empty state, without an add user call to action", async () => {
    setEndpointStatus({ status: "empty", path: "users" });

    renderTab();

    const title = await screen.findByText("No users found");
    const emptyState = title.parentElement;
    assert(emptyState);

    expect(within(emptyState).queryAllByRole("button")).toHaveLength(0);
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
  });

  it("shows a loading state while the users load", async () => {
    server.use(
      http.get(`${API_URL}accounts/:name/users`, async () => {
        await delay("infinite");
      }),
    );

    renderTab();

    expect(await screen.findByRole("status")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("fails into the error boundary when the users fail to load", async () => {
    vi.spyOn(console, "error").mockReturnValue(undefined);
    server.use(
      http.get(`${API_URL}accounts/:name/users`, () =>
        HttpResponse.json({ message: "Internal error" }, { status: 500 }),
      ),
    );

    renderTabInErrorBoundary();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Something went wrong",
    );
  });

  it("fails into the error boundary when the caller lacks staff read access", async () => {
    vi.spyOn(console, "error").mockReturnValue(undefined);
    setStaffGlobalRoles([]);

    renderTabInErrorBoundary();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Something went wrong",
    );
    expect(screen.queryByText("No users found")).not.toBeInTheDocument();
  });
});
