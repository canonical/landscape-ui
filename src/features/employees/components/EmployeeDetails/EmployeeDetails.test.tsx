import { MASKED_VALUE } from "@/constants";
import { setEndpointStatus } from "@/tests/controllers/controller";
import { employees } from "@/tests/mocks/employees";
import { renderWithProviders } from "@/tests/render";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useGetEmployees } from "../../api";
import EmployeeDetails from "./EmployeeDetails";

const employeeWithInstances = employees.find(
  (employee) => employee.computers && employee.computers.length > 0,
);

const employeeWithoutInstances = employees.find(
  (employee) => !employee.computers,
);

describe("EmployeeDetails", () => {
  assert(employeeWithInstances);
  assert(employeeWithoutInstances);

  it("renders header, info items and instances table correctly", async () => {
    const { container } = renderWithProviders(
      <EmployeeDetails employee={employeeWithoutInstances} />,
    );

    expect(
      screen.getByRole("button", {
        name: employeeWithoutInstances.is_active ? "Deactivate" : "Activate",
      }),
    ).toBeVisible();

    const fieldsToCheck = [
      { label: "Name", value: employeeWithoutInstances.name },
      { label: "Email", value: employeeWithoutInstances.email },
      {
        label: "Status",
        value: employeeWithoutInstances.is_active ? "Active" : "Inactive",
      },
    ];

    fieldsToCheck.forEach((field) => {
      expect(container).toHaveInfoItem(field.label, field.value);
    });
  });

  it("renders computer instances as links", () => {
    assert(employeeWithInstances.computers);

    renderWithProviders(<EmployeeDetails employee={employeeWithInstances} />);

    employeeWithInstances.computers.forEach((computer) => {
      const computerLink = screen.getByRole("link", { name: computer.title });
      expect(computerLink).toBeInTheDocument();
    });
  });

  it("reflects the latest employee data from the list query cache", async () => {
    assert(employeeWithInstances.computers);

    const staleEmployee = {
      ...employeeWithInstances,
      computers: employeeWithInstances.computers.map((computer) => ({
        ...computer,
        has_recovery_key: false,
        recovery_key_activity_status: null,
      })),
    };

    setEndpointStatus({
      status: "variant",
      path: "employees",
      response: {
        results: [
          {
            ...staleEmployee,
            computers: staleEmployee.computers.map((computer) => ({
              ...computer,
              has_recovery_key: true,
            })),
          },
        ],
        count: 1,
        next: null,
        previous: null,
      },
    });

    // Mirrors EmployeesPanel, which owns the list query behind the side panel.
    const EmployeesListWithDetails = () => {
      useGetEmployees();
      return <EmployeeDetails employee={staleEmployee} />;
    };

    renderWithProviders(<EmployeesListWithDetails />);

    expect(screen.queryByText(MASKED_VALUE)).not.toBeInTheDocument();
    expect(await screen.findAllByText(MASKED_VALUE)).toHaveLength(
      staleEmployee.computers.length,
    );
  });
});
