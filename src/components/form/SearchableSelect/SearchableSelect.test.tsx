import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/tests/render";
import { useFormik } from "formik";
import type { FC } from "react";
import SearchableSelect from "./SearchableSelect";

const options = [
  { label: "Alpha target", value: "targets/alpha" },
  { label: "Beta target", value: "targets/beta" },
  { label: "Gamma target", value: "targets/gamma", disabled: true },
  { label: "Delta target", value: "targets/delta" },
  { label: "Epsilon target", value: "targets/epsilon" },
];

interface SearchableSelectHarnessProps {
  readonly initialValue?: string;
  readonly options?: typeof options;
  readonly defaultToggleLabel?: string;
  readonly error?: string;
  readonly formikError?: string;
  readonly onValueChange?: (value: string) => void;
}

const SearchableSelectHarness: FC<SearchableSelectHarnessProps> = ({
  initialValue = "",
  options: availableOptions = options,
  defaultToggleLabel,
  error,
  formikError,
  onValueChange,
}) => {
  const formik = useFormik({
    initialValues: { publicationTarget: initialValue },
    initialErrors: formikError ? { publicationTarget: formikError } : undefined,
    validate: () => (formikError ? { publicationTarget: formikError } : {}),
    validateOnMount: Boolean(formikError),
    onSubmit: vi.fn(),
  });

  return (
    <SearchableSelect
      label="Publication target"
      formik={formik}
      name="publicationTarget"
      options={availableOptions}
      defaultToggleLabel={defaultToggleLabel}
      error={error}
      onValueChange={onValueChange}
      searchPlaceholder="Search targets"
    />
  );
};

describe("SearchableSelect", () => {
  it("shows the label of the selected option", () => {
    renderWithProviders(
      <SearchableSelectHarness initialValue="targets/beta" />,
    );

    expect(
      screen.getByRole("button", { name: "Publication target" }),
    ).toHaveTextContent("Beta target");
  });

  it("shows the default toggle label when nothing is selected", () => {
    renderWithProviders(
      <SearchableSelectHarness defaultToggleLabel="Select target" />,
    );

    expect(
      screen.getByRole("button", { name: "Publication target" }),
    ).toHaveTextContent("Select target");
  });

  it("does not show search with fewer than five options", async () => {
    const user = userEvent.setup();

    renderWithProviders(
      <SearchableSelectHarness options={options.slice(0, 4)} />,
    );

    await user.click(
      screen.getByRole("button", { name: "Publication target" }),
    );

    expect(
      screen.queryByPlaceholderText("Search targets"),
    ).not.toBeInTheDocument();
  });

  it("filters options by search text regardless of case", async () => {
    const user = userEvent.setup();

    renderWithProviders(<SearchableSelectHarness />);

    await user.click(
      screen.getByRole("button", { name: "Publication target" }),
    );
    await user.type(screen.getByPlaceholderText("Search targets"), "ALPHA");

    expect(
      screen.getByRole("option", { name: "Alpha target" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: "Beta target" }),
    ).not.toBeInTheDocument();
  });

  it("calls onValueChange with the value of the clicked option", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    renderWithProviders(
      <SearchableSelectHarness onValueChange={onValueChange} />,
    );

    await user.click(
      screen.getByRole("button", { name: "Publication target" }),
    );
    await user.click(screen.getByRole("option", { name: "Beta target" }));

    expect(onValueChange).toHaveBeenCalledWith("targets/beta");
    expect(
      screen.getByRole("button", { name: "Publication target" }),
    ).toHaveTextContent("Beta target");
  });

  it("renders a custom error message", () => {
    renderWithProviders(
      <SearchableSelectHarness error="This field is required" />,
    );

    expect(screen.getByText("This field is required")).toBeInTheDocument();
  });

  it("shows a Formik error after selection marks the field touched", async () => {
    const user = userEvent.setup();

    renderWithProviders(
      <SearchableSelectHarness formikError="This field is required" />,
    );

    expect(
      screen.queryByText("This field is required"),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Publication target" }),
    );
    await user.click(screen.getByRole("option", { name: "Beta target" }));

    expect(
      await screen.findByText("This field is required"),
    ).toBeInTheDocument();
  });
});
