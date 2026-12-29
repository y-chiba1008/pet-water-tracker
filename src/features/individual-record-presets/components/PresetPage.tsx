import { useState, type Dispatch, type SetStateAction } from "react";
import { ChevronLeft, Info, Pencil, Plus, Trash2 } from "lucide-react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { Button } from "@/components/ui/button";
import { DeletePresetDialog } from "@/features/individual-record-presets/components/DeletePresetDialog";
import { PresetFormDialog } from "@/features/individual-record-presets/components/PresetFormDialog";
import { PresetHelp } from "@/features/individual-record-presets/components/PresetHelp";
import {
  useCreatePreset,
  useDeletePreset,
  useUpdatePreset,
} from "@/features/individual-record-presets/hooks/usePresetMutations";
import { usePresets } from "@/features/individual-record-presets/hooks/usePresets";
import type { PresetFormValues } from "@/features/individual-record-presets/lib/presetFormSchema";
import {
  isPresetLimitError,
  PRESET_LIMIT,
  PRESET_LIMIT_MESSAGE,
} from "@/features/individual-record-presets/lib/presetLimit";
import type { IndividualRecordPreset } from "@/features/individual-record-presets/types";
import { AppShell } from "@/shared/components/AppShell";
import { FetchErrorMessage, LoadingMessage } from "@/shared/components/QueryStatusMessage";

// 閉じるアニメーション中も内容を保つため、対象は open と別に保持する。
// session は開くたびに増やす。フォームを作り直し、前に開いたときの保存や削除の結果を反映しないために使う
type DialogState = {
  open: boolean;
  session: number;
  preset: IndividualRecordPreset | null;
  error: string | null;
};

const CLOSED_DIALOG: DialogState = { open: false, session: 0, preset: null, error: null };

/** 個別給水のリンクから開いた履歴エントリか */
function readFromRecord(state: unknown): boolean {
  return typeof state === "object" && state !== null && Reflect.get(state, "fromRecord") === true;
}

