import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { API_URL } from "@/constants";
import { instances } from "@/tests/mocks/instance";
import { renderWithProviders } from "@/tests/render";
import server from "@/tests/server";
import { generatePaginatedResponse } from "@/tests/server/handlers/_helpers";
import type { Instance } from "@/types/Instance";
import ExistingInstanceDropdown from "./ExistingInstanceDropdown";

describe("ExistingInstanceDropdown", () => {
  const user = userEvent.setup();

  const defaultProps = {
    id: "existing-instance",
    label: "Existing instance",
    instance: null,
    onChange: vi.fn(),
    excludedIds: [],
  };

  const getSearchbox = () =>
    screen.getByRole("searchbox", { name: defaultProps.label });

  const getOption = (name: RegExp | string) =>
    screen.queryByRole("option", { name, hidden: true });

  // Autocomplete suggestions are hidden by stylesheet rules under jsdom, so
  // they must be queried with `hidden: true`.
  const openDropdown = async () => {
    await user.click(getSearchbox());
  };

  it("shows suggestions when the searchbox is focused", async () => {
    renderWithProviders(<ExistingInstanceDropdown {...defaultProps} />);

    await openDropdown();

    expect(
      await screen.findByRole("option", {
        name: new RegExp(instances[0].title),
        hidden: true,
      }),
    ).toBeInTheDocument();
  });

  it("filters suggestions by the search query", async () => {
    const capturedQueries: (string | null)[] = [];

    server.use(
      http.get(`${API_URL}computers`, ({ request }) => {
        capturedQueries.push(
          new URL(request.url).searchParams.get("query"),
        );

        const query =
          new URL(request.url).searchParams.get("query") ?? "";

        return HttpResponse.json(
          generatePaginatedResponse<Instance>({
            data: instances.filter((instance) =>
              instance.title.toLowerCase().includes(query.toLowerCase()),
            ),
            limit: 20,
            offset: 0,
          }),
        );
      }),
    );

    renderWithProviders(<ExistingInstanceDropdown {...defaultProps} />);

    await openDropdown();
    await user.type(getSearchbox(), instances[1].title);

    await waitFor(() => {
      expect(capturedQueries).toContain(instances[1].title);
    });

    // The backend 400s on an explicitly-empty `query` param, so the initial
    // unfiltered request must omit it entirely.
    expect(capturedQueries[0]).toBeNull();

    expect(
      await screen.findByRole("option", {
        name: new RegExp(instances[1].title),
        hidden: true,
      }),
    ).toBeInTheDocument();
    expect(getOption(new RegExp(instances[0].title))).not.toBeInTheDocument();
  });

  it("selects an instance and shows its title in the searchbox", async () => {
    const StatefulDropdown = () => {
      const [instance, setInstance] = useState<Instance | null>(null);

      return (
        <ExistingInstanceDropdown
          {...defaultProps}
          instance={instance}
          onChange={setInstance}
        />
      );
    };

    renderWithProviders(<StatefulDropdown />);

    await openDropdown();
    await user.click(
      await screen.findByRole("option", {
        name: new RegExp(instances[0].title),
        hidden: true,
      }),
    );

    expect(getSearchbox()).toHaveValue(instances[0].title);
  });

  it("clears the selection with the searchbox's clear button", async () => {
    const StatefulDropdown = () => {
      const [instance, setInstance] = useState<Instance | null>(null);

      return (
        <ExistingInstanceDropdown
          {...defaultProps}
          instance={instance}
          onChange={setInstance}
        />
      );
    };

    renderWithProviders(<StatefulDropdown />);

    await openDropdown();
    await user.click(
      await screen.findByRole("option", {
        name: new RegExp(instances[0].title),
        hidden: true,
      }),
    );

    await user.click(
      screen.getByRole("button", { name: "Clear search field" }),
    );

    expect(getSearchbox()).toHaveValue("");

    // The cleared instance is offered again.
    expect(
      await screen.findByRole("option", {
        name: new RegExp(instances[0].title),
        hidden: true,
      }),
    ).toBeInTheDocument();
  });

  it("clears the selection when the user edits the selected title", async () => {
    const onChange = vi.fn();
    const StatefulDropdown = () => {
      const [instance, setInstance] = useState<Instance | null>(null);

      return (
        <ExistingInstanceDropdown
          {...defaultProps}
          instance={instance}
          onChange={(value) => {
            onChange(value);
            setInstance(value);
          }}
        />
      );
    };

    renderWithProviders(<StatefulDropdown />);

    await openDropdown();
    await user.click(
      await screen.findByRole("option", {
        name: new RegExp(instances[0].title),
        hidden: true,
      }),
    );

    onChange.mockClear();
    await user.type(getSearchbox(), "x");

    expect(onChange).toHaveBeenCalledWith(null);
  });

  it("does not offer instances whose ids are excluded", async () => {
    renderWithProviders(
      <ExistingInstanceDropdown
        {...defaultProps}
        excludedIds={[instances[0].id]}
      />,
    );

    await openDropdown();

    expect(
      await screen.findByRole("option", {
        name: new RegExp(instances[1].title),
        hidden: true,
      }),
    ).toBeInTheDocument();
    expect(getOption(new RegExp(instances[0].title))).not.toBeInTheDocument();
  });

  it("shows an empty state when no instances are available", async () => {
    server.use(
      http.get(`${API_URL}computers`, () =>
        HttpResponse.json(
          generatePaginatedResponse<Instance>({
            data: [],
            limit: 20,
            offset: 0,
          }),
        ),
      ),
    );

    renderWithProviders(<ExistingInstanceDropdown {...defaultProps} />);

    await openDropdown();

    expect(await screen.findByText("No instances available")).toBeInTheDocument();

    await user.type(getSearchbox(), "missing");

    expect(
      await screen.findByText('No instances found by "missing"'),
    ).toBeInTheDocument();
  });

  it("renders the help slot", () => {
    renderWithProviders(
      <ExistingInstanceDropdown {...defaultProps} help={<p>Some help</p>} />,
    );

    expect(screen.getByText("Some help")).toBeInTheDocument();
  });
});
