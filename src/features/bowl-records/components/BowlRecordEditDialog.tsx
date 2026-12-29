import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link2, Trash2 } from "lucide-react";
import { useBowlRecordEditTarget } from "@/features/bowl-records/hooks/useActiveCycle";
import {
  useDeleteBowlRecord,
  useUpdateBowlRecord,
} from "@/features/bowl-records/hooks/useBowlRecordMutations";
import {
  createBowlRecordEditSchema,
  getBowlRecordChanges,
  getTimeOrderError,
  toBowlRecordEditValues,
  type BowlRecordEditValues,
} from "@/features/bowl-records/lib/bowlRecordEdit";
import {
  BowlRecordConflictError,
  getBowlRecordEditErrorMessage,
} from "@/features/bowl-records/lib/bowlRecordErrors";
import type { BowlRecordEditTarget } from "@/features/bowl-records/types";
import { AmountField } from "@/shared/components/AmountField";
import { ConfirmDialog } from "@/shared/components/ConfirmDialog";
import { DateTimeField } from "@/shared/components/DateTimeField";
import { FetchErrorMessage, LoadingMessage } from "@/shared/components/QueryStatusMessage";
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

type BowlRecordEditDialogProps = {
  recordId: string;
  onClose: () => void;
  onCloseAutoFocus?: () => void;
  /** 保存か削除に成功したとき。成功の文言を渡す */
  onDone: (message: string) => void;
};

/** 水皿記録の修正と削除。開いている間だけ描画する */
export function BowlRecordEditDialog({
  recordId,
  onClose,
  onCloseAutoFocus,
  onDone,
}: BowlRecordEditDialogProps) {
  const target = useBowlRecordEditTarget(recordId);
  const update = useUpdateBowlRecord();
  const remove = useDeleteBowlRecord();
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<unknown>(null);
  const isSubmitting = update.isPending || remove.isPending;
  const data = target.data;

  /** 競合した場合は、最新の内容を取り直して入力欄を作り直す */
  function reloadOnConflict(error: unknown) {
    if (error instanceof BowlRecordConflictError) {
      void target.refetch();
    }
  }

  async function handleSubmit(values: BowlRecordEditValues) {
    if (!data) return;
    setSaveError(null);
    try {
      await update.mutateAsync({
        id: data.record.id,
        expectedUpdatedAt: data.record.updated_at,
        ...getBowlRecordChanges(values, data.record),
      });
      onDone(RECORD_UPDATED_MESSAGE);
    } catch (error) {
      setSaveError(getBowlRecordEditErrorMessage(error, RECORD_SAVE_FAILED_MESSAGE));
      reloadOnConflict(error);
    }
  }

  async function handleDelete() {
    if (!data) return;
    setDeleteError(null);
    try {
      await remove.mutateAsync({ id: data.record.id, expectedUpdatedAt: data.record.updated_at });
      onDone(RECORD_DELETED_MESSAGE);
    } catch (error) {
      setDeleteError(error);
      if (error instanceof BowlRecordConflictError) {
        setSaveError(RECORD_EDIT_CONFLICT_MESSAGE);
        setConfirmingDelete(false);
        reloadOnConflict(error);
      }
    }
  }

  return (
    <RecordEditDialog
      title="水皿記録の修正"
      isSubmitting={isSubmitting}
      onClose={onClose}
      onCloseAutoFocus={onCloseAutoFocus}
    >
      {target.isLoading ? <LoadingMessage /> : null}
      {target.isError ? (
        <FetchErrorMessage
          message="水皿記録データの取得に失敗しました。もう一度お試しください。"
          isRetrying={target.isFetching}
          onRetry={() => void target.refetch()}
        />
      ) : null}
      {data === null ? (
        <p className="text-sm text-destructive" role="alert">
          {RECORD_EDIT_CONFLICT_MESSAGE}
        </p>
      ) : null}
      {data ? (
        <EditForm
          key={data.record.updated_at}
          target={data}
          isSubmitting={isSubmitting}
          errorMessage={saveError}
          onChange={() => setSaveError(null)}
          onCancel={onClose}
          onDelete={
            // 設置中の記録は、水皿交換画面のメニューから削除する
            data.record.end_time === null
              ? undefined
              : () => {
                  setDeleteError(null);
                  setConfirmingDelete(true);
                }
          }
          onSubmit={handleSubmit}
        />
      ) : null}
      {data && confirmingDelete ? (
        <ConfirmDialog
          icon={Trash2}
          title={RECORD_DELETE_CONFIRM_TITLE}
          description={RECORD_DELETE_CONFIRM_BODY}
          confirmLabel="削除する"
          pendingLabel="削除中…"
          isSubmitting={remove.isPending}
          errorMessage={
            deleteError
              ? getBowlRecordEditErrorMessage(deleteError, RECORD_DELETE_FAILED_MESSAGE)
              : null
          }
          onCancel={() => setConfirmingDelete(false)}
          onConfirm={() => void handleDelete()}
        />
      ) : null}
    </RecordEditDialog>
  );
}

