import { API_URL, API_URL_OLD } from "@/constants";
import { instances, pendingInstances } from "@/tests/mocks/instance";
import { renderWithProviders } from "@/tests/render";
import server from "@/tests/server";
import {
  generatePaginatedResponse,
  isAction,
} from "@/tests/server/handlers/_helpers";
import type { Instance, PendingInstance } from "@/types/Instance";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { FC } from "react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import ReplaceExistingInstancesForm from "./ReplaceExistingInstancesForm";
import type { Replacement } from "./types";

const [firstPending, secondPending] = pendingInstances;
assert(firstPending);
assert(secondPending);

const [firstInstance, secondInstance] = instances;
assert(firstInstance);
assert(secondInstance);

// Two existing instances in different access groups.
const globalInstance: Instance = {
  ...firstInstance,
  id: 9001,
  title: "Global box",
  hostname: "global-box",
  access_group: "global",
};
const serverInstance: Instance = {
  ...secondInstance,
  id: 9002,
  title: "Server box",
  hostname: "server-box",
  access_group: "server",
};

const optionName = (instance: Instance) =>
  `${instance.title} (${instance.hostname})`;

const accessGroupOptions = [
  { label: "Global access", value: "global" },
  { label: "Server access", value: "server" },
];

// Mirrors PendingInstancesForm: replaced instances leave the list, and the
// instances they replaced can't be chosen again.
const Harness: FC<{
  readonly onBack?: () => void;
  readonly onReplaced?: (ids: number[]) => void;
}> = ({ onBack = vi.fn(), onReplaced = vi.fn() }) => {
  const [rows, setRows] = useState<PendingInstance[]>([
    firstPending,
    secondPending,
  ]);
  const [replacedExistingIds, setReplacedExistingIds] = useState<number[]>([]);

  const handleReplaced = (replaced: Replacement[]) => {
    const ids = replaced.map(({ pending }) => pending.id);
    onReplaced(ids);
    setRows((current) => current.filter(({ id }) => !ids.includes(id)));
    setReplacedExistingIds((current) => [
      ...current,
      ...replaced.map(({ existing }) => existing.id),
    ]);
  };

  return (
    <ReplaceExistingInstancesForm
      accessGroupOptions={accessGroupOptions}
      instances={rows}
      replacedExistingIds={replacedExistingIds}
      onBack={onBack}
      onReplaced={handleReplaced}
    />
  );
};

