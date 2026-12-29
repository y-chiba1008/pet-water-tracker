import { describe, expect, it } from "vitest";
import {
  calcWaterContentMl,
  getWaterContentInputError,
} from "@/features/individual-record-presets/lib/waterContent";

describe("calcWaterContentMl", () => {
  it.each([
    ["14", "91", 13],
    ["40", "93.5", 37],
    // 12.5 ちょうどは切り上げる
    ["12.5", "100", 13],
    // 浮動小数のまま計算すると 14.499999… になり、14 になってしまう
    ["25", "58", 15],
    ["1000", "100", 1000],
    ["1", "0", 0],
  ])("内容量 %sg、水分 %s%% は %sml", (mass, percent, expected) => {
    expect(calcWaterContentMl(mass, percent)).toBe(expected);
  });

  it.each([
    ["", "91"],
    ["14", ""],
    ["0.9", "91"],
    ["14", "101"],
  ])("内容量 %j、水分 %j では計算しない", (mass, percent) => {
    expect(calcWaterContentMl(mass, percent)).toBeNull();
  });
});

describe("getWaterContentInputError", () => {
  it.each([
    ["", ""],
    ["1", "0"],
    ["1000", "100"],
    ["14.3", "93.5"],
  ])("範囲内の内容量 %j、水分 %j は受け付ける", (mass, percent) => {
    expect(getWaterContentInputError(mass, percent)).toBeNull();
  });

  it.each([
    ["0.9", "", "内容量は1〜1000gで入力してください。"],
    ["1000.1", "", "内容量は1〜1000gで入力してください。"],
    ["", "-0.1", "水分の割合は0〜100%で入力してください。"],
    ["", "100.1", "水分の割合は0〜100%で入力してください。"],
    ["1.25", "", "小数第1位まで入力してください。"],
    ["", "93.55", "小数第1位まで入力してください。"],
  ])("内容量 %j、水分 %j を拒否する", (mass, percent, message) => {
    expect(getWaterContentInputError(mass, percent)).toBe(message);
  });
});
