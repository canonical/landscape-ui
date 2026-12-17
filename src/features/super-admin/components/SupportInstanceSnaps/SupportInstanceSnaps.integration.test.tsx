import AppErrorBoundary from "@/components/layout/AppErrorBoundary/AppErrorBoundary";
import { API_URL, DISPLAY_DATE_TIME_FORMAT } from "@/constants";
import date from "@/libs/date";
import { DEFAULT_PAGE_SIZE } from "@/libs/pageParamsManager";
import { setEndpointStatus } from "@/tests/controllers/controller";
import { instances } from "@/tests/mocks/instance";
import { installedSnaps } from "@/tests/mocks/snap";
import { renderWithProviders } from "@/tests/render";
import server from "@/tests/server";
import { setStaffGlobalRoles } from "@/tests/server/handlers/staffAccounts";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SupportInstanceSnaps from "./SupportInstanceSnaps";

const ACME = "acme";
const SNAPS_PATH = "computers/:computerId/snaps/installed";

const [firstSnap] = installedSnaps;
const heldSnap = installedSnaps.find(({ held_until }) => held_until);
assert(heldSnap?.held_until);

const firstPage = installedSnaps.slice(0, DEFAULT_PAGE_SIZE);
const secondPage = installedSnaps.slice(DEFAULT_PAGE_SIZE);

const tab = <SupportInstanceSnaps name={ACME} instance={instances[0]} />;

const renderTab = (routePath = "/snaps") =>
  renderWithProviders(tab, undefined, routePath, "/snaps");

const renderTabInErrorBoundary = () =>
  renderWithProviders(
    <AppErrorBoundary>{tab}</AppErrorBoundary>,
    undefined,
    "/snaps",
    "/snaps",
  );

describe("SupportInstanceSnaps (integration)", () => {
  const user = userEvent.setup();

  beforeEach(() => {
    setStaffGlobalRoles(["SupportProvider"]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows the snaps the account's tab shows for the instance", async () => {
    renderTab();

    for (const column of [
      "Name",
      "Channel",
      "Held until",
      "Version",
      "Summary",
    ]) {
      expect(
        await screen.findByRole("columnheader", { name: column }),
      ).toBeInTheDocument();
    }

    for (const { snap } of firstPage) {
      expect(
        screen.getByRole("button", { name: snap.name }),
      ).toBeInTheDocument();
    }

    const row = screen
      .getByRole("button", { name: heldSnap.snap.name })
      .closest("tr");
    assert(row);

    expect(row).toHaveTextContent(heldSnap.tracking_channel);
    expect(row).toHaveTextContent(heldSnap.version);
    expect(row).toHaveTextContent(
      date(heldSnap.held_until).format(DISPLAY_DATE_TIME_FORMAT),
    );

    // The server's count drives the pagination summary.
    expect(screen.getByText("Showing", { exact: false })).toHaveTextContent(
      `Showing ${firstPage.length} of ${installedSnaps.length}`,
    );
  });

  it("requests the account's snaps, not the caller's", async () => {
    const requestedPaths: string[] = [];

    server.use(
      http.get(`${API_URL}*`, ({ request }) => {
        requestedPaths.push(new URL(request.url).pathname);
      }),
    );

    renderTab();

    await screen.findByRole("button", { name: firstSnap.snap.name });

    const snapsPaths = requestedPaths.filter((path) => path.includes("snaps"));

    expect(snapsPaths).not.toHaveLength(0);
    for (const path of snapsPaths) {
      expect(path).toContain(
        `accounts/${ACME}/computers/${instances[0].id}/snaps/installed`,
      );
    }
  });

  it("narrows the list by the search term", async () => {
    renderTab();

    await screen.findByRole("button", { name: firstSnap.snap.name });

    await user.type(
      screen.getByRole("searchbox"),
      `${heldSnap.snap.name}{enter}`,
    );

    expect(
      await screen.findByRole("button", { name: heldSnap.snap.name }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: firstSnap.snap.name }),
    ).not.toBeInTheDocument();
  });

  it("shows the empty message for a search that matches nothing", async () => {
    renderTab("/snaps?search=no-such-snap");

    expect(
      await screen.findByText('No snaps found with the search "no-such-snap".'),
    ).toBeInTheDocument();
    expect(screen.getByRole("searchbox")).toBeInTheDocument();
  });

  it("shows the next page when pagination advances", async () => {
    renderTab();

    await screen.findByRole("button", { name: firstSnap.snap.name });

    await user.click(screen.getByRole("button", { name: "Next page" }));

    for (const { snap } of secondPage) {
      expect(
        await screen.findByRole("button", { name: snap.name }),
      ).toBeInTheDocument();
    }
    expect(
      screen.queryByRole("button", { name: firstSnap.snap.name }),
    ).not.toBeInTheDocument();
  });

  it("opens a read-only details panel without actions", async () => {
    renderTab();

    await user.click(
      await screen.findByRole("button", { name: heldSnap.snap.name }),
    );

    const title = await screen.findByText(`${heldSnap.snap.name} details`);
    const panel = title.closest("aside");
    assert(panel);
    const sidePanel = within(panel);

    // The details are lazy-loaded behind a Suspense fallback.
    expect(await sidePanel.findByText("Confinement")).toBeInTheDocument();
    for (const label of [
      "Name",
      "Channel",
      "Version",
      "Held until",
      "Summary",
      "Publisher",
    ]) {
      expect(sidePanel.getByText(label)).toBeInTheDocument();
    }
    expect(sidePanel.getByText(heldSnap.confinement)).toBeInTheDocument();
    expect(
      sidePanel.getByText(heldSnap.snap.publisher.username),
    ).toBeInTheDocument();

    expect(sidePanel.getByRole("button")).toHaveAccessibleName(
      "Close side panel",
    );
  });

  it("renders no action control and no selection in the list", async () => {
    renderTab();

    await screen.findByRole("button", { name: firstSnap.snap.name });

    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
    for (const action of ["Install", "Uninstall", "Refresh", "Hold"]) {
      expect(
        screen.queryByRole("button", { name: action }),
      ).not.toBeInTheDocument();
    }

    // One button a row: the name that opens the details.
    const [, ...bodyRows] = screen.getAllByRole("row");
    expect(
      bodyRows.map((row) => within(row).getByRole("button").textContent),
    ).toEqual(firstPage.map(({ snap }) => snap.name));
  });

  it("shows the plain empty state, without an install call to action", async () => {
    setEndpointStatus({ status: "empty", path: SNAPS_PATH });

    renderTab();

    const title = await screen.findByText("No snaps have been found yet.");
    const emptyState = title.parentElement;
    assert(emptyState);

    expect(within(emptyState).queryAllByRole("button")).toHaveLength(0);
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
  });

  it("keeps the header while the snaps load", async () => {
    server.use(
      http.get(`${API_URL}accounts/:name/${SNAPS_PATH}`, async () => {
        await delay("infinite");
      }),
    );

    renderTab();

    expect(await screen.findByRole("status")).toBeInTheDocument();
    expect(screen.getByRole("searchbox")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("fails into the error boundary when the snaps fail to load", async () => {
    vi.spyOn(console, "error").mockReturnValue(undefined);
    server.use(
      http.get(`${API_URL}accounts/:name/${SNAPS_PATH}`, () =>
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
    expect(
      screen.queryByText("No snaps have been found yet."),
    ).not.toBeInTheDocument();
  });
});
