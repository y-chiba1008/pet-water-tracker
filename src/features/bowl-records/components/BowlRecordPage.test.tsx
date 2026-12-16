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
  useInsertStartRecord,
  useUpdateEndRecord,
} from "@/features/bowl-records/hooks/useBowlRecordMutations";
import { BowlRecordConflictError } from "@/features/bowl-records/lib/bowlRecordErrors";
import { useBowls } from "@/features/bowls/hooks/useBowls";
import { useAuth } from "@/features/login/hooks/useAuth";
import { asHookResult } from "@/test/asHookResult";

vi.mock("@/shared/components/AppShell", () => ({
  AppShell: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/features/bowls/hooks/useBowls", () => ({
  useBowls: vi.fn<typeof useBowls>(),
}));

vi.mock("@/features/bowl-records/hooks/useActiveCycle", () => ({
  useActiveCycles: vi.fn<typeof useActiveCycles>(),
  useLatestCompletedCycle: vi.fn<typeof useLatestCompletedCycle>(),
}));

vi.mock("@/features/bowl-records/hooks/useBowlRecordMutations", () => ({
  useInsertStartRecord: vi.fn<typeof useInsertStartRecord>(),
  useUpdateEndRecord: vi.fn<typeof useUpdateEndRecord>(),
  useCompleteCycleAndStartNext: vi.fn<typeof useCompleteCycleAndStartNext>(),
}));

vi.mock("@/features/login/hooks/useAuth", () => ({
  useAuth: vi.fn<typeof useAuth>(),
}));

const mockedUseBowls = vi.mocked(useBowls);
const mockedUseActiveCycles = vi.mocked(useActiveCycles);
const mockedUseLatestCompletedCycle = vi.mocked(useLatestCompletedCycle);
const mockedUseInsertStartRecord = vi.mocked(useInsertStartRecord);
const mockedUseUpdateEndRecord = vi.mocked(useUpdateEndRecord);
const mockedUseCompleteCycleAndStartNext = vi.mocked(useCompleteCycleAndStartNext);
const mockedUseAuth = vi.mocked(useAuth);

function idleMutation<T>(): T {
  return asHookResult<T>({
    mutateAsync: vi.fn<() => Promise<void>>(),
    isPending: false,
  });
}

describe("BowlRecordPage error UI", () => {
  beforeEach(() => {
    mockedUseAuth.mockReturnValue(
      asHookResult({
        user: { id: "user-1" },
      }),
    );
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
