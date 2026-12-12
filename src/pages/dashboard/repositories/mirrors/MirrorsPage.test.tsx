import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import userEvent from "@testing-library/user-event";
import { setEndpointStatus } from "@/tests/controllers/controller";
import {
  expectLoadingState,
  resetScreenSize,
  setScreenSize,
} from "@/tests/helpers";
import { renderWithProviders } from "@/tests/render";
import MirrorsPage from "./MirrorsPage";
import { Suspense } from "react";
import LoadingState from "@/components/layout/LoadingState";
import { DEBARCHIVE_DOCUMENTATION_URL } from "@/features/repositories";
import { mirrors } from "@/tests/mocks/mirrors";

describe("MirrorsPage", () => {
  afterEach(() => {
    resetScreenSize();
    setEndpointStatus("default");
  });

  it("renders the page heading and mirrors list", async () => {
    setScreenSize("lg");

    renderWithProviders(
      <Suspense fallback={<LoadingState />}>
        <MirrorsPage />
      </Suspense>,
    );

    expect(
      await screen.findByRole("heading", { name: "Mirrors" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Ubuntu archive mirror")).toBeInTheDocument();
    const addMirrorButton = screen.getByRole("button", { name: "Add mirror" });
    expect(addMirrorButton).toBeEnabled();
    expect(addMirrorButton).toHaveClass(
      "ds",
      "button",
      "primary",
      "constructive",
    );
    expect(addMirrorButton).toHaveIcon("plus");
  });

  it("shows empty state when there are no mirrors", async () => {
    setEndpointStatus({ status: "empty", path: "mirrors" });

    renderWithProviders(
      <Suspense fallback={<LoadingState />}>
        <MirrorsPage />
      </Suspense>,
    );

    expect(
      await screen.findByText("You don’t have any mirrors yet"),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("link", {
        name: /learn more about repository mirroring/i,
      }),
    ).toHaveAttribute("href", DEBARCHIVE_DOCUMENTATION_URL);

    expect(
      screen.getByRole("button", { name: /add mirror/i }),
    ).toBeInTheDocument();
  });

  it("shows empty list when there are no mirrors with search", async () => {
    renderWithProviders(
      <Suspense fallback={<LoadingState />}>
        <MirrorsPage />
      </Suspense>,
      undefined,
      "?search=randomsearchterm",
    );

    expect(
      await screen.findByText(
        /No mirrors found with the search: "randomsearchterm"/i,
      ),
    ).toBeInTheDocument();
  });

  it("filters mirrors by substring matching (middle of display name)", async () => {
    setScreenSize("lg");

    renderWithProviders(
      <Suspense fallback={<LoadingState />}>
        <MirrorsPage />
      </Suspense>,
      undefined,
      "?search=archive",
    );

    expect(await screen.findByText(mirrors[0].displayName)).toBeInTheDocument();

    expect(screen.queryByText(mirrors[1].displayName)).not.toBeInTheDocument();
  });

  it("opens add mirror side panel when Add mirror is clicked", async () => {
    const user = userEvent.setup();
    setScreenSize("lg");

    renderWithProviders(
      <Suspense fallback={<LoadingState />}>
        <MirrorsPage />
      </Suspense>,
    );

    await screen.findByRole("heading", { name: "Mirrors" });
    await user.click(screen.getByRole("button", { name: "Add mirror" }));

    expect(
      await screen.findByRole("heading", { name: "Add mirror" }),
    ).toBeInTheDocument();
  });

  it("renders the edit form side panel when sidePath=edit is in the URL", async () => {
    renderWithProviders(
      <Suspense fallback={<LoadingState />}>
        <MirrorsPage />
      </Suspense>,
      undefined,
      "/?sidePath=edit&name=mirrors/ubuntu-archive-mirror",
    );

    await expectLoadingState();

    expect(
      await within(screen.getByLabelText("Side panel")).findByRole("button", {
        name: /save changes/i,
      }),
    ).toBeInTheDocument();
  });

  it("renders the view form side panel when sidePath=view is in the URL", async () => {
    setScreenSize("xxl");

    renderWithProviders(
      <Suspense fallback={<LoadingState />}>
        <MirrorsPage />
      </Suspense>,
      undefined,
      "/?sidePath=view&name=mirrors/ubuntu-archive-mirror",
    );

    await expectLoadingState();

    expect(
      await within(screen.getByLabelText("Side panel")).findByRole("button", {
        name: /remove/i,
      }),
    ).toBeInTheDocument();
  });

  it("shows an error state when the mirror is not found", async () => {
    setScreenSize("xxl");

    renderWithProviders(
      <Suspense fallback={<LoadingState />}>
        <MirrorsPage />
      </Suspense>,
      undefined,
      "/?sidePath=view&name=mirrors/bad-id",
    );

    const sidePanel = await screen.findByLabelText("Side panel");

    expect(
      await within(sidePanel).findByText("Something went wrong"),
    ).toBeInTheDocument();
    expect(within(sidePanel).queryByRole("status")).not.toBeInTheDocument();
  });

  it("renders the publish form side panel when sidePath=publish is in the URL", async () => {
    renderWithProviders(
      <Suspense fallback={<LoadingState />}>
        <MirrorsPage />
      </Suspense>,
      undefined,
      "/?sidePath=publish&name=mirrors/ubuntu-archive-mirror",
    );

    await expectLoadingState();

    expect(
      await within(screen.getByLabelText("Side panel")).findByRole("button", {
        name: /publish mirror/i,
      }),
    ).toBeInTheDocument();
  });

  it("renders the logs side panel when sidePath=logs is in the URL", async () => {
    setScreenSize("xxl");

    renderWithProviders(
      <Suspense fallback={<LoadingState />}>
        <MirrorsPage />
      </Suspense>,
      undefined,
      "/?sidePath=logs&name=mirrors/third-party-mirror",
    );

    await expectLoadingState();

    expect(
      await screen.findByRole("heading", {
        name: /Update logs for Third party mirror/i,
      }),
    ).toBeInTheDocument();
    expect(
      await within(screen.getByLabelText("Side panel")).findByRole("button", {
        name: /copy/i,
      }),
    ).toBeInTheDocument();
  });
});
