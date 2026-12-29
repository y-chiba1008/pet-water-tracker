/** @vitest-environment jsdom */
import type { ReactNode } from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BowlRecordPage } from "@/features/bowl-records/components/BowlRecordPage";
import {
  useActiveCycles,
  useLatestCompletedCycle,
} from "@/features/bowl-records/hooks/useActiveCycle";
import {
  useCompleteCycleAndStartNext,
  useDeleteBowlRecord,
  useInsertStartRecord,
  useReopenBowlRecord,
  useUndoBowlExchange,
  useUpdateEndRecord,
} from "@/features/bowl-records/hooks/useBowlRecordMutations";
import { BowlRecordConflictError } from "@/features/bowl-records/lib/bowlRecordErrors";
import { useBowls } from "@/features/bowls/hooks/useBowls";
import { asHookResult } from "@/test/asHookResult";

vi.mock("@/shared/components/AppShell", () => ({
  AppShell: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/features/bowls/hooks/useBowls", () => ({
  useBowls: vi.fn<typeof useBowls>(),
}));

// ダイアログの中身は Supabase を読み込むため、差し替える
vi.mock("@/features/bowl-records/components/BowlRecordEditDialog", () => ({
  BowlRecordEditDialog: () => null,
}));

vi.mock("@/features/bowl-records/hooks/useActiveCycle", () => ({
  useActiveCycles: vi.fn<typeof useActiveCycles>(),
  useLatestCompletedCycle: vi.fn<typeof useLatestCompletedCycle>(),
}));

vi.mock("@/features/bowl-records/hooks/useBowlRecordMutations", () => ({
  useInsertStartRecord: vi.fn<typeof useInsertStartRecord>(),
  useUpdateEndRecord: vi.fn<typeof useUpdateEndRecord>(),
  useCompleteCycleAndStartNext: vi.fn<typeof useCompleteCycleAndStartNext>(),
  useDeleteBowlRecord: vi.fn<typeof useDeleteBowlRecord>(),
  useUndoBowlExchange: vi.fn<typeof useUndoBowlExchange>(),
  useReopenBowlRecord: vi.fn<typeof useReopenBowlRecord>(),
}));

const mockedUseBowls = vi.mocked(useBowls);
const mockedUseActiveCycles = vi.mocked(useActiveCycles);
const mockedUseLatestCompletedCycle = vi.mocked(useLatestCompletedCycle);
const mockedUseInsertStartRecord = vi.mocked(useInsertStartRecord);
const mockedUseUpdateEndRecord = vi.mocked(useUpdateEndRecord);
const mockedUseCompleteCycleAndStartNext = vi.mocked(useCompleteCycleAndStartNext);

function idleMutation<T>(): T {
  return asHookResult<T>({
    mutateAsync: vi.fn<() => Promise<void>>(),
    isPending: false,
  });
}

