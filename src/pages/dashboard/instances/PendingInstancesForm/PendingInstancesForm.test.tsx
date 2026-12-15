import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, afterEach } from "vitest";
import { renderWithProviders } from "@/tests/render";
import PendingInstancesForm from "./PendingInstancesForm";
import { instances, pendingInstances } from "@/tests/mocks/instance";
import { API_URL, API_URL_OLD } from "@/constants";
import server from "@/tests/server";
import {
  generatePaginatedResponse,
  isAction,
} from "@/tests/server/handlers/_helpers";
import type { Instance, PendingInstance } from "@/types/Instance";
import { http, HttpResponse } from "msw";
import { setEndpointStatus } from "@/tests/controllers/controller";
import { authUser } from "@/tests/mocks/auth";
import useAuth from "@/hooks/useAuth";
import { AUTO_REGISTER_NEW_COMPUTERS_DOCUMENTATION_URL } from "./constants";
import { DEFAULT_ACCESS_GROUP_NAME } from "@/constants";
import { ENDPOINT_STATUS_API_ERROR_MESSAGE } from "@/tests/server/handlers/_constants";

vi.mock("@/hooks/useAuth");

// Keeps fixture existing-instance IDs clear of the pending ones.
const EXISTING_ID_OFFSET = 9000;

