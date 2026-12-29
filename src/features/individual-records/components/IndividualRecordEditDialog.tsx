import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2 } from "lucide-react";
import { PresetChips } from "@/features/individual-record-presets/components/PresetChips";
import {
  useDeleteIndividualRecord,
  useUpdateIndividualRecord,
} from "@/features/individual-records/hooks/useIndividualRecordMutation";
import {
  getIndividualRecordChanges,
  IndividualRecordConflictError,
} from "@/features/individual-records/lib/individualRecordEdit";
import {
  createIndividualRecordFormSchema,
  INDIVIDUAL_AMOUNT_PRESETS,
  type IndividualRecordFormValues,
} from "@/features/individual-records/lib/individualRecordFormSchema";
import { AmountField } from "@/shared/components/AmountField";
import { ConfirmDialog } from "@/shared/components/ConfirmDialog";
import { DateTimeField } from "@/shared/components/DateTimeField";
import { RecordEditActions, RecordEditDialog } from "@/shared/components/RecordEditDialog";
import { toDateTimeLocalValue } from "@/shared/lib/dateTime";
import {
  RECORD_DELETE_CONFIRM_BODY,
  RECORD_DELETE_CONFIRM_TITLE,
  RECORD_DELETE_FAILED_MESSAGE,
  RECORD_DELETED_MESSAGE,
  RECORD_EDIT_CONFLICT_MESSAGE,
  RECORD_SAVE_FAILED_MESSAGE,
  RECORD_UPDATED_MESSAGE,
} from "@/shared/lib/recordMessages";
import { setAmountValueAs } from "@/shared/lib/setAmountValueAs";

type IndividualRecordEditDialogProps = {
  /** 開いたときの記録 */
  record: { id: string; recordedAt: string; amountMl: number };
  onClose: () => void;
  onCloseAutoFocus: () => void;
  /** 保存か削除に成功したとき。成功の文言を渡す */
  onDone: (message: string) => void;
};

/** 個別記録の修正と削除。開いている間だけ描画する */
export function IndividualRecordEditDialog({
  record,
  onClose,
  onCloseAutoFocus,
  onDone,
}: IndividualRecordEditDialogProps) {
  const update = useUpdateIndividualRecord();
  const remove = useDeleteIndividualRecord();
  const [saveError, setSaveError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  // 削除されていた記録は、保存も削除もできない
  const [isGone, setIsGone] = useState(false);
  const originalRecordedAt = toDateTimeLocalValue(new Date(record.recordedAt));
  const schema = useMemo(
    () => createIndividualRecordFormSchema({ originalRecordedAt }),
    [originalRecordedAt],
  );
  const isSubmitting = update.isPending || remove.isPending;

  const {
    register,
    handleSubmit,
    getValues,
    setValue,
    formState: { errors, isValid },
  } = useForm<IndividualRecordFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      recordedAt: originalRecordedAt,
      amountMl: record.amountMl,
    },
    mode: "onChange",
  });

  function addAmount(value: number) {
    const current = getValues("amountMl");
    setValue("amountMl", (Number.isFinite(current) ? current : 0) + value, {
      shouldValidate: true,
    });
    // 削除されていた場合は、保存できない理由の表示を残す
    if (!isGone) setSaveError(null);
  }

  function showConflict() {
    setIsGone(true);
    setConfirmingDelete(false);
    setSaveError(RECORD_EDIT_CONFLICT_MESSAGE);
  }

  async function save(values: IndividualRecordFormValues) {
    setSaveError(null);
    try {
      await update.mutateAsync({
        id: record.id,
        ...getIndividualRecordChanges(values, record.recordedAt),
      });
      onDone(RECORD_UPDATED_MESSAGE);
    } catch (error) {
      if (error instanceof IndividualRecordConflictError) {
        showConflict();
      } else {
        setSaveError(RECORD_SAVE_FAILED_MESSAGE);
      }
    }
  }

  async function handleDelete() {
    setDeleteError(null);
    try {
      await remove.mutateAsync(record.id);
      onDone(RECORD_DELETED_MESSAGE);
    } catch (error) {
      if (error instanceof IndividualRecordConflictError) {
        showConflict();
      } else {
        setDeleteError(RECORD_DELETE_FAILED_MESSAGE);
      }
    }
  }

  return (
    <RecordEditDialog
      title="個別記録の修正"
      isSubmitting={isSubmitting}
      onClose={onClose}
      onCloseAutoFocus={onCloseAutoFocus}
    >
      <form
        className="flex flex-col gap-4"
        noValidate
        onSubmit={(event) => {
          void handleSubmit(save)(event);
        }}
      >
        <DateTimeField
          id="edit-recorded-at"
          error={errors.recordedAt?.message}
          onSetNow={() => setValue("recordedAt", toDateTimeLocalValue(), { shouldValidate: true })}
          {...register("recordedAt")}
        />
        <div className="flex flex-col gap-2">
          <AmountField
            id="edit-amount"
            label="飲水量"
            required
            unitAccent="water"
            min={1}
            max={500}
            error={errors.amountMl?.message}
            presets={INDIVIDUAL_AMOUNT_PRESETS}
            onPreset={addAmount}
            // 空欄は null で保持する。undefined にすると、元の値に戻る
            {...register("amountMl", {
              setValueAs: (value: unknown) => setAmountValueAs(value) ?? null,
            })}
          />
          <PresetChips onAdd={addAmount} />
        </div>
        {saveError ? (
          <p className="text-sm text-destructive" role="alert">
            {saveError}
          </p>
        ) : null}
        <RecordEditActions
          isSubmitting={isSubmitting}
          disabled={!isValid || isGone}
          onCancel={onClose}
          onDelete={
            isGone
              ? undefined
              : () => {
                  setDeleteError(null);
                  setConfirmingDelete(true);
                }
          }
        />
      </form>
      {confirmingDelete ? (
        <ConfirmDialog
          icon={Trash2}
          title={RECORD_DELETE_CONFIRM_TITLE}
          description={RECORD_DELETE_CONFIRM_BODY}
          confirmLabel="削除する"
          pendingLabel="削除中…"
          isSubmitting={remove.isPending}
          errorMessage={deleteError}
          onCancel={() => setConfirmingDelete(false)}
          onConfirm={() => void handleDelete()}
        />
      ) : null}
    </RecordEditDialog>
  );
}