describe("BowlRecordPage error UI", () => {
  beforeEach(() => {
    mockedUseInsertStartRecord.mockReturnValue(idleMutation());
    mockedUseUpdateEndRecord.mockReturnValue(idleMutation());
    mockedUseCompleteCycleAndStartNext.mockReturnValue(idleMutation());
    mockedUseLatestCompletedCycle.mockReturnValue(
      asHookResult({
        data: null,
      }),
    );
  });

  it("shows the fetch failure message and reloads on click", async () => {
    const user = userEvent.setup();
    const refetchBowls = vi.fn<() => void>();
    const refetchCycles = vi.fn<() => void>();

    mockedUseBowls.mockReturnValue(
      asHookResult({
        data: [],
        isLoading: false,
        isError: true,
        refetch: refetchBowls,
        isFetching: false,
      }),
    );
    mockedUseActiveCycles.mockReturnValue(
      asHookResult({
        data: [],
        isLoading: false,
        isError: false,
        refetch: refetchCycles,
        isFetching: false,
      }),
    );

    render(<BowlRecordPage />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "水皿記録データの取得に失敗しました。もう一度お試しください。",
    );

    await user.click(screen.getByRole("button", { name: "再読み込み" }));
    expect(refetchBowls).toHaveBeenCalledTimes(1);
    expect(refetchCycles).toHaveBeenCalledTimes(1);
  });

  describe("latest completed cycle", () => {
    beforeEach(() => {
      mockedUseBowls.mockReturnValue(
        asHookResult({
          data: [{ id: "bowl-1", name: "リビング", is_active: true }],
          isLoading: false,
          isError: false,
          refetch: vi.fn<() => void>(),
          isFetching: false,
        }),
      );
      mockedUseActiveCycles.mockReturnValue(
        asHookResult({
          data: [],
          isLoading: false,
          isError: false,
          refetch: vi.fn<() => void>(),
          isFetching: false,
        }),
      );
    });

    it("shows the loading message instead of the form while loading, keeping the selector", () => {
      mockedUseLatestCompletedCycle.mockReturnValue(
        asHookResult({ data: undefined, isLoading: true, isError: false }),
      );

      render(<BowlRecordPage />);

      expect(screen.getByText("読み込み中…")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /リビング/ })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "記録を保存する" })).toBeNull();
    });

    it("shows the form once the latest cycle is loaded", () => {
      mockedUseLatestCompletedCycle.mockReturnValue(
        asHookResult({ data: null, isLoading: false, isError: false }),
      );

      render(<BowlRecordPage />);

      expect(screen.queryByText("読み込み中…")).toBeNull();
      expect(screen.getByRole("button", { name: "記録を保存する" })).toBeInTheDocument();
    });

    it("hides the form on failure, keeps the selector, and reloads only the latest cycle", async () => {
      const user = userEvent.setup();
      const refetchLatest = vi.fn<() => void>();
      mockedUseLatestCompletedCycle.mockReturnValue(
        asHookResult({
          data: undefined,
          isLoading: false,
          isError: true,
          refetch: refetchLatest,
          isFetching: false,
        }),
      );

      render(<BowlRecordPage />);

      expect(screen.getByRole("alert")).toHaveTextContent("前回の記録の取得に失敗しました。");
      expect(screen.getByRole("button", { name: /リビング/ })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "記録を保存する" })).toBeNull();

      await user.click(screen.getByRole("button", { name: "再読み込み" }));
      expect(refetchLatest).toHaveBeenCalledTimes(1);
    });
  });

  describe("save failure", () => {
    beforeEach(() => {
      mockedUseBowls.mockReturnValue(
        asHookResult({
          data: [{ id: "bowl-1", name: "リビング", is_active: true }],
          isLoading: false,
          isError: false,
          refetch: vi.fn<() => void>(),
          isFetching: false,
        }),
      );
      mockedUseActiveCycles.mockReturnValue(
        asHookResult({
          data: [],
          isLoading: false,
          isError: false,
          refetch: vi.fn<() => void>(),
          isFetching: false,
        }),
      );
    });

    async function submitStartRecord(error: unknown) {
      const user = userEvent.setup();
      mockedUseInsertStartRecord.mockReturnValue(
        asHookResult({
          mutateAsync: vi.fn<() => Promise<void>>().mockRejectedValue(error),
          isPending: false,
        }),
      );

      render(<BowlRecordPage />);

      await user.click(screen.getByRole("button", { name: "150ml" }));
      await user.click(screen.getByRole("button", { name: "記録を保存する" }));
    }

    it("shows the conflict message when someone else recorded first", async () => {
      await submitStartRecord(new BowlRecordConflictError());

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "ほかの人が先に記録しました。最新の状態を確認してから、もう一度記録してください。",
      );
    });

    it("shows the generic message for other failures", async () => {
      await submitStartRecord(new Error("network"));

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "保存に失敗しました。もう一度お試しください。",
      );
    });
  });
});

