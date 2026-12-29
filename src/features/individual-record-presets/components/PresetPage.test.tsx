/** @vitest-environment jsdom */
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { PresetPage } from "@/features/individual-record-presets/components/PresetPage";
import {
  useCreatePreset,
  useDeletePreset,
  useUpdatePreset,
} from "@/features/individual-record-presets/hooks/usePresetMutations";
import { usePresets } from "@/features/individual-record-presets/hooks/usePresets";
import { asHookResult } from "@/test/asHookResult";

vi.mock("@/shared/components/AppShell", () => ({
  AppShell: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/features/individual-record-presets/hooks/usePresets", () => ({
  usePresets: vi.fn<typeof usePresets>(),
}));

vi.mock("@/features/individual-record-presets/hooks/usePresetMutations", () => ({
  useCreatePreset: vi.fn<typeof useCreatePreset>(),
  useUpdatePreset: vi.fn<typeof useUpdatePreset>(),
  useDeletePreset: vi.fn<typeof useDeletePreset>(),
}));

const preset = { id: "p1", name: "ちゅーる", amount_ml: 13, created_at: "2026-01-01T00:00:00Z" };

const failing = (error: unknown) => ({
  mutateAsync: vi.fn<() => Promise<void>>().mockRejectedValue(error),
  isPending: false,
});

function renderPage() {
  render(
    <MemoryRouter initialEntries={["/presets"]}>
      <PresetPage />
    </MemoryRouter>,
  );
}

describe("PresetPage error UI", () => {
  beforeEach(() => {
    vi.mocked(usePresets).mockReturnValue(
      asHookResult({ data: [preset], isError: false, isFetching: false }),
    );
    vi.mocked(useCreatePreset).mockReturnValue(asHookResult(failing(new Error("network"))));
    vi.mocked(useUpdatePreset).mockReturnValue(asHookResult(failing(new Error("network"))));
    vi.mocked(useDeletePreset).mockReturnValue(asHookResult(failing(new Error("network"))));
  });

  it("取得に失敗したら、定型文と再読み込みを出し、追加はできない", () => {
    vi.mocked(usePresets).mockReturnValue(
      asHookResult({ data: undefined, isError: true, isFetching: false }),
    );

    renderPage();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "プリセットの取得に失敗しました。もう一度お試しください。",
    );
    expect(screen.getByRole("button", { name: "再読み込み" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "プリセットを追加" })).toBeDisabled();
  });

  it.each([
    [{ code: "PT409" }, "プリセットは20件まで登録できます。"],
    [new Error("network"), "保存に失敗しました。もう一度お試しください。"],
  ])("追加に失敗したら、原因に応じた文言を出して、ダイアログを閉じない", async (error, message) => {
    vi.mocked(useCreatePreset).mockReturnValue(asHookResult(failing(error)));
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole("button", { name: "プリセットを追加" }));
    await user.type(screen.getByRole("textbox", { name: /名前/ }), "スープ");
    await user.type(screen.getByRole("spinbutton", { name: /水分量/ }), "20");
    await user.click(screen.getByRole("button", { name: "追加する" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("削除に失敗したら、定型文を出す", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole("button", { name: "ちゅーるを削除" }));
    await user.click(screen.getByRole("button", { name: "削除する" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "削除に失敗しました。もう一度お試しください。",
    );
  });
});