describe("PendingInstancesForm", () => {
  const user = userEvent.setup();

  const goToSecondStep = async (
    action: "Approve" | "Reject" | "Replace existing",
  ) => {
    await waitFor(() => {
      expect(screen.getByRole("table")).toBeInTheDocument();
    });

    const [firstCheckbox] = screen.getAllByRole("checkbox");
    assert(firstCheckbox);
    await user.click(firstCheckbox);

    await user.click(screen.getByRole("button", { name: action }));
  };

  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(useAuth).mockReturnValue({
      user: authUser,
      authLoading: false,
      authorized: true,
      hasAccounts: true,
      isSuperAdmin: false,
      canManageAccounts: false,
      canEnterAccounts: false,
      logout: vi.fn(),
      redirectToExternalUrl: vi.fn(),
      safeRedirect: vi.fn(),
      setUser: vi.fn(),
      isFeatureEnabled: vi.fn().mockReturnValue(false),
    });
  });

  afterEach(() => {
    setEndpointStatus("default");
  });

  it("renders the form", async () => {
    renderWithProviders(<PendingInstancesForm instances={pendingInstances} />);

    expect(
      await screen.findByText(
        /automatically register new landscape client instances/i,
      ),
    ).toBeInTheDocument();

    const learnMoreLink = await screen.findByRole("link", {
      name: /learn more/i,
    });

    expect(learnMoreLink).toHaveAttribute(
      "href",
      AUTO_REGISTER_NEW_COMPUTERS_DOCUMENTATION_URL,
    );

    expect(await screen.findByRole("table")).toBeInTheDocument();

    expect(screen.getByRole("button", { name: /cancel/i })).not.toHaveAttribute(
      "aria-disabled",
    );
    expect(screen.getByRole("button", { name: /reject/i })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(screen.getByRole("button", { name: /approve/i })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });

  it("enables the Reject and Approve buttons when instances are selected", async () => {
    renderWithProviders(<PendingInstancesForm instances={pendingInstances} />);

    await waitFor(() => {
      expect(screen.getByRole("table")).toBeInTheDocument();
    });

    // Select instances first
    const [firstCheckbox] = screen.getAllByRole("checkbox");

    assert(firstCheckbox);

    await user.click(firstCheckbox);

    expect(screen.getByRole("button", { name: /reject/i })).not.toHaveAttribute(
      "aria-disabled",
    );
    expect(
      screen.getByRole("button", { name: /approve/i }),
    ).not.toHaveAttribute("aria-disabled");
  });

  it("transitions to approving view when clicking Approve and showing access group select", async () => {
    renderWithProviders(<PendingInstancesForm instances={pendingInstances} />);

    await goToSecondStep("Approve");

    await waitFor(() => {
      expect(
        screen.getByRole("combobox", { name: /access group/i }),
      ).toBeInTheDocument();
    });
  });

  it("transitions to the replace view for the selected instances and back", async () => {
    renderWithProviders(<PendingInstancesForm instances={pendingInstances} />);

    const replaceButton = await screen.findByRole("button", {
      name: "Replace existing",
    });
    expect(replaceButton).toHaveAttribute("aria-disabled", "true");

    await goToSecondStep("Replace existing");

    expect(
      screen.queryByRole("combobox", { name: /access group/i }),
    ).not.toBeInTheDocument();
    for (const pending of pendingInstances) {
      expect(
        screen.getByRole("button", {
          name: `Existing instance for ${pending.title}`,
        }),
      ).toBeInTheDocument();
    }

    await user.click(screen.getByRole("button", { name: "Back" }));

    expect(
      await screen.findByRole("button", { name: "Replace existing" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("checkbox")[0]).toBeChecked();
  });

  it("leaves instances replaced before a partial failure out of the list", async () => {
    const [firstPending, ...otherPending] = pendingInstances;
    const [firstInstance] = instances;
    assert(firstPending && firstInstance);

    const toExisting = (pending: PendingInstance, accessGroup: string) => ({
      ...firstInstance,
      id: EXISTING_ID_OFFSET + pending.id,
      title: `Old ${pending.title}`,
      hostname: `old-${pending.title}`,
      access_group: accessGroup,
    });
    const existing = [
      toExisting(firstPending, "global"),
      ...otherPending.map((pending) => toExisting(pending, "server")),
    ];

    server.use(
      http.get(`${API_URL}computers`, () =>
        HttpResponse.json(
          generatePaginatedResponse<Instance>({
            data: existing,
            limit: 20,
            offset: 0,
          }),
        ),
      ),
      http.get(API_URL_OLD, ({ request }) => {
        if (!isAction(request, "AcceptPendingComputers")) {
          return;
        }

        return new URL(request.url).searchParams.get("access_group") ===
          "server"
          ? HttpResponse.json(
              { error: "Unauthorised", message: "Not allowed" },
              { status: 403 },
            )
          : HttpResponse.json([]);
      }),
    );

    renderWithProviders(<PendingInstancesForm instances={pendingInstances} />);

    await goToSecondStep("Replace existing");

    for (const [index, pending] of pendingInstances.entries()) {
      const target = existing[index];
      assert(target);
      await user.click(
        screen.getByRole("button", {
          name: `Existing instance for ${pending.title}`,
        }),
      );
      await user.click(
        await screen.findByRole("option", {
          name: `${target.title} (${target.hostname})`,
        }),
      );
    }

    await user.click(screen.getByRole("button", { name: "Replace" }));
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", {
        name: "Replace",
      }),
    );

    expect(
      await screen.findByText(
        `1 of ${pendingInstances.length} pending instances were accepted`,
      ),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Back" })).toBeEnabled();
    });
    await user.click(screen.getByRole("button", { name: "Back" }));

    expect(
      screen.queryByRole("checkbox", {
        name: `Toggle ${firstPending.title} instance`,
      }),
    ).not.toBeInTheDocument();
    for (const pending of otherPending) {
      expect(
        screen.getByRole("checkbox", {
          name: `Toggle ${pending.title} instance`,
        }),
      ).toBeChecked();
    }

    // The backend doesn't reject a second replacement of the same instance.
    const [replaced] = existing;
    const [remaining] = otherPending;
    assert(replaced && remaining);
    await user.click(screen.getByRole("button", { name: "Replace existing" }));
    await user.click(
      screen.getByRole("button", {
        name: `Existing instance for ${remaining.title}`,
      }),
    );
    expect(
      await screen.findByRole("option", {
        name: `${replaced.title} (${replaced.hostname}) – already selected`,
      }),
    ).toHaveClass("disabled");
  });

  it("renders functional Back button in approving step", async () => {
    renderWithProviders(<PendingInstancesForm instances={pendingInstances} />);

    await goToSecondStep("Approve");

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /back/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /back/i }));

    await waitFor(() => {
      expect(screen.getByRole("table")).toBeInTheDocument();
    });
  });

  it("shows reject confirmation modal when Reject is clicked", async () => {
    renderWithProviders(<PendingInstancesForm instances={pendingInstances} />);

    await goToSecondStep("Reject");

    expect(
      await screen.findByText("Reject pending instances"),
    ).toBeInTheDocument();
  });

  it("submits reject and shows success notification", async () => {
    renderWithProviders(<PendingInstancesForm instances={pendingInstances} />);

    await goToSecondStep("Reject");

    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: /^reject$/i }));

    expect(await screen.findByText(/you have rejected/i)).toBeInTheDocument();
  });

  it("shows approve confirmation modal in approving step", async () => {
    renderWithProviders(<PendingInstancesForm instances={pendingInstances} />);

    await goToSecondStep("Approve");

    await waitFor(() => {
      expect(
        screen.getByRole("combobox", { name: /access group/i }),
      ).toBeInTheDocument();
    });

    const approveConfirmBtn = screen
      .getAllByRole("button", { name: /approve/i })
      .find((btn) => btn.getAttribute("type") === "button");

    assert(approveConfirmBtn);
    await user.click(approveConfirmBtn);

    expect(
      await screen.findByText("Approve pending instances"),
    ).toBeInTheDocument();
  });

  it("submits approve and shows success notification", async () => {
    renderWithProviders(<PendingInstancesForm instances={pendingInstances} />);

    await goToSecondStep("Approve");

    const accessGroupSelect = await screen.findByRole("combobox", {
      name: /access group/i,
    });

    expect(accessGroupSelect).toHaveValue(DEFAULT_ACCESS_GROUP_NAME);

    const approveConfirmBtn = screen.getByRole("button", { name: /approve/i });

    assert(approveConfirmBtn);
    await user.click(approveConfirmBtn);

    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: /^approve$/i }),
    );

    expect(await screen.findByText(/you have approved/i)).toBeInTheDocument();
  });

  it("changes the access group select in approving step", async () => {
    renderWithProviders(<PendingInstancesForm instances={pendingInstances} />);

    await goToSecondStep("Approve");

    const accessGroupSelect = await screen.findByRole("combobox", {
      name: /access group/i,
    });

    // Change the access group select to trigger the onChange handler
    const [, secondOption] = accessGroupSelect.querySelectorAll("option");
    assert(secondOption);

    await user.selectOptions(accessGroupSelect, secondOption);

    expect(accessGroupSelect).toHaveValue(secondOption.value);
  });

  it("shows error notification when reject API fails", async () => {
    setEndpointStatus({ status: "error", path: "RejectPendingComputers" });

    renderWithProviders(<PendingInstancesForm instances={pendingInstances} />);

    await goToSecondStep("Reject");

    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: /^reject$/i }));

    expect(
      await screen.findByText(ENDPOINT_STATUS_API_ERROR_MESSAGE),
    ).toBeInTheDocument();
    expect(screen.queryByText(/you have rejected/i)).not.toBeInTheDocument();
  });

  it("shows error notification when approve API fails", async () => {
    setEndpointStatus({ status: "error", path: "AcceptPendingComputers" });

    renderWithProviders(<PendingInstancesForm instances={pendingInstances} />);

    await goToSecondStep("Approve");

    await waitFor(() => {
      expect(
        screen.getByRole("combobox", { name: /access group/i }),
      ).toBeInTheDocument();
    });

    const approveConfirmBtn = screen
      .getAllByRole("button", { name: /approve/i })
      .find((btn) => btn.getAttribute("type") === "button");

    assert(approveConfirmBtn);
    await user.click(approveConfirmBtn);

    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: /^approve$/i }),
    );

    expect(
      await screen.findByText(ENDPOINT_STATUS_API_ERROR_MESSAGE),
    ).toBeInTheDocument();
    expect(screen.queryByText(/you have approved/i)).not.toBeInTheDocument();
  });
});
