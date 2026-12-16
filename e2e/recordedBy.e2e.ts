/** 記録者（*_recorded_by）が、クライアントの指定にかかわらず DB 側でログイン中のユーザーになること。 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, expect, test } from "vitest";

import { OTHER_USER, TEST_USER, createUserClient, setupApp } from "./harness.ts";

// 各テストの前に記録を全件削除する。画面は使わないが、削除とユーザーの用意は共通の土台に任せる
const context = setupApp();

let me: { client: SupabaseClient; userId: string };
let other: { client: SupabaseClient; userId: string };

beforeAll(async () => {
  me = await createUserClient(TEST_USER);
  other = await createUserClient(OTHER_USER);
  if (me.userId === other.userId) throw new Error("2人のユーザーの id が同じ");
});

async function addBowl(): Promise<string> {
  const { data, error } = await context.admin
    .from("bowls")
    .insert({ name: "リビング" })
    .select("id")
    .single();
  expect(error).toBeNull();
  return data?.id ?? "";
}

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

test("individual record: recorded_by is overwritten on insert and kept on update", async () => {
  const { data: inserted, error } = await me.client
    .from("individual_records")
    .insert({ recorded_at: minutesAgo(5), amount_ml: 30, recorded_by: other.userId })
    .select("id, recorded_by")
    .single();
  expect(error).toBeNull();
  expect(inserted?.recorded_by).toBe(me.userId);

  // 更新で別のユーザーの id を渡しても、書き換わらない
  const { error: updateError } = await me.client
    .from("individual_records")
    .update({ amount_ml: 40, recorded_by: other.userId })
    .eq("id", inserted?.id ?? "");
  expect(updateError).toBeNull();
  const { data: updated } = await context.admin
    .from("individual_records")
    .select("amount_ml, recorded_by")
    .eq("id", inserted?.id ?? "")
    .single();
  expect(updated).toEqual({ amount_ml: 40, recorded_by: me.userId });
});

test("bowl record: start and end recorders are overwritten on insert and update", async () => {
  const bowlId = await addBowl();

  const { data: started, error } = await me.client
    .from("bowl_records")
    .insert({
      bowl_id: bowlId,
      start_time: minutesAgo(60),
      start_amount_ml: 250,
      start_recorded_by: other.userId,
    })
    .select("id, start_recorded_by, end_recorded_by")
    .single();
  expect(error).toBeNull();
  expect(started).toMatchObject({ start_recorded_by: me.userId, end_recorded_by: null });

  // 終了を追記するとき、終了記録者は別のユーザーの id を渡しても、ログイン中のユーザーになる
  const endUpdate = {
    end_time: minutesAgo(30),
    end_amount_ml: 100,
    end_recorded_by: other.userId,
  };
  const { error: endError } = await me.client
    .from("bowl_records")
    .update(endUpdate)
    .eq("id", started?.id ?? "");
  expect(endError).toBeNull();

  // 完了済みの記録は、別のユーザーが終了記録者を書き換えようとしても変わらない
  const { error: rewriteError } = await other.client
    .from("bowl_records")
    .update({ end_amount_ml: 90, end_recorded_by: other.userId })
    .eq("id", started?.id ?? "");
  expect(rewriteError).toBeNull();
  const { data: completed } = await context.admin
    .from("bowl_records")
    .select("start_recorded_by, end_amount_ml, end_recorded_by")
    .eq("id", started?.id ?? "")
    .single();
  expect(completed).toEqual({
    start_recorded_by: me.userId,
    end_amount_ml: 90,
    end_recorded_by: me.userId,
  });

  // 完了済みの記録を直接 INSERT する場合も、両方の記録者が上書きされる
  const { data: direct, error: directError } = await other.client
    .from("bowl_records")
    .insert({
      bowl_id: bowlId,
      start_time: minutesAgo(20),
      start_amount_ml: 200,
      start_recorded_by: me.userId,
      end_time: minutesAgo(10),
      end_amount_ml: 150,
      end_recorded_by: me.userId,
    })
    .select("start_recorded_by, end_recorded_by")
    .single();
  expect(directError).toBeNull();
  expect(direct).toEqual({ start_recorded_by: other.userId, end_recorded_by: other.userId });
});

test("complete_cycle_and_start_next: the caller becomes the end and next start recorder", async () => {
  const bowlId = await addBowl();
  // 別のユーザーが開始した記録を、ログイン中のユーザーが交換する
  const { data: active, error } = await other.client
    .from("bowl_records")
    .insert({ bowl_id: bowlId, start_time: minutesAgo(60), start_amount_ml: 250 })
    .select("id, start_recorded_by")
    .single();
  expect(error).toBeNull();
  expect(active?.start_recorded_by).toBe(other.userId);

  const { data: next, error: rpcError } = await me.client
    .rpc("complete_cycle_and_start_next", {
      p_active_record_id: active?.id ?? "",
      p_end_time: minutesAgo(30),
      p_end_amount_ml: 100,
      p_start_time: minutesAgo(30),
      p_start_amount_ml: 300,
    })
    .single<{ start_recorded_by: string }>();
  expect(rpcError).toBeNull();
  expect(next?.start_recorded_by).toBe(me.userId);

  const { data: previous } = await context.admin
    .from("bowl_records")
    .select("start_recorded_by, end_recorded_by")
    .eq("id", active?.id ?? "")
    .single();
  expect(previous).toEqual({ start_recorded_by: other.userId, end_recorded_by: me.userId });
});
