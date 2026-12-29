/** @vitest-environment jsdom */
import type { ReactNode } from "react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HomePage } from "@/features/visualization/components/HomePage";
import { useBowls } from "@/features/bowls/hooks/useBowls";
import {
  useDailySummary,
  useLatestRecordedAt,
} from "@/features/visualization/hooks/useDailySummary";
import { asHookResult } from "@/test/asHookResult";

vi.mock("@/shared/components/AppShell", () => ({
  AppShell: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

// ダイアログは Supabase を読み込むため、この画面のテストでは差し替える
vi.mock("@/features/bowl-records/components/BowlRecordEditDialog", () => ({
  BowlRecordEditDialog: () => null,
}));
vi.mock("@/features/individual-records/components/IndividualRecordEditDialog", () => ({
  IndividualRecordEditDialog: () => null,
}));

vi.mock("@/features/bowls/hooks/useBowls", () => ({
  useBowls: vi.fn<typeof useBowls>(),
}));

vi.mock("@/features/visualization/hooks/useDailySummary", () => ({
  useDailySummary: vi.fn<typeof useDailySummary>(),
  useLatestRecordedAt: vi.fn<typeof useLatestRecordedAt>(),
}));

const mockedUseDailySummary = vi.mocked(useDailySummary);
const mockedUseBowls = vi.mocked(useBowls);
mockedUseBowls.mockReturnValue(
  asHookResult({
    data: [],
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn<() => void>(),
  }),
);
const mockedUseLatestRecordedAt = vi.mocked(useLatestRecordedAt);

describe("HomePage error UI", () => {
  beforeEach(() => {
    mockedUseDailySummary.mockReset();
    mockedUseLatestRecordedAt.mockReset();
    mockedUseLatestRecordedAt.mockReturnValue(asHookResult({ data: undefined }));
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

describe("HomePage 水皿一覧の取得", () => {
  const summary = {
    data: undefined,
    isLoading: false,
    isError: false,
    isFetching: false,
  };

  afterEach(() => {
    mockedUseBowls.mockReturnValue(
      asHookResult({ data: [], isLoading: false, isError: false, isFetching: false }),
    );
  });

  it("shows the fetch failure message and reloads the bowls on click", async () => {
    const user = userEvent.setup();
    const refetchSummary = vi.fn<() => void>();
    const refetchBowls = vi.fn<() => void>();
    mockedUseDailySummary.mockReturnValue(asHookResult({ ...summary, refetch: refetchSummary }));
    mockedUseBowls.mockReturnValue(
      asHookResult({
        data: undefined,
        isLoading: false,
        isError: true,
        isFetching: false,
        refetch: refetchBowls,
      }),
    );

    render(<HomePage />);

    expect(
      screen.getByText("集計データの取得に失敗しました。もう一度お試しください。"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "再読み込み" }));
    expect(refetchBowls).toHaveBeenCalledTimes(1);
    expect(refetchSummary).toHaveBeenCalledTimes(1);
  });

  it("shows a loading message while the bowls are loading", () => {
    mockedUseDailySummary.mockReturnValue(asHookResult(summary));
    mockedUseBowls.mockReturnValue(
      asHookResult({ data: undefined, isLoading: true, isError: false, isFetching: true }),
    );

    render(<HomePage />);

    expect(screen.getByText("読み込み中…")).toBeInTheDocument();
  });
});

describe("HomePage 月切替と前回の記録", () => {
  beforeEach(() => {
    mockedUseDailySummary.mockReset();
    mockedUseLatestRecordedAt.mockReset();
    mockedUseLatestRecordedAt.mockReturnValue(asHookResult({ data: undefined }));
  });

  const data = {
    today: new Date("2026-09-21T18:00:00"),
    dailyAmounts: new Map<string, number>(),
    intakes: new Map(),
    bowlRecords: [],
    individualRecords: [
      {
        id: "i1",
        recorded_at: new Date("2026-09-20T08:30:00").toISOString(),
        amount_ml: 30,
        user_name: "たろう",
      },
    ],
    todayAmountMl: 0,
    monthAverageMl: null,
    monthRecordedDays: 0,
    chartSeries: [],
    chartExtremes: null,
  };

  it("shows the date of the latest record when it is not today", () => {
    mockedUseLatestRecordedAt.mockReturnValue(
      asHookResult({ data: new Date("2026-09-20T23:50:00").toISOString() }),
    );
    mockedUseDailySummary.mockReturnValue(
      asHookResult({ data, isLoading: false, isError: false, isPlaceholderData: false }),
    );

    render(<HomePage />);

    expect(screen.getByText("前回の記録 9/20 23:50")).toBeInTheDocument();
  });

  it("shows a loading message instead of the calendar grid while previous data is a placeholder", () => {
    mockedUseDailySummary.mockReturnValue(
      asHookResult({ data, isLoading: false, isError: false, isPlaceholderData: true }),
    );

    render(<HomePage />);

    expect(screen.getByText("読み込み中…")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "前の月" })).toBeEnabled();
  });
});

describe("HomePage 日の選択と記録一覧", () => {
  const data = {
    today: new Date("2026-09-21T18:00:00"),
    dailyAmounts: new Map([
      ["2026-08-31", 120],
      ["2026-09-20", 30],
    ]),
    intakes: new Map(),
    bowlRecords: [],
    individualRecords: [
      {
        id: "i1",
        recorded_at: new Date("2026-09-20T08:30:00").toISOString(),
        amount_ml: 30,
        user_name: "たろう",
      },
    ],
    todayAmountMl: 0,
    monthAverageMl: null,
    monthRecordedDays: 0,
    chartSeries: [],
    chartExtremes: null,
  };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(data.today);
    mockedUseLatestRecordedAt.mockReturnValue(asHookResult({ data: undefined }));
    mockedUseDailySummary.mockReturnValue(
      asHookResult({ data, isLoading: false, isError: false, isPlaceholderData: false }),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("selects today first and shows the records of the clicked day", async () => {
    const user = userEvent.setup();
    render(<HomePage />);

    expect(screen.getByRole("region", { name: "9月21日（月）の記録" })).toHaveTextContent(
      "記録がありません",
    );
    expect(screen.getByRole("button", { name: "9月22日（火） 記録なし" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "8月31日（月） 120ml" })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: "9月20日（日） 30ml" }));

    const list = screen.getByRole("region", { name: "9月20日（日）の記録" });
    expect(list).toHaveTextContent("合計 30ml");
    expect(list).toHaveTextContent("08:30たろう30ml");
    expect(screen.getByRole("button", { name: "9月20日（日） 30ml" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("selects nothing in another month and today again on returning", async () => {
    const user = userEvent.setup();
    render(<HomePage />);
    await user.click(screen.getByRole("button", { name: "9月20日（日） 30ml" }));

    await user.click(screen.getByRole("button", { name: "前の月" }));
    expect(screen.queryByRole("region")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "今月へ" }));
    expect(screen.getByRole("region", { name: "9月21日（月）の記録" })).toBeInTheDocument();
  });

  it("hides the list in the graph view", async () => {
    const user = userEvent.setup();
    render(<HomePage />);

    await user.click(screen.getByRole("button", { name: "グラフ" }));

    expect(screen.queryByRole("region", { name: /の記録$/ })).not.toBeInTheDocument();
  });
});
