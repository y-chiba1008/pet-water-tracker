/** 記録者（*_recorded_by）が、クライアントの指定にかかわらず DB 側でログイン中のユーザーになること。 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, expect, test } from "vitest";

import { OTHER_USER, TEST_USER, createUserClient, setupDatabase } from "./harness.ts";

// 画面は使わない。各テストの前に記録とプリセットを全件削除する
const context = setupDatabase();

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
  if (error || !data) throw new Error(`水皿の作成に失敗した: ${error?.message}`);
  return data.id;
}

const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

test("individual record: recorded_by is overwritten on insert and kept on update", async () => {
  const { data: inserted, error } = await me.client
    .from("individual_records")
    .insert({ recorded_at: minutesAgo(5), amount_ml: 30, recorded_by: other.userId })
    .select("id, recorded_by")
    .single();
  expect(error).toBeNull();
  if (!inserted) throw new Error("個別記録を取得できない");
  expect(inserted.recorded_by).toBe(me.userId);

  // 更新で別のユーザーの id を渡しても、書き換わらない
  const { error: updateError } = await me.client
    .from("individual_records")
    .update({ amount_ml: 40, recorded_by: other.userId })
    .eq("id", inserted.id);
  expect(updateError).toBeNull();
  const { data: updated } = await context.admin
    .from("individual_records")
    .select("amount_ml, recorded_by")
    .eq("id", inserted.id)
    .single();
  expect(updated).toEqual({ amount_ml: 40, recorded_by: me.userId });
});

/** 別のユーザーの id を指定して、進行中の記録を `client` のユーザーで INSERT する。 */
async function startCycle(
  client: SupabaseClient,
  bowlId: string,
  recordedBy?: string,
): Promise<{ id: string; start_recorded_by: string; end_recorded_by: string | null }> {
  const { data, error } = await client
    .from("bowl_records")
    .insert({
      bowl_id: bowlId,
      start_time: minutesAgo(60),
      start_amount_ml: 250,
      start_recorded_by: recordedBy,
    })
    .select("id, start_recorded_by, end_recorded_by")
    .single();
  if (error || !data) throw new Error(`記録の開始に失敗した: ${error?.message}`);
  return data;
}

async function readRecord(id: string) {
  const { data, error } = await context.admin
    .from("bowl_records")
    .select("start_recorded_by, end_amount_ml, end_recorded_by")
    .eq("id", id)
    .single();
  if (error || !data) throw new Error(`記録の取得に失敗した: ${error?.message}`);
  return data;
}

test("bowl record: start recorder is overwritten on insert", async () => {
  const started = await startCycle(me.client, await addBowl(), other.userId);
  expect(started).toMatchObject({ start_recorded_by: me.userId, end_recorded_by: null });
});

test("bowl record: end recorder is overwritten when the end is appended", async () => {
  const started = await startCycle(me.client, await addBowl());
  const { error } = await me.client
    .from("bowl_records")
    .update({ end_time: minutesAgo(30), end_amount_ml: 100, end_recorded_by: other.userId })
    .eq("id", started.id);
  expect(error).toBeNull();
  expect(await readRecord(started.id)).toMatchObject({ end_recorded_by: me.userId });
});

test("bowl record: end recorder of a completed record is kept on update", async () => {
  const started = await startCycle(me.client, await addBowl());
  const { error: endError } = await me.client
    .from("bowl_records")
    .update({ end_time: minutesAgo(30), end_amount_ml: 100 })
    .eq("id", started.id);
  expect(endError).toBeNull();

  // 別のユーザーが終了記録者を書き換えようとしても変わらない
  const { error } = await other.client
    .from("bowl_records")
    .update({ end_amount_ml: 90, end_recorded_by: other.userId })
    .eq("id", started.id);
  expect(error).toBeNull();
  expect(await readRecord(started.id)).toEqual({
    start_recorded_by: me.userId,
    end_amount_ml: 90,
    end_recorded_by: me.userId,
  });
});

test("bowl record: both recorders are overwritten when a completed record is inserted", async () => {
  const { data, error } = await other.client
    .from("bowl_records")
    .insert({
      bowl_id: await addBowl(),
      start_time: minutesAgo(20),
      start_amount_ml: 200,
      start_recorded_by: me.userId,
      end_time: minutesAgo(10),
      end_amount_ml: 150,
      end_recorded_by: me.userId,
    })
    .select("start_recorded_by, end_recorded_by")
    .single();
  expect(error).toBeNull();
  expect(data).toEqual({ start_recorded_by: other.userId, end_recorded_by: other.userId });
});

test("complete_cycle_and_start_next: the caller becomes the end and next start recorder", async () => {
  const bowlId = await addBowl();
  // 別のユーザーが開始した記録を、ログイン中のユーザーが交換する
  const active = await startCycle(other.client, bowlId);
  expect(active.start_recorded_by).toBe(other.userId);

  const { data: next, error: rpcError } = await me.client
    .rpc("complete_cycle_and_start_next", {
      p_active_record_id: active.id,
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
    .eq("id", active.id)
    .single();
  expect(previous).toEqual({ start_recorded_by: other.userId, end_recorded_by: me.userId });
});
