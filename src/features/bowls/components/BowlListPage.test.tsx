/** @vitest-environment jsdom */
import type { ReactNode } from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BowlListPage } from "@/features/bowls/components/BowlListPage";
import {
  useActiveCycles,
  useLatestCompletedCyclesByBowlIds,
} from "@/features/bowl-records/hooks/useActiveCycle";
import {
  useCreateBowl,
  useDeactivateBowl,
  useUpdateBowlName,
} from "@/features/bowls/hooks/useBowlMutations";
import { useBowls } from "@/features/bowls/hooks/useBowls";
import { asHookResult } from "@/test/asHookResult";

vi.mock("@/shared/components/AppShell", () => ({
  AppShell: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/features/bowls/hooks/useBowls", () => ({
  useBowls: vi.fn<typeof useBowls>(),
}));

vi.mock("@/features/bowl-records/hooks/useActiveCycle", () => ({
  useActiveCycles: vi.fn<typeof useActiveCycles>(),
  useLatestCompletedCyclesByBowlIds: vi.fn<typeof useLatestCompletedCyclesByBowlIds>(),
}));

vi.mock("@/features/bowls/hooks/useBowlMutations", () => ({
  useCreateBowl: vi.fn<typeof useCreateBowl>(),
  useUpdateBowlName: vi.fn<typeof useUpdateBowlName>(),
  useDeactivateBowl: vi.fn<typeof useDeactivateBowl>(),
}));

const mockedUseBowls = vi.mocked(useBowls);
const mockedUseActiveCycles = vi.mocked(useActiveCycles);
const mockedUseLatestCompletedCyclesByBowlIds = vi.mocked(useLatestCompletedCyclesByBowlIds);
const mockedUseCreateBowl = vi.mocked(useCreateBowl);
const mockedUseUpdateBowlName = vi.mocked(useUpdateBowlName);
const mockedUseDeactivateBowl = vi.mocked(useDeactivateBowl);

function idleMutation<T>(): T {
  return asHookResult<T>({
    mutateAsync: vi.fn<() => Promise<void>>(),
    isPending: false,
  });
}

describe("BowlListPage error UI", () => {
  beforeEach(() => {
    mockedUseCreateBowl.mockReturnValue(idleMutation());
    mockedUseUpdateBowlName.mockReturnValue(idleMutation());
    mockedUseDeactivateBowl.mockReturnValue(idleMutation());
    mockedUseActiveCycles.mockReturnValue(
      asHookResult({
        data: [],
        isLoading: false,
        isError: false,
        refetch: vi.fn<() => void>(),
        isFetching: false,
      }),
    );
    mockedUseLatestCompletedCyclesByBowlIds.mockReturnValue(
      asHookResult({
        data: new Map(),
        isLoading: false,
        isError: false,
        refetch: vi.fn<() => void>(),
        isFetching: false,
      }),
    );
  });

  it("shows the fetch failure message and reloads on click", async () => {
    const user = userEvent.setup();
    const refetch = vi.fn<() => void>();
    const refetchCycles = vi.fn<() => void>();
    const refetchLatest = vi.fn<() => void>();

    mockedUseBowls.mockReturnValue(
      asHookResult({
        data: [],
        isLoading: false,
        isError: true,
        refetch,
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
    mockedUseLatestCompletedCyclesByBowlIds.mockReturnValue(
      asHookResult({
        data: new Map(),
        isLoading: false,
        isError: false,
        refetch: refetchLatest,
        isFetching: false,
      }),
    );

    render(<BowlListPage />);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "水皿一覧の取得に失敗しました。もう一度お試しください。",
    );

    await user.click(screen.getByRole("button", { name: "再読み込み" }));
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(refetchCycles).toHaveBeenCalledTimes(1);
    expect(refetchLatest).toHaveBeenCalledTimes(1);
  });

  it("blocks deleting a bowl that has an active cycle and counts only existing bowls", async () => {
    const user = userEvent.setup();
    const mutateAsync = vi.fn<() => Promise<void>>();
    mockedUseDeactivateBowl.mockReturnValue(asHookResult({ mutateAsync, isPending: false }));
    mockedUseBowls.mockReturnValue(
      asHookResult({
        data: [{ id: "b1", name: "リビング", created_at: "", is_active: true }],
        isLoading: false,
        isError: false,
        refetch: vi.fn<() => void>(),
        isFetching: false,
      }),
    );
    mockedUseActiveCycles.mockReturnValue(
      asHookResult({
        data: [
          { id: "r1", bowl_id: "b1", start_time: "2026-12-16T00:00:00Z" },
          { id: "r2", bowl_id: "deleted", start_time: "2026-12-16T00:00:00Z" },
        ],
        isLoading: false,
        isError: false,
        refetch: vi.fn<() => void>(),
        isFetching: false,
      }),
    );

    render(<BowlListPage />);

    expect(screen.getByText("箇所設置中").previousElementSibling).toHaveTextContent("/ 1");
    expect(
      screen.getByText("箇所設置中").previousElementSibling?.previousElementSibling,
    ).toHaveTextContent("1");

    await user.click(screen.getByRole("button", { name: "リビングを削除" }));

    expect(screen.getByText("設置中の水皿は削除できません")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "削除する" })).toBeNull();
    expect(mutateAsync).not.toHaveBeenCalled();
  });
});
