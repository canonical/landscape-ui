import AppErrorBoundary from "@/components/layout/AppErrorBoundary/AppErrorBoundary";
import { API_URL, DISPLAY_DATE_TIME_FORMAT } from "@/constants";
import type { Process } from "@/features/processes";
import date from "@/libs/date";
import { DEFAULT_PAGE_SIZE } from "@/libs/pageParamsManager";
import { setEndpointStatus } from "@/tests/controllers/controller";
import { instances } from "@/tests/mocks/instance";
import { processes } from "@/tests/mocks/process";
import { renderWithProviders } from "@/tests/render";
import server from "@/tests/server";
import { setStaffGlobalRoles } from "@/tests/server/handlers/staffAccounts";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SupportInstanceProcesses from "./SupportInstanceProcesses";

const ACME = "acme";
const PROCESSES_PATH = "computers/:computerId/processes";

const [firstProcess] = processes;
const busyProcess = processes.find(
  ({ cpu_utilisation }) => cpu_utilisation > 0,
);
assert(busyProcess);
const otherProcess = processes.find(
  ({ name }) => !name.includes(busyProcess.name),
);
assert(otherProcess);

const tab = <SupportInstanceProcesses name={ACME} instance={instances[0]} />;

const renderTab = (routePath = "/processes") =>
  renderWithProviders(tab, undefined, routePath, "/processes");

const renderTabInErrorBoundary = () =>
  renderWithProviders(
    <AppErrorBoundary>{tab}</AppErrorBoundary>,
    undefined,
    "/processes",
    "/processes",
  );

const findProcessRow = async (process: Process) => {
  const pid = await screen.findByRole("cell", { name: `${process.pid}` });
  const row = pid.closest("tr");
  assert(row);

  return row;
};

describe("SupportInstanceProcesses (integration)", () => {
  const user = userEvent.setup();

  beforeEach(() => {
    setStaffGlobalRoles(["SupportProvider"]);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("shows the processes the account's tab shows for the instance", async () => {
    renderTab();

    for (const column of [
      "Command",
      "State",
      "VM size",
      "CPU (%)",
      "PID",
      "Started at",
      "Group",
    ]) {
      expect(
        await screen.findByRole("columnheader", { name: column }),
      ).toBeInTheDocument();
    }

    const [, ...bodyRows] = screen.getAllByRole("row");
    expect(bodyRows).toHaveLength(processes.length);

    const row = await findProcessRow(busyProcess);

    expect(row).toHaveTextContent(busyProcess.name);
    expect(row).toHaveTextContent(busyProcess.state);
    expect(row).toHaveTextContent(`${busyProcess.vm_size}`);
    expect(row).toHaveTextContent(
      `${(100 * busyProcess.cpu_utilisation).toFixed(1)}%`,
    );
    expect(row).toHaveTextContent(
      date(busyProcess.start_time).format(DISPLAY_DATE_TIME_FORMAT),
    );

    // The server's count drives the pagination summary.
    expect(screen.getByText("Showing", { exact: false })).toHaveTextContent(
      `Showing ${processes.length} of ${processes.length}`,
    );
  });

  it("requests the account's processes, not the caller's", async () => {
    const requestedPaths: string[] = [];

    server.use(
      http.get(`${API_URL}*`, ({ request }) => {
        requestedPaths.push(new URL(request.url).pathname);
      }),
    );

    renderTab();

    await findProcessRow(firstProcess);

    const processesPaths = requestedPaths.filter((path) =>
      path.includes("processes"),
    );

    expect(processesPaths).not.toHaveLength(0);
    for (const path of processesPaths) {
      expect(path).toContain(
        `accounts/${ACME}/computers/${instances[0].id}/processes`,
      );
    }
  });

  it("narrows the list by the search term", async () => {
    renderTab();

    await findProcessRow(otherProcess);

    await user.type(
      screen.getByRole("searchbox"),
      `${busyProcess.name}{enter}`,
    );

    expect(await findProcessRow(busyProcess)).toBeInTheDocument();
    expect(
      screen.queryByRole("cell", { name: `${otherProcess.pid}` }),
    ).not.toBeInTheDocument();
  });

  it("shows the empty message for a search that matches nothing", async () => {
    renderTab("/processes?search=no-such-process");

    expect(
      await screen.findByText(
        'No processes found with the search "no-such-process".',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("searchbox")).toBeInTheDocument();
  });

  it("requests the next page when pagination advances", async () => {
    const requestedOffsets: number[] = [];

    server.use(
      http.get(`${API_URL}accounts/:name/${PROCESSES_PATH}`, ({ request }) => {
        const offset =
          Number(new URL(request.url).searchParams.get("offset")) || 0;
        requestedOffsets.push(offset);

        return HttpResponse.json({
          count: DEFAULT_PAGE_SIZE * 2,
          results: Array.from({ length: DEFAULT_PAGE_SIZE }, (_, index) => ({
            ...firstProcess,
            id: offset + index,
            pid: 1000 + offset + index,
            name: `process-${offset + index}`,
          })),
        });
      }),
    );

    renderTab();

    expect(await screen.findByText("process-0")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Next page" }));

    expect(
      await screen.findByText(`process-${DEFAULT_PAGE_SIZE}`),
    ).toBeInTheDocument();
    expect(requestedOffsets).toContain(DEFAULT_PAGE_SIZE);
  });

  it("renders no action control and no selection", async () => {
    renderTab();

    const row = await findProcessRow(firstProcess);

    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
    expect(within(row).queryAllByRole("button")).toHaveLength(0);
    for (const action of ["End process", "Kill process"]) {
      expect(
        screen.queryByRole("button", { name: action }),
      ).not.toBeInTheDocument();
    }
  });

  it("shows the empty state for an instance without processes", async () => {
    setEndpointStatus({ status: "empty", path: PROCESSES_PATH });

    renderTab();

    expect(await screen.findByText("No processes running")).toBeInTheDocument();
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("keeps the header while the processes load", async () => {
    server.use(
      http.get(`${API_URL}accounts/:name/${PROCESSES_PATH}`, async () => {
        await delay("infinite");
      }),
    );

    renderTab();

    expect(await screen.findByRole("status")).toBeInTheDocument();
    expect(screen.getByRole("searchbox")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("fails into the error boundary when the processes fail to load", async () => {
    vi.spyOn(console, "error").mockReturnValue(undefined);
    server.use(
      http.get(`${API_URL}accounts/:name/${PROCESSES_PATH}`, () =>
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
    expect(screen.queryByText("No processes running")).not.toBeInTheDocument();
  });
});