describe("ReplaceExistingInstancesForm", () => {
  const user = userEvent.setup();

  beforeEach(() => {
    server.use(
      http.get(`${API_URL}computers`, () =>
        HttpResponse.json(
          generatePaginatedResponse<Instance>({
            data: [globalInstance, serverInstance],
            limit: 20,
            offset: 0,
          }),
        ),
      ),
    );
  });

  const captureAcceptRequests = ({
    failingAccessGroups = [],
    response,
  }: {
    failingAccessGroups?: string[];
    response?: Promise<void>;
  } = {}) => {
    const captured: URLSearchParams[] = [];

    server.use(
      http.get(API_URL_OLD, async ({ request }) => {
        if (!isAction(request, "AcceptPendingComputers")) {
          return;
        }

        const params = new URL(request.url).searchParams;
        captured.push(params);
        await response;

        const accessGroup = params.get("access_group") ?? "";
        if (failingAccessGroups.includes(accessGroup)) {
          return HttpResponse.json(
            {
              error: "Unauthorised",
              message: `Not allowed in ${accessGroup}`,
            },
            { status: 403 },
          );
        }

        return HttpResponse.json([]);
      }),
    );

    return captured;
  };

  const getToggle = (pending: PendingInstance) =>
    screen.getByRole("button", {
      name: `Existing instance for ${pending.title}`,
    });

  const selectExisting = async (
    pending: PendingInstance,
    existing: Instance,
  ) => {
    await user.click(getToggle(pending));
    await user.click(
      await screen.findByRole("option", { name: optionName(existing) }),
    );
  };

  const selectBoth = async () => {
    await selectExisting(firstPending, globalInstance);
    await selectExisting(secondPending, serverInstance);
  };

  const confirmReplace = async () => {
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Replace" })).toBeEnabled();
    });
    await user.click(screen.getByRole("button", { name: "Replace" }));

    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Replace" }));
  };

  const getParams = (params: URLSearchParams) => ({
    accessGroup: params.get("access_group"),
    entries: [...params].filter(
      ([key]) =>
        key.startsWith("computer_ids.") || key.startsWith("existing_ids."),
    ),
  });

  it("lists each pending instance with an existing instance select", () => {
    renderWithProviders(<Harness />);

    expect(
      screen.getByRole("rowheader", { name: new RegExp(firstPending.title) }),
    ).toHaveTextContent(firstPending.hostname);
    expect(getToggle(secondPending)).toHaveTextContent(
      "Select existing instance",
    );
  });

  it("enables Replace only once every pending instance has a target", async () => {
    renderWithProviders(<Harness />);

    const replaceButton = screen.getByRole("button", { name: "Replace" });
    expect(replaceButton).toHaveAttribute("aria-disabled", "true");

    await selectExisting(firstPending, globalInstance);
    expect(replaceButton).toHaveAttribute("aria-disabled", "true");

    await selectExisting(secondPending, serverInstance);
    expect(replaceButton).not.toHaveAttribute("aria-disabled");
  });

  it("shows the access group the existing instance keeps", async () => {
    renderWithProviders(<Harness />);

    await selectExisting(firstPending, serverInstance);

    expect(
      within(
        screen.getByRole("row", {
          name: `${firstPending.title} pending instance row`,
        }),
      ).getByRole("cell", { name: "Access group" }),
    ).toHaveTextContent("Server access");
  });

  it("disables an existing instance already chosen for another row", async () => {
    renderWithProviders(<Harness />);

    await selectExisting(firstPending, globalInstance);
    await user.click(getToggle(secondPending));

    expect(
      await screen.findByRole("option", {
        name: `${optionName(globalInstance)} – already selected`,
      }),
    ).toHaveClass("disabled");
  });

  it("doesn't let Enter pick an instance chosen for another row", async () => {
    renderWithProviders(<Harness />);

    // The chosen instance is first in the list, so it starts highlighted.
    await selectExisting(firstPending, globalInstance);
    await user.click(getToggle(secondPending));

    const search = await screen.findByPlaceholderText("Search instances");
    await waitFor(() => {
      expect(search).toHaveFocus();
    });
    await user.keyboard("{Enter}");

    expect(getToggle(secondPending)).toHaveTextContent(
      "Select existing instance",
    );
  });

  it("sends one request per access group of the existing instances", async () => {
    const captured = captureAcceptRequests();
    const onReplaced = vi.fn();

    renderWithProviders(<Harness onReplaced={onReplaced} />);

    await selectBoth();
    await confirmReplace();

    expect(
      await screen.findByText(/you have replaced 2 existing instances/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        `${globalInstance.title} was replaced by ${firstPending.title}. ${serverInstance.title} was replaced by ${secondPending.title}.`,
      ),
    ).toBeInTheDocument();
    expect(onReplaced).toHaveBeenCalledWith([
      firstPending.id,
      secondPending.id,
    ]);

    expect(captured.map(getParams)).toEqual([
      {
        accessGroup: "global",
        entries: [
          ["computer_ids.1", String(firstPending.id)],
          [`existing_ids.${firstPending.id}`, String(globalInstance.id)],
        ],
      },
      {
        accessGroup: "server",
        entries: [
          ["computer_ids.1", String(secondPending.id)],
          [`existing_ids.${secondPending.id}`, String(serverInstance.id)],
        ],
      },
    ]);
  });

  it("disables every control while the requests run", async () => {
    const { promise: response, resolve: respond } =
      Promise.withResolvers<undefined>();
    captureAcceptRequests({ response });

    renderWithProviders(<Harness />);

    await selectBoth();
    await confirmReplace();

    for (const button of [
      screen.getByRole("button", { name: "Back" }),
      screen.getByRole("button", { name: "Cancel" }),
      getToggle(firstPending),
      getToggle(secondPending),
    ]) {
      expect(button).toHaveAttribute("aria-disabled", "true");
    }
    // While loading, the Replace button holds only a spinner, so it has no name.
    expect(document.querySelector(".p-action-button")).toHaveAttribute(
      "aria-disabled",
      "true",
    );

    respond(undefined);

    expect(
      await screen.findByText(/you have replaced 2 existing instances/i),
    ).toBeInTheDocument();
  });

  it("drops replaced rows on partial failure and retries only the rest", async () => {
    const captured = captureAcceptRequests({ failingAccessGroups: ["server"] });
    const onReplaced = vi.fn();

    renderWithProviders(<Harness onReplaced={onReplaced} />);

    await selectBoth();
    await confirmReplace();

    expect(
      await screen.findByText(/1 of 2 existing instances were replaced/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        `Not replaced: ${serverInstance.title}. Not allowed in server`,
      ),
    ).toBeInTheDocument();
    expect(onReplaced).toHaveBeenCalledWith([firstPending.id]);

    expect(
      screen.queryByRole("rowheader", {
        name: new RegExp(firstPending.title),
      }),
    ).not.toBeInTheDocument();
    expect(getToggle(secondPending)).toHaveTextContent(serverInstance.title);

    // The backend doesn't reject a second replacement of the same instance.
    await user.click(getToggle(secondPending));
    expect(
      await screen.findByRole("option", {
        name: `${optionName(globalInstance)} – already selected`,
      }),
    ).toHaveClass("disabled");
    await user.keyboard("{Escape}");

    captured.length = 0;
    await confirmReplace();

    await waitFor(() => {
      expect(captured).toHaveLength(1);
    });
    expect(captured.map(getParams)).toEqual([
      {
        accessGroup: "server",
        entries: [
          ["computer_ids.1", String(secondPending.id)],
          [`existing_ids.${secondPending.id}`, String(serverInstance.id)],
        ],
      },
    ]);
  });

  it("keeps every row and reports each error when all requests fail", async () => {
    captureAcceptRequests({ failingAccessGroups: ["global", "server"] });
    const onReplaced = vi.fn();

    renderWithProviders(<Harness onReplaced={onReplaced} />);

    await selectBoth();
    await confirmReplace();

    expect(
      await screen.findByText("No existing instances were replaced"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        `Not replaced: ${globalInstance.title}, ${serverInstance.title}. Not allowed in global; Not allowed in server`,
      ),
    ).toBeInTheDocument();
    expect(onReplaced).not.toHaveBeenCalled();
    expect(getToggle(firstPending)).toHaveTextContent(globalInstance.title);
    expect(getToggle(secondPending)).toHaveTextContent(serverInstance.title);
  });

  it("goes back to the pending instance list", async () => {
    const onBack = vi.fn();
    renderWithProviders(<Harness onBack={onBack} />);

    await user.click(screen.getByRole("button", { name: "Back" }));

    expect(onBack).toHaveBeenCalled();
  });
});
