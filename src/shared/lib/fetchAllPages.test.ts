import { describe, expect, it, vi } from "vitest";
import { fetchAllPages } from "@/shared/lib/fetchAllPages";

type Row = { id: string };
type Page = { data: Row[] | null; error: Error | null };

function pages(...results: Page[]) {
  const fn = vi.fn<(afterId: string | null) => Promise<Page>>();
  for (const result of results) {
    fn.mockResolvedValueOnce(result);
  }
  return fn;
}

describe("fetchAllPages", () => {
  it("空のページが返るまで取得して結合し、直前の最後の id を次の取得に渡す", async () => {
    const fetchPage = pages(
      { data: [{ id: "a" }, { id: "b" }], error: null },
      { data: [{ id: "c" }], error: null },
      { data: [], error: null },
    );

    await expect(fetchAllPages(fetchPage)).resolves.toEqual([
      { id: "a" },
      { id: "b" },
      { id: "c" },
    ]);
    expect(fetchPage.mock.calls).toEqual([[null], ["b"], ["c"]]);
  });

  it("サーバーの上限で1ページの件数が少なくても、空のページまで続ける", async () => {
    const fetchPage = pages(
      { data: [{ id: "a" }], error: null },
      { data: [{ id: "b" }], error: null },
      { data: [], error: null },
    );

    await expect(fetchAllPages(fetchPage)).resolves.toHaveLength(2);
  });

  it("最初のページが空なら空配列を返す", async () => {
    await expect(fetchAllPages(pages({ data: [], error: null }))).resolves.toEqual([]);
  });

  it("data が null のページは空として扱う", async () => {
    await expect(fetchAllPages(pages({ data: null, error: null }))).resolves.toEqual([]);
  });

  it("2ページ目以降のエラーを投げる", async () => {
    const error = new Error("failed");
    const fetchPage = pages({ data: [{ id: "a" }], error: null }, { data: null, error });

    await expect(fetchAllPages(fetchPage)).rejects.toBe(error);
  });
});
