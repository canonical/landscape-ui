import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, afterEach } from "vitest";
import { renderWithProviders } from "@/tests/render";
import PendingInstancesForm from "./PendingInstancesForm";
import { pendingInstances } from "@/tests/mocks/instance";
import { setEndpointStatus } from "@/tests/controllers/controller";
import { authUser } from "@/tests/mocks/auth";
import useAuth from "@/hooks/useAuth";
import { AUTO_REGISTER_NEW_COMPUTERS_DOCUMENTATION_URL } from "./constants";
import { DEFAULT_ACCESS_GROUP_NAME } from "@/constants";
import { ENDPOINT_STATUS_API_ERROR_MESSAGE } from "@/tests/server/handlers/_constants";
import { API_URL_OLD } from "@/constants";
import server from "@/tests/server";
import { isAction } from "@/tests/server/handlers/_helpers";
import { http, HttpResponse } from "msw";

vi.mock("@/hooks/useAuth");

describe("PendingInstancesForm", () => {
  const user = userEvent.setup();

  const goToSecondStep = async (action: "Approve" | "Reject") => {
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
  describe("replacing existing instances", () => {
    // Autocomplete suggestions are hidden by stylesheet rules under jsdom, so
    // they must be queried with `hidden: true`.
    const captureAcceptParams = () => {
      const captured: { params?: URLSearchParams } = {};

      server.use(
        http.get(API_URL_OLD, ({ request }) => {
          if (!isAction(request, "AcceptPendingComputers")) {
            return;
          }

          captured.params = new URL(request.url).searchParams;
          return HttpResponse.json([]);
        }),
      );

      return captured;
    };

    const selectExistingInstance = async (
      pendingTitle: string,
      existingTitle: string,
    ) => {
      await user.click(
        await screen.findByRole("searchbox", {
          name: `Existing instance for ${pendingTitle}`,
        }),
      );
      await user.click(
        await screen.findByRole("option", {
          // Not followed by a digit, so "Server 1" doesn't match "Server 10".
          name: new RegExp(`^${existingTitle}(?!\\d)`),
        }),
      );
    };

    const confirmApprove = async () => {
      await user.click(screen.getByRole("button", { name: /approve/i }));

      const dialog = await screen.findByRole("dialog");
      await user.click(
        within(dialog).getByRole("button", { name: /^approve$/i }),
      );
    };

    it("sends existing_ids only for pending instances with a selection", async () => {
      const captured = captureAcceptParams();

      renderWithProviders(
        <PendingInstancesForm instances={pendingInstances} />,
      );

      await goToSecondStep("Approve");
      await selectExistingInstance("eee", "Application Server 1");
      await confirmApprove();

      expect(await screen.findByText(/you have approved/i)).toBeInTheDocument();
      expect(
        screen.getByText(/application server 1 by eee/i),
      ).toBeInTheDocument();

      assert(captured.params);
      expect(captured.params.get("computer_ids.1")).toBe("28");
      expect(captured.params.get("existing_ids.28")).toBe("1");
      expect(
        [...captured.params.keys()].filter((key) =>
          key.startsWith("existing_ids."),
        ),
      ).toEqual(["existing_ids.28"]);
    });

    it("does not send existing_ids when no existing instance is selected", async () => {
      const captured = captureAcceptParams();

      renderWithProviders(
        <PendingInstancesForm instances={pendingInstances} />,
      );

      await goToSecondStep("Approve");
      await confirmApprove();

      await screen.findByText(/you have approved/i);

      assert(captured.params);
      expect(
        [...captured.params.keys()].some((key) =>
          key.startsWith("existing_ids."),
        ),
      ).toBe(false);
    });

    it("does not offer an existing instance already chosen for another pending instance", async () => {
      renderWithProviders(
        <PendingInstancesForm instances={pendingInstances} />,
      );

      await goToSecondStep("Approve");
      await selectExistingInstance("eee", "Application Server 1");

      await user.click(
        screen.getByRole("searchbox", {
          name: "Existing instance for fff",
        }),
      );

      expect(
        await screen.findByRole("option", {
          name: /^application server 2(?!\d)/i,
          hidden: true,
        }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("option", {
          name: /^application server 1(?!\d)/i,
          hidden: true,
        }),
      ).not.toBeInTheDocument();
    });

    it("warns about the access group change and lists replacements in the confirmation", async () => {
      renderWithProviders(
        <PendingInstancesForm instances={pendingInstances} />,
      );

      await goToSecondStep("Approve");
      await selectExistingInstance("eee", "Application Server 1");

      expect(
        screen.getByText(
          /application server 1 is in the .+ access group and will be moved to the .+ access group/i,
        ),
      ).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /approve/i }));

      const dialog = await screen.findByRole("dialog");
      expect(
        within(dialog).getByText(
          "Application Server 1 will be replaced by eee",
        ),
      ).toBeInTheDocument();
    });

    it("clears a selected existing instance", async () => {
      const captured = captureAcceptParams();

      renderWithProviders(
        <PendingInstancesForm instances={pendingInstances} />,
      );

      await goToSecondStep("Approve");
      await selectExistingInstance("eee", "Application Server 1");
      await user.click(
        screen.getByRole("button", { name: "Clear search field" }),
      );
      await confirmApprove();

      await screen.findByText(/you have approved/i);

      assert(captured.params);
      expect(captured.params.has("existing_ids.28")).toBe(false);
    });
  });
});
