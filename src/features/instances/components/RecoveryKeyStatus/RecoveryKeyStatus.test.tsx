import { renderWithProviders } from "@/tests/render";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import RecoveryKeyStatus from "./RecoveryKeyStatus";
import { NO_DATA_TEXT } from "@/components/layout/NoData";
import { MASKED_VALUE } from "@/constants";

describe("RecoveryKeyStatus", () => {
  it("renders no data state when no recovery key exists and no activity", () => {
    renderWithProviders(
      <RecoveryKeyStatus
        hasRecoveryKey={false}
        recoveryKeyActivityStatus={null}
      />,
    );

    expect(screen.getByText(NO_DATA_TEXT)).toBeInTheDocument();
  });

  it("renders masked recovery key when key exists and no activity", () => {
    renderWithProviders(
      <RecoveryKeyStatus hasRecoveryKey recoveryKeyActivityStatus={null} />,
    );

    expect(screen.getByText(MASKED_VALUE)).toBeInTheDocument();
  });

  it("renders activity status when recovery key activity exists (no key)", () => {
    renderWithProviders(
      <RecoveryKeyStatus
        hasRecoveryKey={false}
        recoveryKeyActivityStatus="in_progress"
      />,
    );

    expect(screen.getByText(/activity:/i)).toBeInTheDocument();
    expect(screen.getByText(/in progress/i)).toBeInTheDocument();
    expect(screen.queryByText(MASKED_VALUE)).not.toBeInTheDocument();
    expect(screen.queryByText(NO_DATA_TEXT)).not.toBeInTheDocument();
  });

  it("prioritizes activity status over key display when both exist", () => {
    renderWithProviders(
      <RecoveryKeyStatus
        hasRecoveryKey
        recoveryKeyActivityStatus="in_progress"
      />,
    );

    expect(screen.getByText(/activity:/i)).toBeInTheDocument();
    expect(screen.getByText(/in progress/i)).toBeInTheDocument();
    expect(screen.queryByText(MASKED_VALUE)).not.toBeInTheDocument();
  });

  it.each(["failed", "canceled"] as const)(
    "shows warning icon when activity is %s and recovery key still exists",
    (status) => {
      renderWithProviders(
        <RecoveryKeyStatus hasRecoveryKey recoveryKeyActivityStatus={status} />,
      );

      expect(screen.getByText(MASKED_VALUE)).toBeInTheDocument();
      expect(screen.getByLabelText("Recovery key warning")).toBeInTheDocument();
    },
  );

  it("hides the warning icon when showWarningTooltip is false", () => {
    renderWithProviders(
      <RecoveryKeyStatus
        hasRecoveryKey
        recoveryKeyActivityStatus="failed"
        showWarningTooltip={false}
      />,
    );

    expect(screen.getByText(MASKED_VALUE)).toBeInTheDocument();
    expect(
      screen.queryByLabelText("Recovery key warning"),
    ).not.toBeInTheDocument();
  });

  it.each([
    ["failed", /failed/i],
    ["canceled", /canceled/i],
  ] as const)(
    "does not show terminal activity status when key does not exist (%s)",
    (status, activityStatusText) => {
      renderWithProviders(
        <RecoveryKeyStatus
          hasRecoveryKey={false}
          recoveryKeyActivityStatus={status}
        />,
      );

      expect(screen.getByText(NO_DATA_TEXT)).toBeInTheDocument();
      expect(screen.queryByText(/activity:/i)).not.toBeInTheDocument();
      expect(screen.queryByText(activityStatusText)).not.toBeInTheDocument();
    },
  );
});
