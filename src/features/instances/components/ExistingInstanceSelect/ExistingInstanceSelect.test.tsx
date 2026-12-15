import { API_URL } from "@/constants";
import { instances } from "@/tests/mocks/instance";
import { renderWithProviders } from "@/tests/render";
import server from "@/tests/server";
import { generatePaginatedResponse } from "@/tests/server/handlers/_helpers";
import type { Instance } from "@/types/Instance";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";
import ExistingInstanceSelect from "./ExistingInstanceSelect";

const [firstInstance, secondInstance] = instances;
assert(firstInstance);
assert(secondInstance);

const optionName = ({ title, hostname }: Instance) =>
  hostname && hostname !== title ? `${title} (${hostname})` : title;

describe("ExistingInstanceSelect", () => {
  const user = userEvent.setup();

  const defaultProps = {
    id: "existing-instance",
    label: "Existing instance",
    instance: null,
    onChange: vi.fn(),
    excludedIds: [],
  };

  const openDropdown = async () => {
    await user.click(screen.getByRole("button", { name: defaultProps.label }));
  };

  const filterByQuery = () => {
    const queries: (string | null)[] = [];

    server.use(
      http.get(`${API_URL}computers`, ({ request }) => {
        const query = new URL(request.url).searchParams.get("query");
        queries.push(query);

        return HttpResponse.json(
          generatePaginatedResponse<Instance>({
            data: instances.filter(({ title }) =>
              title.toLowerCase().includes((query ?? "").toLowerCase()),
            ),
            limit: 20,
            offset: 0,
          }),
        );
      }),
    );

    return queries;
  };

  it("shows the default toggle label without a selection", () => {
    renderWithProviders(<ExistingInstanceSelect {...defaultProps} />);

    expect(
      screen.getByRole("button", { name: defaultProps.label }),
    ).toHaveTextContent("Select existing instance");
  });

  it("calls onChange with the chosen instance", async () => {
    const onChange = vi.fn();
    renderWithProviders(
      <ExistingInstanceSelect {...defaultProps} onChange={onChange} />,
    );

    await openDropdown();
    await user.click(
      await screen.findByRole("option", { name: optionName(firstInstance) }),
    );

    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ id: firstInstance.id }),
    );
  });

  it("searches on the server", async () => {
    const queries = filterByQuery();
    renderWithProviders(<ExistingInstanceSelect {...defaultProps} />);

    await openDropdown();
    await user.type(
      await screen.findByPlaceholderText("Search instances"),
      secondInstance.title,
    );

    await waitFor(() => {
      expect(queries).toContain(secondInstance.title);
    });
  });

  it("keeps focus in the search box when results arrive", async () => {
    const queries = filterByQuery();
    renderWithProviders(<ExistingInstanceSelect {...defaultProps} />);

    await openDropdown();
    const search = await screen.findByPlaceholderText("Search instances");
    await waitFor(() => {
      expect(search).toHaveFocus();
    });

    const typed = firstInstance.title.slice(0, 3);
    await user.keyboard(typed.slice(0, 2));
    await waitFor(() => {
      expect(queries).toContain(typed.slice(0, 2));
    });
    await screen.findByRole("option", { name: optionName(firstInstance) });

    await user.keyboard(typed.slice(2));

    expect(search).toHaveFocus();
    expect(search).toHaveValue(typed);
  });

  it("keeps focus in the search box when the menu repositions", async () => {
    renderWithProviders(<ExistingInstanceSelect {...defaultProps} />);

    await openDropdown();
    const search = await screen.findByPlaceholderText("Search instances");
    await waitFor(() => {
      expect(search).toHaveFocus();
    });

    fireEvent.scroll(document);

    await waitFor(() => {
      expect(search).toHaveFocus();
    });
    await user.keyboard("a");
    expect(search).toHaveValue("a");
  });

  // The backend rejects an empty `query` param, so it must be left out.
  it("omits the query param when the search is empty", async () => {
    const queries = filterByQuery();
    renderWithProviders(<ExistingInstanceSelect {...defaultProps} />);

    await openDropdown();
    await waitFor(() => {
      expect(queries).toHaveLength(1);
    });
    expect(queries[0]).toBeNull();

    const search = await screen.findByPlaceholderText("Search instances");
    await user.type(search, secondInstance.title);
    await waitFor(() => {
      expect(queries).toContain(secondInstance.title);
    });

    const requestCount = queries.length;
    await user.clear(search);
    await waitFor(() => {
      expect(queries.length).toBeGreaterThan(requestCount);
    });
    expect(queries.at(-1)).toBeNull();
  });

  it("keeps the selected instance's label when a search doesn't return it", async () => {
    filterByQuery();
    renderWithProviders(
      <ExistingInstanceSelect {...defaultProps} instance={firstInstance} />,
    );

    await openDropdown();
    await user.type(
      await screen.findByPlaceholderText("Search instances"),
      "no-such-instance",
    );

    expect(
      await screen.findByText('No instances found by "no-such-instance"'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: defaultProps.label }),
    ).toHaveTextContent(firstInstance.title);
  });

  it("picks the top search result on Enter, not the current selection", async () => {
    filterByQuery();
    const onChange = vi.fn();
    renderWithProviders(
      <ExistingInstanceSelect
        {...defaultProps}
        instance={firstInstance}
        onChange={onChange}
      />,
    );

    await openDropdown();
    await user.type(
      await screen.findByPlaceholderText("Search instances"),
      secondInstance.title,
    );
    // The search result plus the selection, which the search doesn't return.
    await waitFor(() => {
      expect(screen.getAllByRole("option")).toHaveLength(2);
    });
    await user.keyboard("{Enter}");

    expect(onChange).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ id: secondInstance.id }),
    );
  });

  it("marks excluded instances as already selected", async () => {
    renderWithProviders(
      <ExistingInstanceSelect
        {...defaultProps}
        excludedIds={[firstInstance.id]}
      />,
    );

    await openDropdown();

    expect(
      await screen.findByRole("option", {
        name: `${optionName(firstInstance)} – already selected`,
      }),
    ).toHaveClass("disabled");
  });

  it("doesn't call onChange when Enter picks an excluded instance", async () => {
    const onChange = vi.fn();
    renderWithProviders(
      <ExistingInstanceSelect
        {...defaultProps}
        onChange={onChange}
        excludedIds={[firstInstance.id]}
      />,
    );

    await openDropdown();
    await screen.findByRole("option", {
      name: `${optionName(firstInstance)} – already selected`,
    });
    const search = screen.getByPlaceholderText("Search instances");
    await waitFor(() => {
      expect(search).toHaveFocus();
    });
    await user.keyboard("{Enter}");

    expect(onChange).not.toHaveBeenCalled();
  });

  it("drops the search after closing without choosing", async () => {
    const queries = filterByQuery();
    renderWithProviders(<ExistingInstanceSelect {...defaultProps} />);

    await openDropdown();
    await user.type(
      await screen.findByPlaceholderText("Search instances"),
      secondInstance.title,
    );
    await waitFor(() => {
      expect(queries).toContain(secondInstance.title);
    });

    await user.keyboard("{Escape}");
    await openDropdown();

    // Checked at once, not retried: the reset must not wait for the debounce.
    expect(
      screen.getByRole("option", { name: optionName(firstInstance) }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: optionName(secondInstance) }),
    ).toBeInTheDocument();
  });

  it("says when there are no instances", async () => {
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
    renderWithProviders(<ExistingInstanceSelect {...defaultProps} />);

    await openDropdown();

    expect(
      await screen.findByText("No instances available"),
    ).toBeInTheDocument();
  });

  it("shows a failed search in the dropdown instead of throwing", async () => {
    server.use(
      http.get(`${API_URL}computers`, () =>
        HttpResponse.json(
          { error: "BadRequest", message: "Invalid query" },
          { status: 400 },
        ),
      ),
    );
    renderWithProviders(<ExistingInstanceSelect {...defaultProps} />);

    await openDropdown();

    expect(
      await screen.findByText(
        "Couldn't load instances. Try a different search.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: defaultProps.label }),
    ).toBeInTheDocument();
  });
});
