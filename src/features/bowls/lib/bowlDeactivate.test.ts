import { describe, expect, it } from "vitest";
import { countInstalledBowls, isDeactivateRejectedByActiveCycle } from "./bowlDeactivate";

describe("isDeactivateRejectedByActiveCycle", () => {
  it("PT409 のエラーを拒否として判定する", () => {
    expect(isDeactivateRejectedByActiveCycle({ code: "PT409" })).toBe(true);
  });

  it("ほかのエラーや非オブジェクトは拒否として判定しない", () => {
    expect(isDeactivateRejectedByActiveCycle({ code: "23505" })).toBe(false);
    expect(isDeactivateRejectedByActiveCycle(new Error("x"))).toBe(false);
    expect(isDeactivateRejectedByActiveCycle(null)).toBe(false);
    expect(isDeactivateRejectedByActiveCycle("PT409")).toBe(false);
  });
});

describe("countInstalledBowls", () => {
  it("有効な水皿に紐づくサイクルだけを数える", () => {
    const bowls = [{ id: "b1" }, { id: "b2" }];
    const cycles = [{ bowl_id: "b1" }, { bowl_id: "deleted" }];
    expect(countInstalledBowls(bowls, cycles)).toBe(1);
  });

  it("サイクルが無ければ 0 を返す", () => {
    expect(countInstalledBowls([{ id: "b1" }], [])).toBe(0);
  });
});
