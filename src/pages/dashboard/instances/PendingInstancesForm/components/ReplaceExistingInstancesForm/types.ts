import type { Instance, PendingInstance } from "@/types/Instance";

export interface Replacement {
  pending: PendingInstance;
  existing: Instance;
}

export interface ReplacementRow extends Record<string, unknown> {
  title: string;
  pending: PendingInstance;
  existing: Instance | null;
  accessGroupLabel: string | null;
  /** Existing instances chosen for other rows or already replaced. */
  excludedIds: number[];
  disabled: boolean;
  onChange: (existing: Instance) => void;
}