export function PresetPage() {
  const { data: presets, isError, isFetching, refetch } = usePresets();
  const createPreset = useCreatePreset();
  const updatePreset = useUpdatePreset();
  const deletePreset = useDeletePreset();

  const [formDialog, setFormDialog] = useState(CLOSED_DIALOG);
  const [deleteDialog, setDeleteDialog] = useState(CLOSED_DIALOG);

  // ヘルプはパスを変えずにクエリで切り替える。ページが残るため、入力中の値が保たれる
  const [searchParams] = useSearchParams();
  const isHelp = searchParams.has("help");
  const location = useLocation();
  const navigate = useNavigate();

  const isFull = (presets?.length ?? 0) >= PRESET_LIMIT;

  function openDialog(
    setDialog: Dispatch<SetStateAction<DialogState>>,
    preset: IndividualRecordPreset | null,
  ) {
    setDialog((prev) => ({ open: true, session: prev.session + 1, preset, error: null }));
  }

  // 保存や削除の間に開き直されていたら、何もしない
  function updateDialog(
    setDialog: Dispatch<SetStateAction<DialogState>>,
    session: number,
    patch: Partial<DialogState>,
  ) {
    setDialog((prev) => (prev.session === session ? { ...prev, ...patch } : prev));
  }

  function closeHelp() {
    // この画面から開いたヘルプは履歴を戻る。URL を直接開いた場合は、一覧に置き換える
    if (location.state) {
      void navigate(-1);
    } else {
      void navigate("/presets", { replace: true });
    }
  }

  async function handleSubmit(values: PresetFormValues) {
    const { session, preset } = formDialog;
    updateDialog(setFormDialog, session, { error: null });

    try {
      if (preset) {
        await updatePreset.mutateAsync({ id: preset.id, ...values });
      } else {
        await createPreset.mutateAsync(values);
      }
      updateDialog(setFormDialog, session, { open: false });
    } catch (error) {
      updateDialog(setFormDialog, session, {
        error: isPresetLimitError(error)
          ? PRESET_LIMIT_MESSAGE
          : "保存に失敗しました。もう一度お試しください。",
      });
    }
  }

  async function handleDelete(id: string) {
    const { session } = deleteDialog;
    updateDialog(setDeleteDialog, session, { error: null });

    try {
      await deletePreset.mutateAsync(id);
      updateDialog(setDeleteDialog, session, { open: false });
    } catch {
      updateDialog(setDeleteDialog, session, {
        error: "削除に失敗しました。もう一度お試しください。",
      });
    }
  }

  return (
    <AppShell title={isHelp ? "水分量の計算" : "プリセット管理"}>
      {isHelp ? (
        <PresetHelp onBack={closeHelp} />
      ) : (
        <div className="flex flex-col gap-4 pt-4">
          <Link
            to="/individual-records"
            onClick={(event) => {
              // 個別給水から開いた場合は履歴を戻り、移動する前の入力を復元する
              if (readFromRecord(location.state)) {
                event.preventDefault();
                void navigate(-1);
              }
            }}
            className="flex items-center gap-1 self-start text-sm font-semibold text-[#0284C7] hover:underline"
          >
            <ChevronLeft className="size-4" aria-hidden />
            個別給水に戻る
          </Link>

          <div className="flex items-center justify-between gap-2 rounded-xl bg-white p-4 shadow-[0_2px_8px_-2px_rgba(120,113,108,0.06)]">
            <p className="flex min-w-0 items-baseline gap-1">
              <span className="font-heading text-xl font-semibold tabular-nums">
                {presets ? presets.length : "—"}
              </span>
              <span className="font-heading text-base font-semibold text-[#78716C]">
                / {PRESET_LIMIT}
              </span>
              <span className="truncate text-xs text-[#78716C]">件登録中</span>
            </p>
            <Button
              type="button"
              disabled={!presets || isFull}
              className="h-10 shrink-0 gap-1 rounded-full bg-[#0EA5E9] px-4 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(14,165,233,0.25)] hover:bg-[#0284C7]"
              onClick={() => openDialog(setFormDialog, null)}
            >
              <Plus className="size-4" />
              プリセットを追加
            </Button>
          </div>

          {isFull ? (
            <p className="flex items-start gap-1.5 rounded-lg bg-[#E0F2FE] px-3 py-2 text-xs text-[#006591]">
              <Info className="size-4 shrink-0" aria-hidden />
              {PRESET_LIMIT_MESSAGE}
            </p>
          ) : null}

          {!presets && !isError ? <LoadingMessage /> : null}

          {isError ? (
            <FetchErrorMessage
              message="プリセットの取得に失敗しました。もう一度お試しください。"
              isRetrying={isFetching}
              onRetry={() => void refetch()}
            />
          ) : null}

          {presets && presets.length === 0 ? (
            <div className="rounded-xl bg-white p-6 text-center shadow-[0_2px_8px_-2px_rgba(120,113,108,0.06)]">
              <p className="font-heading text-base font-semibold">プリセットがまだありません</p>
              <p className="mt-1 text-sm text-[#78716C]">
                「プリセットを追加」から、よくあげるものを登録してください。
              </p>
            </div>
          ) : null}

          {presets && presets.length > 0 ? (
            <ul className="divide-y divide-[#F5EFEB] overflow-hidden rounded-xl bg-white shadow-[0_2px_8px_-2px_rgba(120,113,108,0.06)]">
              {presets.map((preset) => (
                <li key={preset.id} className="flex min-h-14 items-center gap-3 px-4 py-2">
                  <span className="min-w-0 flex-1 text-sm font-semibold break-all">
                    {preset.name}
                  </span>
                  <span className="text-base font-bold tabular-nums">{preset.amount_ml}ml</span>
                  <span className="flex">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="rounded-full text-[#78716C] hover:bg-[#F5EFEB]"
                      aria-label={`${preset.name}を編集`}
                      onClick={() => openDialog(setFormDialog, preset)}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="rounded-full text-[#78716C] hover:bg-[#ffdad6]/40 hover:text-[#ba1a1a]"
                      aria-label={`${preset.name}を削除`}
                      onClick={() => openDialog(setDeleteDialog, preset)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )}

      <PresetFormDialog
        key={formDialog.session}
        open={formDialog.open && !isHelp}
        mode={formDialog.preset ? "edit" : "create"}
        initialValues={
          formDialog.preset
            ? { name: formDialog.preset.name, amountMl: formDialog.preset.amount_ml }
            : { name: "" }
        }
        isSubmitting={createPreset.isPending || updatePreset.isPending}
        errorMessage={formDialog.error}
        onOpenChange={(open) => {
          if (!open) {
            setFormDialog((prev) => ({ ...prev, open: false }));
          }
        }}
        onOpenHelp={() => void navigate("?help", { state: { fromForm: true } })}
        onSubmit={handleSubmit}
      />

      <DeletePresetDialog
        open={deleteDialog.open && !isHelp}
        presetName={deleteDialog.preset?.name ?? ""}
        isSubmitting={deletePreset.isPending}
        errorMessage={deleteDialog.error}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteDialog((prev) => ({ ...prev, open: false }));
          }
        }}
        onConfirm={() => {
          if (deleteDialog.preset) {
            void handleDelete(deleteDialog.preset.id);
          }
        }}
      />
    </AppShell>
  );
}
