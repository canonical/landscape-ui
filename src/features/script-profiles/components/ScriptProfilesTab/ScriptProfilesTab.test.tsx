import { API_URL } from "@/constants";
import { setEndpointStatus } from "@/tests/controllers/controller";
import { expectLoadingState } from "@/tests/helpers";
import { scripts } from "@/tests/mocks/script";
import { scriptProfiles } from "@/tests/mocks/scriptProfiles";
import { renderWithProviders } from "@/tests/render";
import server from "@/tests/server";
import { useQueryClient } from "@tanstack/react-query";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ScriptProfilesTab from "./ScriptProfilesTab";

const [scriptProfile] = scriptProfiles;

describe("ScriptProfilesTab", () => {
  beforeEach(() => {
    setEndpointStatus("default");
  });

  it("shows the no-scripts empty state when there are no scripts or profiles", async () => {
    setEndpointStatus([
      { status: "empty", path: "scripts" },
      { status: "empty", path: "script-profiles" },
    ]);

    renderWithProviders(<ScriptProfilesTab />);

    expect(
      await screen.findByText(
        "You need at least one active script to add a profile.",
      ),
    ).toBeInTheDocument();
  });

  it.each(["archived", "redacted"])(
    "requires an active script when only %s scripts and no profiles exist",
    async (status) => {
      setEndpointStatus({ status: "empty", path: "script-profiles" });
      server.use(
        http.get(`${API_URL}scripts`, ({ request }) => {
          const type = new URL(request.url).searchParams.get("script_type");
          const results =
            type === "v2"
              ? [{ ...scripts[0], status: status.toUpperCase() }]
              : [];
          return HttpResponse.json({ results, count: results.length });
        }),
      );

      renderWithProviders(<ScriptProfilesTab />);

      expect(
        await screen.findByText(
          "You need at least one active script to add a profile.",
        ),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Add profile" }),
      ).not.toBeInTheDocument();
    },
  );

  it("keeps filters available when only archived profiles and scripts exist", async () => {
    const archivedProfile = { ...scriptProfile, archived: true };
    server.use(
      http.get(`${API_URL}scripts`, ({ request }) => {
        const type = new URL(request.url).searchParams.get("script_type");
        const results = type === "v2" ? [scripts[0]] : [];
        return HttpResponse.json({ results, count: results.length });
      }),
      http.get(`${API_URL}script-profiles`, ({ request }) => {
        const status = new URL(request.url).searchParams.get("archived");
        const results = status === "active" ? [] : [archivedProfile];
        return HttpResponse.json({ results, count: results.length });
      }),
    );

    renderWithProviders(<ScriptProfilesTab />);

    expect(await screen.findByRole("searchbox")).toBeInTheDocument();
    expect(
      screen.getByText("No active script profiles found."),
    ).toBeInTheDocument();
    const user = userEvent.setup();
    const addProfile = screen.getByRole("button", { name: "Add profile" });
    expect(addProfile).toHaveAttribute("aria-disabled", "true");
    await user.hover(addProfile);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Add an active script before adding a script profile.",
    );
    await user.click(addProfile);
    expect(
      screen.queryByRole("heading", { name: "Add script profile" }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Status" }));
    await user.click(screen.getByRole("button", { name: "Archived" }));
    expect(await screen.findByText(archivedProfile.title)).toBeInTheDocument();
  });

  it("keeps profile filters available when no scripts remain but profiles exist", async () => {
    setEndpointStatus({ status: "empty", path: "scripts" });

    renderWithProviders(<ScriptProfilesTab />);

    expect(await screen.findByText(scriptProfile.title)).toBeInTheDocument();
    expect(screen.getByRole("searchbox")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Status" })).toBeInTheDocument();
  });

  it.each([
    ["archived", "archived"],
    ["all", ""],
  ])(
    "shows an empty message for the %s status without a search",
    async (status, label) => {
      setEndpointStatus({ status: "empty", path: "script-profiles" });

      renderWithProviders(
        <ScriptProfilesTab />,
        undefined,
        `/?status=${status}`,
      );

      expect(await screen.findByRole("searchbox")).toBeInTheDocument();
      expect(
        screen.getByText(
          `No ${label ? `${label} ` : ""}script profiles found.`,
        ),
      ).toBeInTheDocument();
    },
  );

  it("shows a search message when searching with a status filter", async () => {
    setEndpointStatus({ status: "empty", path: "script-profiles" });
    renderWithProviders(
      <ScriptProfilesTab />,
      undefined,
      "/?status=archived&search=missing",
    );

    expect(
      await screen.findByText(
        "No script profiles found according to your search parameters.",
      ),
    ).toBeInTheDocument();
  });

  it("shows the profile empty state when scripts exist but no profiles do", async () => {
    setEndpointStatus({ status: "empty", path: "script-profiles" });

    renderWithProviders(<ScriptProfilesTab />);

    expect(
      await screen.findByText("You haven't added any script profiles yet."),
    ).toBeInTheDocument();
  });

  it("keeps the profile filters available if the active scripts request fails", async () => {
    setEndpointStatus([
      { status: "error", path: "scripts" },
      { status: "empty", path: "script-profiles" },
    ]);

    renderWithProviders(<ScriptProfilesTab />);

    expect(await screen.findByRole("searchbox")).toBeInTheDocument();
    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Status" })).toBeInTheDocument();
    expect(
      screen.queryByText("You haven't added any script profiles yet."),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(
        "You need at least one active script to add a profile.",
      ),
    ).not.toBeInTheDocument();
  });

  it("renders the profiles list when active scripts exist", async () => {
    renderWithProviders(<ScriptProfilesTab />);

    expect(await screen.findByText(scriptProfile.title)).toBeInTheDocument();
  });

  it.each(["scripts", "scriptProfiles"])(
    "keeps controls visible during a %s refetch when archived profiles exist",
    async (queryKey) => {
      let refetching = false;
      const refetchRequest = vi.fn();
      const refetchCompleted = vi.fn();
      const countResponse = Promise.withResolvers<boolean>();
      server.use(
        http.get(`${API_URL}scripts`, async () => {
          if (refetching && queryKey === "scripts") {
            refetchRequest();
            await countResponse.promise;
          }
          return HttpResponse.json({ results: [], count: 1 });
        }),
        http.get(`${API_URL}script-profiles`, async ({ request }) => {
          const archived = new URL(request.url).searchParams.get("archived");
          if (archived === "all") {
            if (refetching && queryKey === "scriptProfiles") {
              refetchRequest();
              await countResponse.promise;
            }
            return HttpResponse.json({
              results: [{ ...scriptProfile, archived: true }],
              count: 1,
            });
          }
          return HttpResponse.json({ results: [], count: 0 });
        }),
      );
      const RefreshCounts = () => {
        const queryClient = useQueryClient();
        return (
          <button
            type="button"
            onClick={() => {
              void queryClient
                .invalidateQueries({ queryKey: [queryKey] })
                .then(() => {
                  refetchCompleted();
                });
            }}
          >
            Refresh counts
          </button>
        );
      };

      const user = userEvent.setup();
      renderWithProviders(
        <>
          <RefreshCounts />
          <ScriptProfilesTab />
        </>,
      );
      const search = await screen.findByRole("searchbox");
      const status = screen.getByRole("button", { name: "Status" });
      const addProfile = screen.getByRole("button", { name: "Add profile" });

      refetching = true;
      await user.click(screen.getByRole("button", { name: "Refresh counts" }));
      await waitFor(() => {
        expect(refetchRequest).toHaveBeenCalledOnce();
      });
      expect(screen.queryByRole("status")).not.toBeInTheDocument();
      expect(screen.getByRole("searchbox")).toBe(search);
      expect(screen.getByRole("button", { name: "Status" })).toBe(status);
      expect(screen.getByRole("button", { name: "Add profile" })).toBe(
        addProfile,
      );
      expect(
        screen.getByText("No active script profiles found."),
      ).toBeInTheDocument();

      countResponse.resolve(true);
      await waitFor(() => {
        expect(refetchCompleted).toHaveBeenCalledOnce();
      });
      expect(screen.getByRole("searchbox")).toBe(search);
    },
  );

  it.each(["empty", "active", "error"] as const)(
    "waits for the active scripts count refetch before showing onboarding (%s)",
    async (result) => {
      setEndpointStatus({ status: "empty", path: "script-profiles" });
      let refetching = false;
      const countRequest = vi.fn();
      const countResponse = Promise.withResolvers<boolean>();
      server.use(
        http.get(`${API_URL}scripts`, async () => {
          countRequest();
          if (refetching) {
            await countResponse.promise;
            if (result === "error") {
              return HttpResponse.json({}, { status: 500 });
            }
          }
          return HttpResponse.json({
            results: [],
            count: refetching && result === "active" ? 1 : 0,
          });
        }),
      );
      const RefreshScripts = () => {
        const queryClient = useQueryClient();
        return (
          <button
            type="button"
            onClick={() => {
              void queryClient.invalidateQueries({ queryKey: ["scripts"] });
            }}
          >
            Refresh scripts
          </button>
        );
      };

      const user = userEvent.setup();
      renderWithProviders(
        <>
          <RefreshScripts />
          <ScriptProfilesTab />
        </>,
      );
      const noScripts = "You need at least one active script to add a profile.";
      const noProfiles = "You haven't added any script profiles yet.";
      expect(await screen.findByText(noScripts)).toBeInTheDocument();

      refetching = true;
      await user.click(screen.getByRole("button", { name: "Refresh scripts" }));
      await waitFor(() => {
        expect(countRequest).toHaveBeenCalledTimes(2);
      });
      expect(screen.getByRole("status")).toBeInTheDocument();
      expect(screen.queryByText(noScripts)).not.toBeInTheDocument();
      expect(screen.queryByText(noProfiles)).not.toBeInTheDocument();
      expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();

      countResponse.resolve(true);
      if (result === "error") {
        expect(
          await screen.findByText("Something went wrong"),
        ).toBeInTheDocument();
        expect(screen.getByRole("searchbox")).toBeInTheDocument();
        expect(screen.queryByText(noScripts)).not.toBeInTheDocument();
        expect(screen.queryByText(noProfiles)).not.toBeInTheDocument();
      } else {
        expect(
          await screen.findByText(result === "active" ? noProfiles : noScripts),
        ).toBeInTheDocument();
      }
    },
  );

  it.each([false, true])(
    "shows loading while a cached empty profile count refetches (no active scripts: %s)",
    async (noActiveScripts) => {
      if (noActiveScripts) {
        setEndpointStatus({ status: "empty", path: "scripts" });
      }
      let refetching = false;
      const countRequest = vi.fn();
      const countResponse = Promise.withResolvers<boolean>();
      server.use(
        http.get(`${API_URL}script-profiles`, async ({ request }) => {
          const params = new URL(request.url).searchParams;
          if (params.get("archived") === "all") {
            countRequest();
            if (refetching) {
              await countResponse.promise;
            }
          }
          return HttpResponse.json({ results: [], count: 0 });
        }),
      );
      const RefreshCount = () => {
        const queryClient = useQueryClient();
        return (
          <button
            type="button"
            onClick={() => {
              void queryClient.invalidateQueries({
                queryKey: [
                  "scriptProfiles",
                  { archived: "all", limit: 1, offset: 0 },
                ],
                exact: true,
              });
            }}
          >
            Refresh count
          </button>
        );
      };

      const user = userEvent.setup();
      renderWithProviders(
        <>
          <RefreshCount />
          <ScriptProfilesTab />
        </>,
      );
      const emptyMessage = noActiveScripts
        ? "You need at least one active script to add a profile."
        : "You haven't added any script profiles yet.";
      expect(await screen.findByText(emptyMessage)).toBeInTheDocument();

      refetching = true;
      await user.click(screen.getByRole("button", { name: "Refresh count" }));
      await waitFor(() => {
        expect(countRequest).toHaveBeenCalledTimes(2);
      });
      expect(screen.getByRole("status")).toBeInTheDocument();
      expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
      expect(
        screen.queryByText("No active script profiles found."),
      ).not.toBeInTheDocument();
      expect(screen.queryByText(emptyMessage)).not.toBeInTheDocument();

      countResponse.resolve(true);
      expect(await screen.findByText(emptyMessage)).toBeInTheDocument();
    },
  );

  it("shows a persistent error and retries an initial profiles request failure", async () => {
    let shouldFail = true;
    server.use(
      http.get(`${API_URL}script-profiles`, ({ request }) => {
        const params = new URL(request.url).searchParams;
        if (params.get("archived") === "active" && params.has("limit")) {
          return shouldFail
            ? HttpResponse.json({}, { status: 500 })
            : HttpResponse.json({
                results: scriptProfiles,
                count: scriptProfiles.length,
              });
        }
        return HttpResponse.json({ results: [], count: 0 });
      }),
    );

    const user = userEvent.setup();
    renderWithProviders(<ScriptProfilesTab />);

    expect(
      await screen.findByText("Error loading script profiles"),
    ).toBeInTheDocument();
    expect(screen.getByRole("searchbox")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Status" })).toBeInTheDocument();
    expect(
      screen.queryByText("No active script profiles found."),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Close notification" }),
    );
    expect(
      screen.getByText("Error loading script profiles"),
    ).toBeInTheDocument();

    shouldFail = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText(scriptProfile.title)).toBeInTheDocument();
    expect(
      screen.queryByText("Error loading script profiles"),
    ).not.toBeInTheDocument();
  });

  it("hides stale profiles and pagination after a failed refetch and restores them on retry", async () => {
    let shouldFail = false;
    let retrying = false;
    const retryResponse = Promise.withResolvers<boolean>();
    server.use(
      http.get(`${API_URL}script-profiles`, async ({ request }) => {
        const params = new URL(request.url).searchParams;
        if (params.get("archived") === "active" && params.has("limit")) {
          if (retrying) {
            await retryResponse.promise;
          }
          return shouldFail
            ? HttpResponse.json({}, { status: 500 })
            : HttpResponse.json({ results: scriptProfiles, count: 100 });
        }
        return HttpResponse.json({ results: [], count: 0 });
      }),
    );
    const RefreshProfiles = () => {
      const queryClient = useQueryClient();
      return (
        <button
          type="button"
          onClick={() => {
            void queryClient.invalidateQueries({
              queryKey: ["scriptProfiles"],
            });
          }}
        >
          Refresh profiles
        </button>
      );
    };

    const user = userEvent.setup();
    renderWithProviders(
      <>
        <RefreshProfiles />
        <ScriptProfilesTab />
      </>,
    );

    expect(await screen.findByText(scriptProfile.title)).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: "Table pagination" }),
    ).toBeInTheDocument();

    shouldFail = true;
    await user.click(screen.getByRole("button", { name: "Refresh profiles" }));
    expect(
      await screen.findByText("Error loading script profiles"),
    ).toBeInTheDocument();
    expect(screen.queryByText(scriptProfile.title)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("navigation", { name: "Table pagination" }),
    ).not.toBeInTheDocument();

    shouldFail = false;
    retrying = true;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Try again" })).toHaveAttribute(
        "aria-disabled",
        "true",
      );
    });
    retryResponse.resolve(true);
    expect(await screen.findByText(scriptProfile.title)).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: "Table pagination" }),
    ).toBeInTheDocument();
  });

  it.each([false, true])(
    "does not trust a cached zero while the count refetch is pending or fails (no active scripts: %s)",
    async (noActiveScripts) => {
      if (noActiveScripts) {
        setEndpointStatus({ status: "empty", path: "scripts" });
      }
      let refetching = false;
      const countRequest = vi.fn();
      const countResponse = Promise.withResolvers<boolean>();
      server.use(
        http.get(`${API_URL}script-profiles`, async ({ request }) => {
          const params = new URL(request.url).searchParams;
          if (params.get("archived") === "all") {
            countRequest();
            if (refetching) {
              await countResponse.promise;
              return HttpResponse.json({}, { status: 500 });
            }
          }
          const results = refetching ? scriptProfiles : [];
          return HttpResponse.json({ results, count: results.length });
        }),
      );
      const RefreshProfiles = () => {
        const queryClient = useQueryClient();
        return (
          <button
            type="button"
            onClick={() => {
              void queryClient.invalidateQueries({
                queryKey: ["scriptProfiles"],
              });
            }}
          >
            Refresh profiles
          </button>
        );
      };

      const user = userEvent.setup();
      renderWithProviders(
        <>
          <RefreshProfiles />
          <ScriptProfilesTab />
        </>,
      );
      expect(
        await screen.findByText(
          noActiveScripts
            ? "You need at least one active script to add a profile."
            : "You haven't added any script profiles yet.",
        ),
      ).toBeInTheDocument();

      refetching = true;
      await user.click(
        screen.getByRole("button", { name: "Refresh profiles" }),
      );
      expect(await screen.findByText(scriptProfile.title)).toBeInTheDocument();
      expect(countRequest).toHaveBeenCalledTimes(2);
      expect(screen.getByRole("searchbox")).toBeInTheDocument();

      countResponse.resolve(true);
      expect(
        await screen.findByText("Something went wrong"),
      ).toBeInTheDocument();
      expect(screen.getByText(scriptProfile.title)).toBeInTheDocument();
      expect(screen.getByRole("searchbox")).toBeInTheDocument();
    },
  );

  it.each([false, true])(
    "does not show onboarding when the displayed profiles request fails (no active scripts: %s)",
    async (noActiveScripts) => {
      if (noActiveScripts) {
        setEndpointStatus({ status: "empty", path: "scripts" });
      }
      server.use(
        http.get(`${API_URL}script-profiles`, ({ request }) => {
          const params = new URL(request.url).searchParams;
          if (params.get("archived") === "active" && params.has("limit")) {
            return HttpResponse.json({}, { status: 500 });
          }
          return HttpResponse.json({ results: [], count: 0 });
        }),
      );

      renderWithProviders(<ScriptProfilesTab />);

      expect(
        await screen.findByText("Something went wrong"),
      ).toBeInTheDocument();
      expect(await screen.findByRole("searchbox")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Status" }),
      ).toBeInTheDocument();
      expect(
        screen.queryByText("You haven't added any script profiles yet."),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByText(
          "You need at least one active script to add a profile.",
        ),
      ).not.toBeInTheDocument();
    },
  );

  it.each(["/", "/?search=profile", "/?status=archived", "/?status=all"])(
    "does not request the onboarding count or block results for %s",
    async (path) => {
      const countRequest = vi.fn();
      server.use(
        http.get(`${API_URL}script-profiles`, ({ request }) => {
          const params = new URL(request.url).searchParams;
          if (params.get("archived") === "all" && params.get("limit") === "1") {
            countRequest();
            return HttpResponse.json({}, { status: 500 });
          }
          return HttpResponse.json({
            results: scriptProfiles,
            count: scriptProfiles.length,
          });
        }),
      );

      renderWithProviders(<ScriptProfilesTab />, undefined, path);

      expect(await screen.findByText(scriptProfile.title)).toBeInTheDocument();
      expect(screen.getByRole("searchbox")).toBeInTheDocument();
      expect(countRequest).not.toHaveBeenCalled();
    },
  );

  it("has a button to add a profile", async () => {
    renderWithProviders(<ScriptProfilesTab />);

    const user = userEvent.setup();

    await user.click(
      await screen.findByRole("button", { name: "Add profile" }),
    );
    await expectLoadingState();

    expect(
      await screen.findByRole("heading", { name: "Add script profile" }),
    ).toBeInTheDocument();
    await user.click(screen.getByLabelText("Close"));

    expect(
      screen.queryByRole("heading", { name: "Add script profile" }),
    ).not.toBeInTheDocument();
  });

  it("renders a side panel to edit", async () => {
    renderWithProviders(
      <ScriptProfilesTab />,
      undefined,
      `/?sidePath=edit&name=${scriptProfiles[0].id}`,
    );

    await expectLoadingState();
    expect(
      await within(screen.getByLabelText("Side panel")).findByRole("heading", {
        name: `Edit ${scriptProfiles[0].title}`,
      }),
    ).toBeInTheDocument();
  });

  it("renders a side panel to view", async () => {
    renderWithProviders(
      <ScriptProfilesTab />,
      undefined,
      `/?sidePath=view&name=${scriptProfiles[0].id}`,
    );

    await expectLoadingState();
    expect(
      await within(screen.getByLabelText("Side panel")).findByRole("heading", {
        name: scriptProfiles[0].title,
      }),
    ).toBeInTheDocument();
  });
});

describe("Script profiles request params", () => {
  let capturedUrl: URL | undefined;

  beforeEach(() => {
    capturedUrl = undefined;
    setEndpointStatus("default");

    server.use(
      http.get(`${API_URL}script-profiles`, ({ request }) => {
        const url = new URL(request.url);

        // Only capture the URL-param-driven request (paginated), which is the
        // one that forwards the `search` page param via `useGetScriptProfiles`.
        if (
          url.searchParams.get("archived") === "active" &&
          url.searchParams.has("limit")
        ) {
          capturedUrl = url;
        }

        return HttpResponse.json({
          results: scriptProfiles,
          count: scriptProfiles.length,
          next: null,
          previous: null,
        });
      }),
    );
  });

  it("omits search entirely when the page param is empty", async () => {
    renderWithProviders(<ScriptProfilesTab />, undefined, "/");

    await vi.waitFor(() => {
      expect(capturedUrl).toBeDefined();
    });

    expect(capturedUrl?.searchParams.has("search")).toBe(false);
  });
});
