import type { Activity } from "@/features/activities";

export interface RecoveryKey {
  activity: Activity | null;
  fde_recovery_key: string | null;
}

/**
 * Status of a computer's latest recovery key generation activity, as returned
 * by `GET /computers` with `with_recovery_key` and `GET /employees` with
 * `with_computers`. Every pending activity status collapses to `in_progress`;
 */
export type RecoveryKeyActivityStatus = "in_progress" | "failed" | "canceled";
