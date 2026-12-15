-- 記録テーブルの整合性を DB 側でも守る。
-- クライアントの検証（Zod スキーマ）と同じ範囲を CHECK 制約で強制し、
-- 更新できる列を終了記録の列に絞る。

-- bowl_records: 容量の範囲（フォームの上限 5000ml に合わせる）
alter table public.bowl_records
  add constraint bowl_records_start_amount_ml_range
    check (start_amount_ml between 0 and 5000);

-- bowl_records: 終了容量は 0 以上かつ開始容量以下（飲水量が負にならない）
alter table public.bowl_records
  add constraint bowl_records_end_amount_ml_range
    check (end_amount_ml between 0 and start_amount_ml);

-- bowl_records: 終了時刻は開始時刻以降
alter table public.bowl_records
  add constraint bowl_records_end_time_after_start
    check (end_time >= start_time);

-- bowl_records: 終了記録の3列は、3つそろって NULL（進行中）か、3つそろって値がある（完了）
alter table public.bowl_records
  add constraint bowl_records_end_columns_consistent
    check (
      (end_time is null and end_amount_ml is null and end_recorded_by is null)
      or (end_time is not null and end_amount_ml is not null and end_recorded_by is not null)
    );

-- individual_records: 量の範囲（フォームの 1〜500ml に合わせる）
alter table public.individual_records
  add constraint individual_records_amount_ml_range
    check (amount_ml between 1 and 500);

-- bowl_records の UPDATE はアプリでは終了記録の追記だけに使う。
-- bowl_id や start_* を書き換えられないよう、更新できる列を end_* に絞る
-- （updated_at はトリガーが設定するため、列の権限は不要）。
revoke update on table public.bowl_records from authenticated;
grant update (end_time, end_amount_ml, end_recorded_by)
  on table public.bowl_records to authenticated;
