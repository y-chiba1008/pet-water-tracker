import { describe, expect, it } from "vitest";
import { bowlFormSchema } from "@/features/bowls/lib/bowlFormSchema";

describe("bowlFormSchema", () => {
  it("accepts a valid bowl name", () => {
    const result = bowlFormSchema.safeParse({ name: "リビング" });
    expect(result.success).toBe(true);
    expect(result.data?.name).toBe("リビング");
  });

  it("trims whitespace", () => {
    const result = bowlFormSchema.safeParse({ name: "  寝室  " });
    expect(result.success).toBe(true);
    expect(result.data?.name).toBe("寝室");
  });

  it("rejects empty names with a message", () => {
    const result = bowlFormSchema.safeParse({ name: "   " });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      "水皿の名前を入力してください。",
    ]);
  });

  it("rejects names longer than 40 characters with a message", () => {
    const result = bowlFormSchema.safeParse({ name: "あ".repeat(41) });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([
      "40文字以内で入力してください。",
    ]);
  });

  it("accepts a name of exactly 40 characters", () => {
    expect(bowlFormSchema.safeParse({ name: "あ".repeat(40) }).success).toBe(true);
  });
});
