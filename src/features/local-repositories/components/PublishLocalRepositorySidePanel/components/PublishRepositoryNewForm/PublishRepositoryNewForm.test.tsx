import { renderWithProviders } from "@/tests/render";
import { describe, it, expect } from "vitest";
import PublishRepositoryNewForm from "./PublishRepositoryNewForm";
import { repositories } from "@/tests/mocks/localRepositories";
import { publicationTargets } from "@/tests/mocks/publicationTargets";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ENDPOINT_STATUS_API_ERROR_MESSAGE } from "@/tests/server/handlers/_constants";

const mockCreatePublication = vi.fn();
vi.mock("@/features/publications", async () => {
  const actual = await vi.importActual("@/features/publications");
  return {
    ...actual,
    useCreatePublication: () => ({
      createPublication: mockCreatePublication,
      isCreatingPublication: false,
    }),
  };
});

const [repository] = repositories;

const fillFormAndSubmit = async (
  installsAndUpgrades = "Automatic installs and upgrades",
  signingKey?: string,
) => {
  const user = userEvent.setup();

  const nameInput = screen.getByLabelText(/^publication name$/i);
  await user.type(nameInput, "Test Publication");

  if (signingKey) {
    await user.type(screen.getByLabelText(/signing gpg key/i), signingKey);
  }

  await user.click(
    await screen.findByRole("button", { name: /^publication target$/i }),
  );
  await user.click(screen.getByRole("option", { name: "prod-s3-us-east" }));

  await user.click(
    screen.getByRole("button", { name: /installs and upgrades/i }),
  );
  await user.click(
    await screen.findByRole("option", {
      name: new RegExp(installsAndUpgrades, "i"),
    }),
  );

  await user.click(screen.getByRole("button", { name: /publish/i }));
};

describe("PublishRepositoryNewForm", () => {
  beforeEach(() => {
    mockCreatePublication.mockReset();
    mockCreatePublication.mockResolvedValue({
      data: { name: "publications/test-publication" },
    });
  });

  it("renders form with block-scoped fields and form buttons", async () => {
    renderWithProviders(
      <PublishRepositoryNewForm
        repository={repository}
        publicationTargets={publicationTargets}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Details" }),
    ).toBeInTheDocument();

    expect(screen.getByLabelText(/publication name/i)).toHaveValue("");
    expect(
      await screen.findByRole("button", { name: /publication target/i }),
    ).toHaveTextContent("prod-s3-us-east");
    expect(screen.getByLabelText(/signing gpg key/i)).toHaveValue("");

    expect(
      screen.getByRole("heading", { name: "Contents" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(repository.defaultDistribution),
    ).toBeInTheDocument();
    expect(screen.getByText(repository.defaultComponent)).toBeInTheDocument();

    expect(
      screen.getByRole("heading", { name: "Settings" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/installs and upgrades/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/hash based indexing/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/skip bz2/i)).toBeInTheDocument();
    expect(
      screen.getByLabelText(/skip generating content indexes/i),
    ).toBeInTheDocument();

    expect(screen.getByRole("button", { name: /cancel/i })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /publish/i }),
    ).toBeInTheDocument();
  });

  it("filters and selects a publication target by search text", async () => {
    const user = userEvent.setup();
    const [firstTarget, secondTarget] = publicationTargets;
    assert(firstTarget && secondTarget);

    renderWithProviders(
      <PublishRepositoryNewForm
        repository={repository}
        publicationTargets={publicationTargets}
      />,
    );

    const targetSelect = screen.getByRole("button", {
      name: /^publication target$/i,
    });
    await user.click(targetSelect);
    await user.type(
      screen.getByPlaceholderText("Search publication targets"),
      secondTarget.displayName,
    );

    expect(
      screen.queryByRole("option", { name: firstTarget.displayName }),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("option", { name: secondTarget.displayName }),
    );

    expect(targetSelect).toHaveTextContent(secondTarget.displayName);
  });

  it("validates required fields on submit", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <PublishRepositoryNewForm
        repository={repository}
        publicationTargets={publicationTargets}
      />,
    );

    const nameInput = screen.getByLabelText(/^publication name$/i);
    await user.click(nameInput);
    await user.tab();

    expect(
      await screen.findByText(/this field is required/i),
    ).toBeInTheDocument();
  });

  it("submits manual installs and upgrades values", async () => {
    renderWithProviders(
      <PublishRepositoryNewForm
        repository={repository}
        publicationTargets={publicationTargets}
      />,
    );

    await fillFormAndSubmit(
      "Manual installs and upgrades",
      "-----BEGIN PGP PUBLIC KEY BLOCK-----",
    );

    expect(mockCreatePublication).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          notAutomatic: true,
          butAutomaticUpgrades: false,
          gpgKey: expect.objectContaining({
            armor: "-----BEGIN PGP PUBLIC KEY BLOCK-----",
          }),
        }),
      }),
    );

    expect(
      await screen.findByRole("heading", {
        name: `You have marked ${repository.displayName} to be published`,
      }),
    ).toBeInTheDocument();
  });

  it("submits automatic upgrades only values", async () => {
    renderWithProviders(
      <PublishRepositoryNewForm
        repository={repository}
        publicationTargets={publicationTargets}
      />,
    );

    await fillFormAndSubmit("Automatic upgrades only");

    expect(mockCreatePublication).toHaveBeenCalledWith(
      expect.objectContaining({
        body: expect.objectContaining({
          notAutomatic: true,
          butAutomaticUpgrades: true,
        }),
      }),
    );
  });

  it("shows an error notification when publishing fails", async () => {
    mockCreatePublication.mockRejectedValue(
      new Error(ENDPOINT_STATUS_API_ERROR_MESSAGE),
    );

    renderWithProviders(
      <PublishRepositoryNewForm
        repository={repository}
        publicationTargets={publicationTargets}
      />,
    );

    await fillFormAndSubmit();

    expect(
      await screen.findByText(ENDPOINT_STATUS_API_ERROR_MESSAGE),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole("heading", {
        name: `You have marked ${repository.displayName} to be published`,
      }),
    ).not.toBeInTheDocument();
  });
});
