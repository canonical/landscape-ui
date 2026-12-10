import type { AuthContextProps } from "@/context/auth";
import useAuth from "@/hooks/useAuth";
import { scripts } from "@/tests/mocks/script";
import { getLocationDisplay, LocationDisplay } from "@/tests/LocationDisplay";
import { renderWithProviders } from "@/tests/render";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import ScriptList from "./ScriptList";

const props: ComponentProps<typeof ScriptList> = {
  scripts: scripts,
};

const activeScript = scripts.find((script) => script.status === "ACTIVE");
const inactiveScript = scripts.find((script) => script.status !== "ACTIVE");

vi.mock("@/hooks/useAuth");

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

const authContextValuesWithoutFeatureFlag: AuthContextProps = {
  ...authContextValues,
  isFeatureEnabled: () => false,
};

describe("ScriptList", () => {
  const user = userEvent.setup();

  beforeEach(() => {
    vi.mocked(useAuth).mockReturnValue(authContextValues);
  });

  assert(activeScript);
  assert(inactiveScript);

  it("should render profile list with feature flag enabled", async () => {
    const { container } = renderWithProviders(<ScriptList {...props} />);

    expect(container).toHaveTexts([
      "Name",
      "Status",
      "Access group",
      "Associated profiles",
      "Created",
      "Last modified",
      "Actions",
    ]);
  });

  it("should render profile list without feature flag enabled", async () => {
    vi.mocked(useAuth).mockReturnValue(authContextValuesWithoutFeatureFlag);
    const { container } = renderWithProviders(<ScriptList {...props} />);

    expect(container).toHaveTexts([
      "Name",
      "Status",
      "Access group",
      "Created",
      "Last modified",
      "Actions",
    ]);

    expect(screen.queryByText("Associated profiles")).not.toBeInTheDocument();
  });

  it("should open the details side panel via the URL when clicking on the script", async () => {
    renderWithProviders(
      <>
        <ScriptList {...props} />
        <LocationDisplay />
      </>,
    );

    // Wait for access groups so the table cells are no longer re-created.
    await screen.findAllByText("Global access");

    await user.click(
      screen.getByRole("button", {
        name: `Show details of script ${scripts[0].title}`,
      }),
    );

    expect(getLocationDisplay()).toHaveTextContent(
      `sidePath=view&name=${scripts[0].id}`,
    );
  });

  it("shows correct icons for script status", async () => {
    renderWithProviders(<ScriptList {...props} />);

    const activeScriptRow = screen.getByRole("row", {
      name: `${activeScript.title} script row`,
    });
    expect(activeScriptRow).toBeInTheDocument();

    const statusCell = within(activeScriptRow).getByRole("cell", {
      name: /status/i,
    });
    expect(statusCell).toBeInTheDocument();
    expect(statusCell).toHaveIcon("status-succeeded-small");

    const inactiveScriptRow = screen.getByRole("row", {
      name: `${inactiveScript.title} script row`,
    });
    expect(inactiveScriptRow).toBeInTheDocument();

    const inactiveStatusCell = within(inactiveScriptRow).getByRole("cell", {
      name: /status/i,
    });
    expect(inactiveStatusCell).toBeInTheDocument();
    expect(inactiveStatusCell).toHaveIcon("status-queued-small");
  });

  it("should show the search-specific empty message for an empty list", () => {
    renderWithProviders(
      <ScriptList scripts={[]} />,
      undefined,
      "/?search=missing",
    );

    expect(
      screen.getByText("No scripts found according to your search parameters."),
    ).toBeInTheDocument();
  });
});
