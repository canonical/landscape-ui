import type { TaskMetadata, TaskError } from "@canonical/landscape-openapi";

export interface PackagesValidationState {
  done: boolean;
  status: TaskMetadata["status"];
  response: string[];
  count: number;
  error?: Omit<TaskError, "details">;
}
