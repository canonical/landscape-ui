import { API_URL, API_URL_OLD } from "@/constants";
import { setEndpointStatus } from "@/tests/controllers/controller";
import {
  instances,
  ubuntuInstance,
  windowsInstance,
} from "@/tests/mocks/instance";
import { activities } from "@/tests/mocks/activity";
import { scripts } from "@/tests/mocks/script";
import { renderWithProviders } from "@/tests/render";
import server from "@/tests/server";
import { generatePaginatedResponse } from "@/tests/server/handlers/_helpers";
import type { Instance } from "@/types/Instance";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import RunScriptForm from "./RunScriptForm";
import {
  INSTANCE_OPTIONS_LIMIT,
  TAGGED_INSTANCES_PREVIEW_LIMIT,
} from "./constants";

const [script] = scripts;
const INSTANCES_OVER_PICKER_LIMIT = 500;

// Captures every request to the computers endpoint so tests can assert on
// the pagination and query each one carries.
const captureInstanceRequests = (
  count: number = instances.length,
  data: Instance[] = instances,
) => {
  const requests: URL[] = [];

  server.use(
    http.get(`${API_URL}computers`, ({ request }) => {
      const url = new URL(request.url);
      requests.push(url);

      // A negated distribution search also omits instances without an OS.
      const results = url.searchParams
        .get("query")
        ?.includes("NOT distribution:windows")
        ? data.filter(
            ({ distribution_info }) =>
              distribution_info &&
              distribution_info.distributor !== "Microsoft",
          )
        : data;

      return HttpResponse.json({
        ...generatePaginatedResponse<Instance>({
          data: results,
          limit: Number(url.searchParams.get("limit")) || results.length,
          offset: Number(url.searchParams.get("offset")) || 0,
        }),
        count,
      });
    }),
  );

  return requests;
};

const selectTag = async (
  user: ReturnType<typeof userEvent.setup>,
  tagName: string,
) => {
  await user.click(await screen.findByRole("combobox", { name: "Tags" }));
  await user.click(await screen.findByRole("checkbox", { name: tagName }));
};

const instanceWithoutOs = instances.find(
  ({ distribution_info }) => !distribution_info,
);
assert(instanceWithoutOs);

