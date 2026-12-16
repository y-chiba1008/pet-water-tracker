/** 1回の取得件数。サーバー側の max_rows 以上でも、終了条件は件数に依存しない。 */
export const PAGE_SIZE = 1000;

type PageResult<T> = { data: T[] | null; error: Error | null };

/**
 * id によるキーセット方式で、空のページが返るまで取得して全件を返す。
 * サーバー側の max_rows が PAGE_SIZE より小さくても欠けない。
 * 取得の合間に記録が増減しても、id を境にするため重複や欠落が起きない。
 * fetchPage は、afterId より大きい id を昇順に PAGE_SIZE 件まで返すこと。
 */
export async function fetchAllPages<T extends { id: string }>(
  fetchPage: (afterId: string | null) => PromiseLike<PageResult<T>>,
): Promise<T[]> {
  const all: T[] = [];
  let afterId: string | null = null;
  for (;;) {
    const { data, error } = await fetchPage(afterId);
    if (error) {
      throw error;
    }
    const page = data ?? [];
    const last = page.at(-1);
    if (!last) {
      return all;
    }
    all.push(...page);
    afterId = last.id;
  }
}
