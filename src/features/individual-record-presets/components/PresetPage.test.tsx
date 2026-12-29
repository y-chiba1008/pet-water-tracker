/** @vitest-environment jsdom */
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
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

/** 解決と失敗を、テストの中で後から起こせる Promise */
function deferred() {
  let resolve: () => void = () => {};
  let reject: (error: Error) => void = () => {};
  const promise = new Promise<void>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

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
    // 取得できていない件数を、0件とは表示しない
    expect(screen.getByText("件登録中").parentElement).toHaveTextContent("—/ 20件登録中");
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

describe("PresetPage のヘルプとの往復", () => {
  beforeEach(() => {
    vi.mocked(usePresets).mockReturnValue(
      asHookResult({ data: [preset], isError: false, isFetching: false }),
    );
  });

  const amount = () => screen.getByRole("spinbutton", { name: /水分量/ });

  async function openHelpAndBack(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole("button", { name: "内容量と水分の割合の調べ方" }));
    await user.click(screen.getByRole("button", { name: "入力に戻る" }));
  }

  it("手で消した水分量は、戻っても空のまま", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole("button", { name: "ちゅーるを編集" }));
    await user.clear(amount());
    await openHelpAndBack(user);

    expect(amount()).toHaveValue(null);
    expect(screen.getByRole("button", { name: "保存する" })).toBeDisabled();
  });

  it("計算の欄を消して空になった水分量は、戻っても空のまま", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole("button", { name: "ちゅーるを編集" }));
    const mass = screen.getByRole("spinbutton", { name: "1袋の内容量" });
    await user.type(mass, "14");
    await user.type(screen.getByRole("spinbutton", { name: "水分の割合" }), "91");
    await user.clear(mass);
    await openHelpAndBack(user);

    expect(amount()).toHaveValue(null);
    expect(screen.getByRole("button", { name: "保存する" })).toBeDisabled();
  });
});

describe("PresetPage の保存中の閉じ直し", () => {
  const other = { ...preset, id: "p2", name: "スープ" };

  beforeEach(() => {
    vi.mocked(usePresets).mockReturnValue(
      asHookResult({ data: [preset, other], isError: false, isFetching: false }),
    );
  });

  it.each(["成功", "失敗"])(
    "前の保存が%sで終わっても、開き直したダイアログに影響しない",
    async (result) => {
      const pending = deferred();
      vi.mocked(useUpdatePreset).mockReturnValue(
        asHookResult({
          mutateAsync: vi.fn<() => Promise<void>>().mockReturnValue(pending.promise),
          isPending: false,
        }),
      );
      const user = userEvent.setup();
      renderPage();

      await user.click(screen.getByRole("button", { name: "ちゅーるを編集" }));
      await user.click(screen.getByRole("button", { name: "保存する" }));
      await user.click(screen.getByRole("button", { name: "閉じる" }));
      await user.click(screen.getByRole("button", { name: "スープを編集" }));
      await act(async () => {
        if (result === "成功") {
          pending.resolve();
        } else {
          pending.reject(new Error("network"));
        }
      });

      expect(screen.getByRole("dialog")).toBeInTheDocument();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    },
  );

  it.each(["成功", "失敗"])(
    "前の削除が%sで終わっても、開き直した確認ダイアログに影響しない",
    async (result) => {
      const pending = deferred();
      vi.mocked(useDeletePreset).mockReturnValue(
        asHookResult({
          mutateAsync: vi.fn<() => Promise<void>>().mockReturnValue(pending.promise),
          isPending: false,
        }),
      );
      const user = userEvent.setup();
      renderPage();

      await user.click(screen.getByRole("button", { name: "ちゅーるを削除" }));
      await user.click(screen.getByRole("button", { name: "削除する" }));
      await user.click(screen.getByRole("button", { name: "キャンセル" }));
      await user.click(screen.getByRole("button", { name: "スープを削除" }));
      await act(async () => {
        if (result === "成功") {
          pending.resolve();
        } else {
          pending.reject(new Error("network"));
        }
      });

      expect(screen.getByRole("alertdialog")).toBeInTheDocument();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    },
  );
});
