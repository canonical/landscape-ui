import { DISPLAY_DATE_FORMAT } from "@/constants";
import date from "@/libs/date";
import { setEndpointStatus } from "@/tests/controllers/controller";
import { expectLoadingState } from "@/tests/helpers";
import {
  autoinstallFiles,
  autoinstallFileVersions,
} from "@/tests/mocks/autoinstallFiles";
import { renderWithProviders } from "@/tests/render";
import { ErrorBoundary } from "@sentry/react";
import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import AutoinstallFileVersion from "./AutoinstallFileVersion";

const [file] = autoinstallFiles;
const [versionInfo] = autoinstallFileVersions;
assert(versionInfo, "Mocks must include an autoinstall file version");

const autoinstallMetadataStatus = {
  status: "variant" as const,
  path: "autoinstall",
  response: {
    current_version: 3,
    max_versions: 5,
    versions: autoinstallFileVersions,
  },
};

const renderAtVersion = (version: number) =>
  renderWithProviders(
    <ErrorBoundary fallback={({ error }) => <p>{(error as Error).message}</p>}>
      <AutoinstallFileVersion />
    </ErrorBoundary>,
    undefined,
    `/?sidePath=view,version&name=${file.id}&version=${version}`,
  );

describe("AutoinstallFileVersion", () => {
  beforeEach(() => {
    setEndpointStatus(autoinstallMetadataStatus);
  });

  it("renders the version from the URL name and version", async () => {
    renderAtVersion(versionInfo.version);

    await expectLoadingState();

    expect(
      screen.getByRole("heading", {
        name: new RegExp(`${file.filename}, v${versionInfo.version}`),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        date(versionInfo.created_at).format(DISPLAY_DATE_FORMAT),
      ),
    ).toBeInTheDocument();
    expect(await screen.findByRole("textbox", { name: "Code" })).toHaveValue(
      file.contents,
    );
  });

  it("throws when the version is not in the file history", async () => {
    const missingVersion = autoinstallFileVersions.length + 1;
    renderAtVersion(missingVersion);

    expect(
      await screen.findByText(
        `Autoinstall file version "${missingVersion}" was not found`,
      ),
    ).toBeInTheDocument();
  });

  it("throws when loading the version contents fails", async () => {
    setEndpointStatus([
      autoinstallMetadataStatus,
      { status: "error", path: "autoinstall/version" },
    ]);

    renderAtVersion(versionInfo.version);

    expect(
      await screen.findByText(/status code 500/i, undefined, {
        timeout: 10000,
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("textbox", { name: "Code" }),
    ).not.toBeInTheDocument();
  });
});
