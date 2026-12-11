import InfoGrid from "@/components/layout/InfoGrid";
import type { FC } from "react";
import { getStatusText } from "../../helpers";
import { useGetEmployees } from "../../api";
import type { Employee } from "../../types";
import EmployeeDetailsHeader from "../EmployeeDetailsHeader";
import EmployeeInstancesTable from "../EmployeeInstancesTable";

interface EmployeeDetailsProps {
  readonly employee: Employee;
}

const EmployeeDetails: FC<EmployeeDetailsProps> = ({ employee }) => {
  // The side panel receives a snapshot, so read the employee from the list
  // query's cache (without fetching) to pick up changes made from the panel.
  const { employees } = useGetEmployees({ enabled: false });
  const freshEmployee =
    employees.find(({ id }) => id === employee.id) ?? employee;

  return (
    <>
      <EmployeeDetailsHeader employee={freshEmployee} />

      <InfoGrid spaced>
        <InfoGrid.Item label="Name" value={freshEmployee.name} />

        <InfoGrid.Item label="Email" value={freshEmployee.email} />

        <InfoGrid.Item label="Status" value={getStatusText(freshEmployee)} />
      </InfoGrid>

      <EmployeeInstancesTable instances={freshEmployee.computers} />
    </>
  );
};

export default EmployeeDetails;
