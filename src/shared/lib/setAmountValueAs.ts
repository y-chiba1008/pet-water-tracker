/** number input の空欄 / NaN を undefined に揃える */
export function setAmountValueAs(value: unknown): number | undefined {
  // Stryker disable next-line all: 空文字・null・undefined は、この早期 return がなくても後続の分岐か末尾で undefined になるため結果が同じ（空欄を明示するために残している）
  if (value === "" || value === null || value === undefined) {
    return undefined;
  }

  if (typeof value === "number") {
    return Number.isNaN(value) ? undefined : value;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed === "") {
      return undefined;
    }
    const parsed = Number(trimmed);
    return Number.isNaN(parsed) ? undefined : parsed;
  }

  return undefined;
}
