import AppErrorBoundary from "@/components/layout/AppErrorBoundary/AppErrorBoundary";
import { API_URL } from "@/constants";
import { DEFAULT_PAGE_SIZE } from "@/libs/pageParamsManager";
import { setEndpointStatus } from "@/tests/controllers/controller";
import { ubuntuInstance } from "@/tests/mocks/instance";
import { usnPackages, usns } from "@/tests/mocks/usn";
import { renderWithProviders } from "@/tests/render";
import server from "@/tests/server";
import { setStaffGlobalRoles } from "@/tests/server/handlers/staffAccounts";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import SupportInstanceSecurityIssues from "./SupportInstanceSecurityIssues";

const ACME = "acme";
const [firstUsn, secondUsn] = usns;
const API_PATH = new URL(API_URL, "http://localhost").pathname;
const LIST_URL = `${API_URL}accounts/${ACME}/usns`;

const renderTab = (routePath = "/security-issues") =>
  renderWithProviders(
    <SupportInstanceSecurityIssues name={ACME} instance={ubuntuInstance} />,
    undefined,
    routePath,
    "/security-issues",
  );

const renderTabInErrorBoundary = (routePath = "/security-issues") =>
  renderWithProviders(
    <AppErrorBoundary>
      <SupportInstanceSecurityIssues name={ACME} instance={ubuntuInstance} />
    </AppErrorBoundary>,
    undefined,
    routePath,
    "/security-issues",
  );

/** Records every request the tab sends while `run` is awaited. */
const captureRequests = async (run: () => Promise<void>) => {
  const requests: Request[] = [];
  const capture = ({ request }: { request: Request }) => {
    requests.push(request.clone());
  };

  server.events.on("request:start", capture);

  try {
    await run();
  } finally {
    server.events.removeListener("request:start", capture);
  }

  return requests;
};

// Axios may send an array as `computer_ids` or `computer_ids[]`.
const getComputerIds = (url: URL) =>
  [...url.searchParams]
    .filter(([key]) => key.startsWith("computer_ids"))
    .map(([, value]) => value);