type EditFormProps = {
  target: BowlRecordEditTarget;
  isSubmitting: boolean;
  errorMessage: string | null;
  onChange: () => void;
  onCancel: () => void;
  onDelete?: () => void;
  onSubmit: (values: BowlRecordEditValues) => Promise<void>;
};

function LinkNote({ children }: { children: string }) {
  return (
    <p className="flex items-start gap-1.5 rounded-lg bg-[#E0F2FE] px-3 py-2 text-xs text-[#006591]">
      <Link2 className="size-4 shrink-0" aria-hidden="true" />
      {children}
    </p>
  );
}

function EditForm({
  target,
  isSubmitting,
  errorMessage,
  onChange,
  onCancel,
  onDelete,
  onSubmit,
}: EditFormProps) {
  const { record } = target;
  const hasEnd = record.end_time !== null;
  const schema = useMemo(
    () => createBowlRecordEditSchema({ hasEnd, original: toBowlRecordEditValues(record) }),
    [hasEnd, record],
  );

  const {
    control,
    register,
    handleSubmit,
    setValue,
    formState: { errors, isValid },
  } = useForm<BowlRecordEditValues>({
    resolver: zodResolver(schema),
    defaultValues: toBowlRecordEditValues(record),
    mode: "onChange",
  });
  const [startTime, endTime] = useWatch({ control, name: ["startTime", "endTime"] });
  const orderError = getTimeOrderError({ startTime, endTime }, record);
  // 空欄は null で保持する。undefined にすると、元の値に戻る
  const amountOptions = {
    setValueAs: (value: unknown) => setAmountValueAs(value) ?? null,
  };
  const setNow = (name: "startTime" | "endTime") => {
    setValue(name, toDateTimeLocalValue(), { shouldValidate: true });
    onChange();
  };

  return (
    <>
      <p className="-mt-2 text-xs text-[#78716C]">
        <span className="mr-2 font-semibold text-[#292524]">{target.bowlName}</span>
        記録者: {target.recorderName || "名前未設定"}
      </p>
      <form
        className="flex flex-col gap-4"
        noValidate
        onChange={onChange}
        onSubmit={(event) => {
          void handleSubmit(onSubmit)(event);
        }}
      >
        <DateTimeField
          id="edit-start-time"
          label="開始日時"
          error={errors.startTime?.message}
          onSetNow={() => setNow("startTime")}
          {...register("startTime")}
        />
        {target.hasPrevious ? <LinkNote>前の記録の終了時刻も変わります。</LinkNote> : null}
        <AmountField
          id="edit-start-amount"
          label="開始容量"
          required
          unitAccent="water"
          error={errors.startAmountMl?.message}
          presets={[]}
          onPreset={() => {}}
          // 残った容量との前後関係は、残った容量の欄に表示するため、そちらも検査し直す
          {...register("startAmountMl", {
            ...amountOptions,
            deps: hasEnd ? ["endAmountMl"] : [],
          })}
        />
        {hasEnd ? (
          <>
            <DateTimeField
              id="edit-end-time"
              label="終了日時"
              error={errors.endTime?.message}
              onSetNow={() => setNow("endTime")}
              {...register("endTime")}
            />
            {target.hasNext ? <LinkNote>次の記録の開始時刻も変わります。</LinkNote> : null}
            <AmountField
              id="edit-end-amount"
              label="残った容量"
              required
              unitAccent="terracotta"
              error={errors.endAmountMl?.message}
              presets={[]}
              onPreset={() => {}}
              {...register("endAmountMl", amountOptions)}
            />
          </>
        ) : null}
        {(orderError ?? errorMessage) ? (
          <p className="text-sm text-destructive" role="alert">
            {orderError ?? errorMessage}
          </p>
        ) : null}
        <RecordEditActions
          isSubmitting={isSubmitting}
          disabled={!isValid || orderError !== null}
          onCancel={onCancel}
          onDelete={onDelete}
        />
      </form>
    </>
  );
}