describe("BowlRecordPage previous record actions", () => {
  beforeEach(() => {
    mockedUseInsertStartRecord.mockReturnValue(idleMutation());
    mockedUseUpdateEndRecord.mockReturnValue(idleMutation());
    mockedUseCompleteCycleAndStartNext.mockReturnValue(idleMutation());
    vi.mocked(useDeleteBowlRecord).mockReturnValue(idleMutation());
    vi.mocked(useUndoBowlExchange).mockReturnValue(idleMutation());
    mockedUseBowls.mockReturnValue(
      asHookResult({
        data: [{ id: "bowl-1", name: "リビング", is_active: true }],
        isLoading: false,
        isError: false,
        isFetching: false,
      }),
    );
    mockedUseActiveCycles.mockReturnValue(
      asHookResult({ data: [], isLoading: false, isError: false, isFetching: false }),
    );
    mockedUseLatestCompletedCycle.mockReturnValue(
      asHookResult({
        data: {
          id: "record-1",
          bowl_id: "bowl-1",
          end_time: "2026-01-05T10:00:00+00:00",
          end_amount_ml: 80,
          updated_at: "2026-01-05T10:00:00+00:00",
        },
        isLoading: false,
        isError: false,
      }),
    );
  });

  it.each([
    [new BowlRecordConflictError(), "ほかの人が先に記録を変更しました。", true],
    [new Error("network"), "保存に失敗しました。もう一度お試しください。", false],
  ])("shows the failure of reopening in the dialog", async (error, message, disabled) => {
    const user = userEvent.setup();
    const mutateAsync = vi.fn<() => Promise<void>>().mockRejectedValue(error);
    vi.mocked(useReopenBowlRecord).mockReturnValue(asHookResult({ mutateAsync, isPending: false }));

    render(<BowlRecordPage />);
    await user.click(screen.getByRole("button", { name: "前回の記録の操作" }));
    await user.click(screen.getByRole("menuitem", { name: "終了を取り消す" }));
    await user.click(screen.getByRole("button", { name: "終了を取り消す" }));

    expect(mutateAsync).toHaveBeenCalledWith({
      id: "record-1",
      expectedUpdatedAt: "2026-01-05T10:00:00+00:00",
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByRole("button", { name: "終了を取り消す" })).toHaveProperty(
      "disabled",
      disabled,
    );
    expect(screen.queryByText("給水の終了を取り消しました。")).toBeNull();
  });
});

describe("BowlRecordPage の設置中の記録のメニュー", () => {
  const active = {
    id: "record-2",
    bowl_id: "bowl-1",
    start_time: "2026-01-05T10:00:00+00:00",
    start_amount_ml: 200,
    end_time: null,
    updated_at: "2026-01-05T10:00:00+00:00",
  };

  beforeEach(() => {
    mockedUseInsertStartRecord.mockReturnValue(idleMutation());
    mockedUseUpdateEndRecord.mockReturnValue(idleMutation());
    mockedUseCompleteCycleAndStartNext.mockReturnValue(idleMutation());
    mockedUseBowls.mockReturnValue(
      asHookResult({
        data: [{ id: "bowl-1", name: "リビング", is_active: true }],
        isLoading: false,
        isError: false,
        isFetching: false,
      }),
    );
    mockedUseActiveCycles.mockReturnValue(
      asHookResult({ data: [active], isLoading: false, isError: false, isFetching: false }),
    );
  });

  it.each([
    ["取り直し中", { isFetching: true, isError: false }],
    ["取り直しに失敗", { isFetching: false, isError: true }],
  ])("前回の記録が%sの場合は、削除を出さない", async (_, state) => {
    const user = userEvent.setup();
    mockedUseLatestCompletedCycle.mockReturnValue(
      // 古いキャッシュは、設置中の開始とつながらない
      asHookResult({
        data: { end_time: "2026-01-05T08:00:00+00:00" },
        isLoading: false,
        ...state,
      }),
    );

    render(<BowlRecordPage />);
    await user.click(screen.getByRole("button", { name: "前回の記録の操作" }));

    expect(screen.getByRole("menuitem", { name: "修正" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "削除" })).toBeNull();
  });
});