describe("RunScriptForm", () => {
  const user = userEvent.setup();

  beforeEach(() => {
    setEndpointStatus("default");
  });

  it("should display run script form", async () => {
    renderWithProviders(<RunScriptForm script={script} />);

    expect(await screen.findByText(/run script/i)).toBeInTheDocument();

    const tagsRadio = screen.getByRole("radio", {
      name: /tags/i,
    });

    const instanceIdsRadio = screen.getByRole("radio", {
      name: /instance names/i,
    });

    expect(tagsRadio).toBeInTheDocument();
    expect(instanceIdsRadio).toBeInTheDocument();

    expect(tagsRadio).toBeChecked();
    expect(instanceIdsRadio).not.toBeChecked();

    expect(screen.getByText(/select tags/i)).toBeInTheDocument();
    expect(screen.getByText(/run as user/i)).toBeInTheDocument();
    expect(screen.getByText("Time limit (seconds)")).toBeInTheDocument();
    expect(screen.getByText(/delivery time/i)).toBeInTheDocument();
  });

  it("should display instance names when instance names radio is checked", async () => {
    renderWithProviders(<RunScriptForm script={script} />);

    const instanceIdsRadio = await screen.findByRole("radio", {
      name: /instance names/i,
    });

    await user.click(instanceIdsRadio);

    expect(screen.getByText("Select instances")).toBeInTheDocument();
  });

  it("lets an instance without a reported OS be selected and targeted by ID", async () => {
    captureInstanceRequests(2, [instanceWithoutOs, windowsInstance]);
    const queries: (string | null)[] = [];
    server.use(
      http.get(API_URL_OLD, ({ request }) => {
        const params = new URL(request.url).searchParams;
        if (params.get("action") !== "ExecuteScript") {
          return;
        }
        queries.push(params.get("query"));
        return HttpResponse.json(activities[0]);
      }),
    );

    renderWithProviders(<RunScriptForm script={script} />);
    await user.click(
      await screen.findByRole("radio", { name: "Instance names" }),
    );
    await user.click(
      await screen.findByRole("combobox", { name: "Instances" }),
    );

    expect(
      screen.queryByRole("checkbox", { name: windowsInstance.title }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("Operating system not reported"),
    ).not.toBeInTheDocument();
    await user.click(
      await screen.findByRole("checkbox", { name: instanceWithoutOs.title }),
    );
    expect(
      screen.getByText("Operating system not reported"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Run script" }));
    expect(
      await screen.findByText("Script execution queued"),
    ).toBeInTheDocument();
    expect(queries).toEqual([`id:${instanceWithoutOs.id}`]);
  });

  it("uses the multiple-instance warning even when only one selected instance has no OS", async () => {
    captureInstanceRequests(2, [ubuntuInstance, instanceWithoutOs]);
    renderWithProviders(<RunScriptForm script={script} />);

    await user.click(
      await screen.findByRole("radio", { name: "Instance names" }),
    );
    await user.click(
      await screen.findByRole("combobox", { name: "Instances" }),
    );
    await user.click(
      await screen.findByRole("checkbox", { name: ubuntuInstance.title }),
    );
    await user.click(
      await screen.findByRole("checkbox", { name: instanceWithoutOs.title }),
    );

    expect(
      screen.getByText(
        "Operating system not reported on one or more selected instances",
      ),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("checkbox", { name: ubuntuInstance.title }),
    );
    expect(
      screen.getByText("Operating system not reported"),
    ).toBeInTheDocument();
  });

  it("should display the code editor with its label", async () => {
    renderWithProviders(<RunScriptForm script={script} />);

    expect(await screen.findByText(/script code/i)).toBeInTheDocument();
    expect(
      screen.getByRole("textbox", { name: "Script code" }),
    ).toBeInTheDocument();
  });

  it("should change submit button label to 'Save and run' when code is modified", async () => {
    renderWithProviders(<RunScriptForm script={script} />);

    await screen.findByRole("button", { name: /run script/i });

    const codeEditor = screen.getByRole("textbox", { name: "Script code" });
    await user.clear(codeEditor);
    await user.type(codeEditor, "#!/bin/bash\necho hello");

    expect(
      screen.getByRole("button", { name: /save and run/i }),
    ).toBeInTheDocument();
  });

  it("should show the edit confirmation modal when code is modified and submit is clicked", async () => {
    renderWithProviders(<RunScriptForm script={script} />);

    await selectTag(user, "appservers");

    const codeEditor = screen.getByRole("textbox", { name: "Script code" });
    await user.clear(codeEditor);
    await user.type(codeEditor, "#!/bin/bash\necho hello");

    expect(
      await screen.findByRole("button", { name: /save and run/i }),
    ).not.toHaveAttribute("aria-disabled", "true");

    await user.click(screen.getByRole("button", { name: /save and run/i }));

    expect(
      await screen.findByText(/submit new version of/i),
    ).toBeInTheDocument();
  });

  it("should run the script without showing the edit confirmation modal when code is not modified", async () => {
    renderWithProviders(<RunScriptForm script={script} />);

    await selectTag(user, "appservers");

    expect(
      await screen.findByRole("button", { name: /run script/i }),
    ).not.toHaveAttribute("aria-disabled", "true");

    await user.click(screen.getByRole("button", { name: /run script/i }));

    expect(
      screen.queryByText(/submit new version of/i),
    ).not.toBeInTheDocument();

    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: "Run script" }),
    );

    expect(
      await screen.findByText(/script execution queued/i),
    ).toBeInTheDocument();
  });

  it("should call editScript before runScript when submitting with modified code", async () => {
    renderWithProviders(<RunScriptForm script={script} />);

    await selectTag(user, "appservers");

    const codeEditor = screen.getByRole("textbox", { name: "Script code" });
    await user.clear(codeEditor);
    await user.type(codeEditor, "#!/bin/bash\necho hello");

    expect(
      await screen.findByRole("button", { name: /save and run/i }),
    ).not.toHaveAttribute("aria-disabled", "true");

    await user.click(screen.getByRole("button", { name: /save and run/i }));

    const editConfirmButton = await screen.findByRole("button", {
      name: "Submit and run",
    });
    await user.click(editConfirmButton);

    const runConfirmButton = await screen.findByRole("button", {
      name: "Run script",
    });

    expect(runConfirmButton).not.toHaveAttribute("aria-disabled", "true");

    await user.click(runConfirmButton);

    expect(
      await screen.findByText(/script execution queued/i),
    ).toBeInTheDocument();
  });

  it("should show 'no instances to run script on' modal when submitting with tags that have no script-capable instances", async () => {
    const scriptWithoutTaggedInstances = {
      ...script,
      access_group: "empty-access-group access-group:empty-access-group",
    };

    renderWithProviders(
      <RunScriptForm script={scriptWithoutTaggedInstances} />,
    );

    await selectTag(user, "appservers");

    const runButton = await screen.findByRole("button", {
      name: /run script/i,
    });

    await user.click(runButton);

    expect(
      await screen.findByText(/no instances to run script on/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/select different tags and try again/i),
    ).toBeInTheDocument();
  });

  it("explains when a partial tag preview has no eligible instances", async () => {
    const matchingInstancesCount = TAGGED_INSTANCES_PREVIEW_LIMIT + 1;
    captureInstanceRequests(matchingInstancesCount, [windowsInstance]);

    renderWithProviders(<RunScriptForm script={script} />);

    await selectTag(user, "appservers");
    await user.click(
      await screen.findByRole("button", { name: /run script/i }),
    );

    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText("No eligible instances in the preview"),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        "None of the instances in the preview can run scripts. Other instances may match the selected tags. Select different tags and try again.",
      ),
    ).toBeInTheDocument();
  });

  it("includes unreported OS instances, but not Windows hosts, in a complete tag preview", async () => {
    captureInstanceRequests(2, [instanceWithoutOs, windowsInstance]);

    renderWithProviders(<RunScriptForm script={script} />);

    await selectTag(user, "appservers");

    const runButton = await screen.findByRole("button", {
      name: /run script/i,
    });
    expect(runButton).not.toHaveAttribute("aria-disabled", "true");

    await user.click(runButton);

    expect(
      await screen.findByText(
        /the following eligible instances are associated with/i,
      ),
    ).toBeInTheDocument();

    const dialog = screen.getByRole("dialog");
    expect(
      within(dialog).getByRole("columnheader", { name: /instance/i }),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(instanceWithoutOs.title),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        "Operating system not reported on one or more selected instances",
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByText(windowsInstance.title),
    ).not.toBeInTheDocument();
    expect(
      within(dialog).queryByText(/the preview shows/i),
    ).not.toBeInTheDocument();
  });

  it("should show the total target count when the run modal lists only a preview of the matching instances", async () => {
    const eligibleInstances = [ubuntuInstance, instanceWithoutOs];
    const matchingInstancesCount = 1234;

    setEndpointStatus({
      status: "variant",
      path: "computers",
      response: {
        count: matchingInstancesCount,
        results: [...eligibleInstances, windowsInstance],
        next: null,
        previous: null,
      },
    });

    renderWithProviders(<RunScriptForm script={script} />);

    await selectTag(user, "appservers");

    await user.click(
      await screen.findByRole("button", { name: /run script/i }),
    );

    const dialog = await screen.findByRole("dialog");

    expect(
      within(dialog).getByText(
        new RegExp(
          `matches ${matchingInstancesCount.toLocaleString()} instances\\. The preview shows ${eligibleInstances.length} eligible instances`,
          "i",
        ),
      ),
    ).toBeInTheDocument();
    eligibleInstances.forEach(({ title }) => {
      expect(within(dialog).getByText(title)).toBeInTheDocument();
    });
  });

  it("should ignore the page's URL pagination and fetch the instance list only in instance names mode", async () => {
    const requests = captureInstanceRequests();

    renderWithProviders(
      <RunScriptForm script={script} />,
      undefined,
      "/scripts?page=3&pageSize=50",
    );

    await selectTag(user, "appservers");
    await user.click(
      await screen.findByRole("button", { name: /run script/i }),
    );
    const dialog = await screen.findByRole("dialog");

    const previewRequest = requests.find((url) =>
      url.searchParams.get("query")?.includes("tag:appservers"),
    );
    expect(previewRequest?.searchParams.get("limit")).toBe(
      String(TAGGED_INSTANCES_PREVIEW_LIMIT),
    );
    expect(previewRequest?.searchParams.has("offset")).toBe(false);

    const pickerLimit = String(INSTANCE_OPTIONS_LIMIT);
    expect(
      requests.some((url) => url.searchParams.get("limit") === pickerLimit),
    ).toBe(false);

    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("radio", { name: /instance names/i }));
    await screen.findByText("Select instances");

    const pickerRequest = requests.find(
      (url) => url.searchParams.get("limit") === pickerLimit,
    );
    expect(pickerRequest).toBeDefined();
    expect(pickerRequest?.searchParams.has("offset")).toBe(false);

    requests.forEach((url) => {
      expect(url.searchParams.get("offset")).not.toBe("100");
      expect(url.searchParams.get("limit")).not.toBe("50");
    });
  });

  it("should tell the user when the instance picker is capped", async () => {
    const instancesCount = INSTANCE_OPTIONS_LIMIT + INSTANCES_OVER_PICKER_LIMIT;
    captureInstanceRequests(instancesCount);

    renderWithProviders(<RunScriptForm script={script} />);

    await user.click(
      await screen.findByRole("radio", { name: /instance names/i }),
    );

    expect(
      await screen.findByText(
        new RegExp(
          `showing eligible instances from the first ${INSTANCE_OPTIONS_LIMIT.toLocaleString()} of the ${instancesCount.toLocaleString()} instances`,
          "i",
        ),
      ),
    ).toBeInTheDocument();
  });

  it("should not mention a cap when the instance picker lists every instance", async () => {
    captureInstanceRequests();

    renderWithProviders(<RunScriptForm script={script} />);

    await user.click(
      await screen.findByRole("radio", { name: /instance names/i }),
    );
    await screen.findByText("Select instances");

    expect(
      screen.queryByText(/showing eligible instances from the first/i),
    ).not.toBeInTheDocument();
  });

  it("explains when the instance picker has no eligible instances", async () => {
    captureInstanceRequests(1, [windowsInstance]);

    renderWithProviders(<RunScriptForm script={script} />);

    await user.click(
      await screen.findByRole("radio", { name: /instance names/i }),
    );

    expect(
      await screen.findByText(
        "There are no eligible instances in this script's access group.",
      ),
    ).toBeInTheDocument();
  });

  it("should show warning notification on tag blur when selected tags have no associated instances", async () => {
    const scriptWithoutTaggedInstances = {
      ...script,
      access_group: "empty-access-group access-group:empty-access-group",
    };

    renderWithProviders(
      <RunScriptForm script={scriptWithoutTaggedInstances} />,
    );

    await selectTag(user, "appservers");

    // Click another input to close the dropdown and trigger the onClose callback,
    // which sets hasClosedTagDropdown=true (required to display the warning).
    await user.click(screen.getByRole("textbox", { name: /run as user/i }));

    expect(
      await screen.findByText(
        "There are no instances with the selected tags that can run scripts.",
      ),
    ).toBeInTheDocument();

    expect(
      screen.queryByText(
        /the following eligible instances are associated with/i,
      ),
    ).not.toBeInTheDocument();
  });
});
