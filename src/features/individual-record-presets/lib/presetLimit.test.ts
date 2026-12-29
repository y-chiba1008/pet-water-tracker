import { describe, expect, it } from "vitest";
import { isPresetLimitError } from "@/features/individual-record-presets/lib/presetLimit";

describe("isPresetLimitError", () => {
  it("PT409 のエラーを上限による拒否と判定する", () => {
    expect(isPresetLimitError({ code: "PT409" })).toBe(true);
  });

  it("ほかのエラーやオブジェクトでない値は判定しない", () => {
    expect(isPresetLimitError({ code: "23514" })).toBe(false);
    expect(isPresetLimitError(new Error("x"))).toBe(false);
    expect(isPresetLimitError(null)).toBe(false);
    expect(isPresetLimitError("PT409")).toBe(false);
  });
});
