import { API_URL } from "@/constants";
import { setEndpointStatus } from "@/tests/controllers/controller";
import { expectLoadingState } from "@/tests/helpers";
import {
  detailedScriptsData,
  scripts,
  scriptVersion,
} from "@/tests/mocks/script";
import { renderWithProviders } from "@/tests/render";
import server from "@/tests/server";
import { getLocationDisplay, LocationDisplay } from "@/tests/LocationDisplay";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ScriptsContainer from "./ScriptsContainer";

describe("Scripts Empty State", () => {
  beforeEach(() => {
    setEndpointStatus("default");
  });

  it("should show empty state when there are no scripts", async () => {
    setEndpointStatus("empty");

    renderWithProviders(<ScriptsContainer />);

    await expectLoadingState();

    const emptyStateTitle = screen.getByText("No scripts found");
    expect(emptyStateTitle).toBeInTheDocument();

    expect(
      screen.getByText("You haven’t added any scripts yet."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Add script" }),
    ).toBeInTheDocument();

    expect(
      screen.queryByText(
        "No scripts found according to your search parameters.",
      ),
    ).not.toBeInTheDocument();
  });

  it("should show scripts when there are scripts", async () => {
    renderWithProviders(<ScriptsContainer />);

    await expectLoadingState();

    const table = screen.getByRole("table");
    expect(table).toBeInTheDocument();
  });

  it("should show scripts when there are scripts with search", async () => {
    const searchText = scripts[0].title;
    const encodedSearchText = encodeURIComponent(searchText);

    renderWithProviders(
      <ScriptsContainer />,
      undefined,
      `/scripts?search=${encodedSearchText}`,
    );

    await expectLoadingState();

    expect(screen.getByText(searchText)).toBeInTheDocument();

    scripts
      .filter(({ title }) => !title.includes(searchText))
      .forEach((script) => {
        expect(screen.queryByText(script.title)).not.toBeInTheDocument();
      });
  });

  it("should show search-specific empty message when there are no search results", async () => {
    setEndpointStatus("empty");

    renderWithProviders(
      <ScriptsContainer />,
      undefined,
      "/scripts?search=non-existent-script",
    );

    await expectLoadingState();

    const emptyStateTitle = screen.getByText(
      "No scripts found according to your search parameters.",
    );
    expect(emptyStateTitle).toBeInTheDocument();
  });

  it("should show empty message when searching for scripts with archived filter enabled yields no results", async () => {
    setEndpointStatus("empty");

    renderWithProviders(
      <ScriptsContainer />,
      undefined,
      "/scripts?status=archived",
    );

    await expectLoadingState();

    expect(
      screen.getByText("No scripts found according to your search parameters."),
    ).toBeInTheDocument();
  });
});

describe("Scripts request params", () => {
  let capturedUrl: URL | undefined;

  beforeEach(() => {
    capturedUrl = undefined;
    setEndpointStatus("default");

    server.use(
      http.get(`${API_URL}scripts`, ({ request }) => {
        capturedUrl = new URL(request.url);
        return HttpResponse.json({
          results: scripts,
          count: scripts.length,
          next: null,
          previous: null,
        });
      }),
    );
  });

  it("omits search entirely when the page param is empty", async () => {
    renderWithProviders(<ScriptsContainer />, undefined, "/scripts");

    await vi.waitFor(() => {
      expect(capturedUrl).toBeDefined();
    });

    expect(capturedUrl?.searchParams.has("search")).toBe(false);
  });
});

describe("Scripts side panel", () => {
  const user = userEvent.setup();
  const activeScript = detailedScriptsData.find(
    ({ status }) => status === "ACTIVE",
  );

  beforeEach(() => {
    setEndpointStatus("default");
  });

  assert(activeScript);

  const renderAt = (search: string) =>
    renderWithProviders(
      <>
        <ScriptsContainer />
        <LocationDisplay />
      </>,
      undefined,
      `/scripts?tab=scripts&${search}`,
    );

  it("restores a nested edit form from the URL and goes back to details", async () => {
    renderAt(`sidePath=view,edit&name=${activeScript.id}`);

    expect(
      await screen.findByRole("heading", {
        name: `Edit "${activeScript.title}" script`,
      }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^title$/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^back$/i }));

    expect(
      await screen.findByRole("heading", { name: activeScript.title }),
    ).toBeInTheDocument();
    expect(getLocationDisplay()).toHaveTextContent(
      `sidePath=view&name=${activeScript.id}`,
    );
  });

  it.each([
    ["Back", /^back$/i],
    ["Cancel", /^cancel$/i],
    ["Close", /close/i],
  ])(
    "restores a script version from the URL and returns to the version history tab via %s",
    async (_label, buttonName) => {
      renderAt(
        `sidePath=view,version&name=${activeScript.id}&version=${scriptVersion.version_number}`,
      );

      expect(
        await screen.findByRole("heading", { name: scriptVersion.title }),
      ).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: buttonName }));

      expect(
        await screen.findByRole("tab", { name: "Version history" }),
      ).toHaveAttribute("aria-selected", "true");
      expect(getLocationDisplay()).toHaveTextContent(
        `sidePath=view&name=${activeScript.id}`,
      );
      expect(getLocationDisplay()).not.toHaveTextContent("version=");
    },
  );

  it("resets back to the Info tab after closing and reopening a script", async () => {
    renderAt(
      `sidePath=view,version&name=${activeScript.id}&version=${scriptVersion.version_number}`,
    );

    await user.click(await screen.findByRole("button", { name: /^back$/i }));
    expect(
      await screen.findByRole("tab", { name: "Version history" }),
    ).toHaveAttribute("aria-selected", "true");

    await user.click(screen.getByRole("button", { name: /close/i }));
    await user.click(
      await screen.findByRole("button", {
        name: `Show details of script ${activeScript.title}`,
      }),
    );

    expect(await screen.findByRole("tab", { name: "Info" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });
});
