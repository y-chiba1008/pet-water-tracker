/** @vitest-environment jsdom */
import type { ReactNode } from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HomePage } from "@/features/visualization/components/HomePage";
import { useDailySummary } from "@/features/visualization/hooks/useDailySummary";
import { asHookResult } from "@/test/asHookResult";

vi.mock("@/shared/components/AppShell", () => ({
  AppShell: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/features/visualization/hooks/useDailySummary", () => ({
  useDailySummary: vi.fn<typeof useDailySummary>(),
}));

const mockedUseDailySummary = vi.mocked(useDailySummary);

describe("HomePage error UI", () => {
  beforeEach(() => {
    mockedUseDailySummary.mockReset();
  });

  it("shows the fetch failure message and reloads on click", async () => {
    const user = userEvent.setup();
    const refetch = vi.fn<() => void>();
    mockedUseDailySummary.mockReturnValue(
      asHookResult({
        data: undefined,
        isLoading: false,
        isError: true,
        refetch,
        isFetching: false,
      }),
    );

    render(<HomePage />);

    expect(
      screen.getByText("集計データの取得に失敗しました。もう一度お試しください。"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "再読み込み" }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});

describe("HomePage 月切替と前回の記録", () => {
  beforeEach(() => {
    mockedUseDailySummary.mockReset();
  });

  const data = {
    today: new Date("2026-09-21T18:00:00"),
    dailyAmounts: new Map<string, number>(),
    todayAmountMl: 0,
    latestRecordedAt: new Date("2026-09-20T23:50:00").toISOString(),
    monthAverageMl: null,
    monthRecordedDays: 0,
    chartSeries: [],
    chartExtremes: null,
  };

  it("shows the date of the latest record when it is not today", () => {
    mockedUseDailySummary.mockReturnValue(
      asHookResult({ data, isLoading: false, isError: false, isPlaceholderData: false }),
    );

    render(<HomePage />);

    expect(screen.getByText("前回の記録 9/20 23:50")).toBeInTheDocument();
  });

  it("shows a loading message instead of the calendar while previous data is a placeholder", () => {
    mockedUseDailySummary.mockReturnValue(
      asHookResult({ data, isLoading: false, isError: false, isPlaceholderData: true }),
    );

    render(<HomePage />);

    expect(screen.getByText("読み込み中…")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "前の月" })).not.toBeInTheDocument();
  });
});