describe("SupportInstanceSecurityIssues (integration)", () => {
  const user = userEvent.setup();

  beforeEach(() => {
    setStaffGlobalRoles(["SupportProvider"]);
  });

  afterEach(() => {
    setEndpointStatus("default");
  });

  it("shows the same security issues the account's tab shows for the instance", async () => {
    renderTab();

    for (const column of [
      "USN",
      "CVE(s)",
      "Date published",
      "Affected packages",
    ]) {
      expect(
        await screen.findByRole("columnheader", { name: column }),
      ).toBeInTheDocument();
    }

    for (const { usn } of usns.slice(0, DEFAULT_PAGE_SIZE)) {
      expect(screen.getByRole("link", { name: usn })).toHaveAttribute(
        "href",
        expect.stringContaining(usn),
      );
    }

    expect(
      screen.getByText(`Showing ${DEFAULT_PAGE_SIZE} of ${usns.length}`, {
        exact: false,
      }),
    ).toBeInTheDocument();
  });

  it("reads the instance's security issues from the account in the address", async () => {
    const requests = await captureRequests(async () => {
      renderTab();
      await screen.findByRole("link", { name: firstUsn.usn });
    });

    const urls = requests.map(({ url }) => new URL(url));
    const listUrl = urls.find(
      ({ pathname }) => pathname === `${API_PATH}accounts/${ACME}/usns`,
    );

    assert(listUrl);
    expect(getComputerIds(listUrl)).toEqual([String(ubuntuInstance.id)]);
    expect(listUrl.searchParams.get("limit")).toBe(String(DEFAULT_PAGE_SIZE));
    expect(listUrl.searchParams.get("offset")).toBe("0");
    expect(listUrl.searchParams.get("show_packages")).toBe("false");
    expect(urls.map(({ pathname }) => pathname)).not.toContain(
      `${API_PATH}usns`,
    );
  });

  it("narrows the list by the search term", async () => {
    renderTab();

    await screen.findByRole("link", { name: secondUsn.usn });

    await user.type(screen.getByRole("searchbox"), `${firstUsn.usn}{enter}`);

    expect(
      await screen.findByRole("link", { name: firstUsn.usn }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: secondUsn.usn }),
    ).not.toBeInTheDocument();
  });

  it("shows the empty message for a search that matches nothing", async () => {
    renderTab("/security-issues?search=no-such-usn");

    expect(
      await screen.findByText(
        'No security issues found with the search "no-such-usn"',
      ),
    ).toBeInTheDocument();
  });

  it("requests the next page when pagination advances", async () => {
    const nextUsn = usns[DEFAULT_PAGE_SIZE];
    assert(nextUsn);

    renderTab();

    await screen.findByRole("link", { name: firstUsn.usn });

    const requests = await captureRequests(async () => {
      await user.click(screen.getByRole("button", { name: "Next page" }));
      await screen.findByRole("link", { name: nextUsn.usn });
    });

    expect(
      requests.map(({ url }) => new URL(url).searchParams.get("offset")),
    ).toContain(String(DEFAULT_PAGE_SIZE));
    expect(
      screen.queryByRole("link", { name: firstUsn.usn }),
    ).not.toBeInTheDocument();
  });

  it("shows the packages a security issue affects on the instance", async () => {
    const [firstPackage, secondPackage] = usnPackages;
    assert(firstPackage && secondPackage);

    renderTab();

    await screen.findByRole("link", { name: firstUsn.usn });

    const requests = await captureRequests(async () => {
      const [showPackages] = screen.getAllByRole("button", {
        name: "Show packages",
      });
      assert(showPackages);
      await user.click(showPackages);
      await screen.findByText(firstPackage.name);
    });

    expect(screen.getByText(secondPackage.name)).toBeInTheDocument();
    expect(
      screen.getByText(firstUsn.usn, { selector: "b" }),
    ).toBeInTheDocument();

    const packagesUrl = requests
      .map(({ url }) => new URL(url))
      .find(
        ({ pathname }) =>
          pathname === `${API_PATH}accounts/${ACME}/usns/${firstUsn.usn}`,
      );
    assert(packagesUrl);
    expect(getComputerIds(packagesUrl)).toEqual([String(ubuntuInstance.id)]);

    await user.click(screen.getByRole("button", { name: "Hide packages" }));

    expect(screen.queryByText(firstPackage.name)).not.toBeInTheDocument();
  });

  it("shows a failed packages request in the row and keeps the list", async () => {
    setEndpointStatus({ status: "error", path: "usns/:usnName" });

    renderTabInErrorBoundary();

    await screen.findByRole("link", { name: firstUsn.usn });

    const [showPackages] = screen.getAllByRole("button", {
      name: "Show packages",
    });
    assert(showPackages);
    await user.click(showPackages);

    expect(
      await screen.findByText("Could not load the affected packages."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: secondUsn.usn }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Something went wrong")).not.toBeInTheDocument();
  });

  it("offers no upgrade, removal or selection and reaches no mutation", async () => {
    const requests = await captureRequests(async () => {
      renderTab();

      await screen.findByRole("link", { name: firstUsn.usn });

      const [showPackages] = screen.getAllByRole("button", {
        name: "Show packages",
      });
      assert(showPackages);
      await user.click(showPackages);
      await screen.findByText(usnPackages[0]?.name ?? "");
    });

    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
    for (const action of [/upgrade/i, /remove/i, /uninstall/i, /select all/i]) {
      expect(
        screen.queryByRole("button", { name: action }),
      ).not.toBeInTheDocument();
    }
    expect(requests.filter(({ method }) => method !== "GET")).toEqual([]);
  });

  it("shows the empty state, without actions, when the instance has no security issues", async () => {
    setEndpointStatus({ status: "empty", path: "usns" });

    renderTab();

    const title = await screen.findByText("No security issues found");
    const emptyState = title.parentElement;
    assert(emptyState);

    expect(within(emptyState).queryAllByRole("button")).toHaveLength(0);
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
  });

  it("keeps the search while the security issues load", async () => {
    setEndpointStatus({ status: "loading", path: "usns" });

    renderTab();

    expect(await screen.findByRole("status")).toBeInTheDocument();
    expect(screen.getByRole("searchbox")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("keeps the search when the security issues fail to load", async () => {
    setEndpointStatus({ status: "error", path: "usns" });

    renderTabInErrorBoundary();

    expect(
      await screen.findByText("Could not load the security issues"),
    ).toBeInTheDocument();
    expect(screen.getByRole("searchbox")).toBeInTheDocument();
    expect(screen.queryByText("Something went wrong")).not.toBeInTheDocument();
  });

  it("recovers once a search the API rejects is cleared", async () => {
    server.use(
      http.get(LIST_URL, ({ request: { url } }) =>
        (new URL(url).searchParams.get("search") ?? "").includes("boom")
          ? HttpResponse.json(
              { error: "InvalidQueryError", message: "Invalid query" },
              { status: 400 },
            )
          : undefined,
      ),
    );

    renderTabInErrorBoundary("/security-issues?search=boom");

    expect(
      await screen.findByText("Could not load the security issues"),
    ).toBeInTheDocument();
    expect(screen.getByRole("searchbox")).toHaveValue("boom");

    await user.click(
      screen.getByRole("button", { name: /clear search field/i }),
    );

    expect(
      await screen.findByRole("link", { name: firstUsn.usn }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Could not load the security issues"),
    ).not.toBeInTheDocument();
  });

  it("shows an error, not the empty state, when the caller lacks staff read access", async () => {
    setStaffGlobalRoles([]);

    renderTabInErrorBoundary();

    expect(
      await screen.findByText("Could not load the security issues"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("No security issues found"),
    ).not.toBeInTheDocument();
  });
});
