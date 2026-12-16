-- 完了サイクルの最新1件の取得（bowl_id で絞り end_time の降順）と、期間・最新日時の検索を速くする
create index bowl_records_bowl_id_end_time_idx
  on public.bowl_records (bowl_id, end_time desc)
  where end_time is not null;

create index bowl_records_end_time_idx
  on public.bowl_records (end_time)
  where end_time is not null;

create index individual_records_recorded_at_idx
  on public.individual_records (recorded_at);

-- 外部キーの列（splinter の unindexed_foreign_keys）
create index bowl_records_start_recorded_by_idx
  on public.bowl_records (start_recorded_by);

create index bowl_records_end_recorded_by_idx
  on public.bowl_records (end_recorded_by);

create index individual_records_recorded_by_idx
  on public.individual_records (recorded_by);
