import { useState } from "react";
import { Trash2, Undo2 } from "lucide-react";
import { BowlRecordEditDialog } from "@/features/bowl-records/components/BowlRecordEditDialog";
import type { PreviousRecordAction } from "@/features/bowl-records/domain/recordActions";
import {
  useDeleteBowlRecord,
  useReopenBowlRecord,
  useUndoBowlExchange,
} from "@/features/bowl-records/hooks/useBowlRecordMutations";
import {
  BowlRecordConflictError,
  getBowlRecordEditErrorMessage,
} from "@/features/bowl-records/lib/bowlRecordErrors";
import type { BowlRecord, BowlRecordVersion } from "@/features/bowl-records/types";
import { ConfirmDialog } from "@/shared/components/ConfirmDialog";
import {
  RECORD_DELETE_CONFIRM_BODY,
  RECORD_DELETE_CONFIRM_TITLE,
  RECORD_DELETE_FAILED_MESSAGE,
  RECORD_DELETED_MESSAGE,
  RECORD_SAVE_FAILED_MESSAGE,
} from "@/shared/lib/recordMessages";

export type ExchangeActionTarget = { action: PreviousRecordAction; record: BowlRecord };

type ExchangeActionDialogProps = {
  /** メニューを選んだときの記録。その後の変更は、updated_at の違いで競合になる */
  target: ExchangeActionTarget;
  onClose: () => void;
  onCloseAutoFocus: () => void;
  onDone: (message: string) => void;
};

const CONFIRMS = {
  delete: {
    icon: Trash2,
    title: RECORD_DELETE_CONFIRM_TITLE,
    description: RECORD_DELETE_CONFIRM_BODY,
    confirmLabel: "削除する",
    pendingLabel: "削除中…",
    success: RECORD_DELETED_MESSAGE,
    failure: RECORD_DELETE_FAILED_MESSAGE,
  },
  "undo-exchange": {
    icon: Undo2,
    title: "交換を取り消しますか？",
    description: "新しい給水の記録を削除し、前の給水を設置中に戻します。",
    confirmLabel: "交換を取り消す",
    pendingLabel: "保存中…",
    success: "水皿の交換を取り消しました。",
    failure: RECORD_SAVE_FAILED_MESSAGE,
  },
  reopen: {
    icon: Undo2,
    title: "終了を取り消しますか？",
    description: "終了の記録を消して、設置中に戻します。",
    confirmLabel: "終了を取り消す",
    pendingLabel: "保存中…",
    success: "給水の終了を取り消しました。",
    failure: RECORD_SAVE_FAILED_MESSAGE,
  },
} as const;

/** 「前回の記録」のメニューで選んだ操作のダイアログ。開いている間だけ描画する */
export function ExchangeActionDialog({
  target,
  onClose,
  onCloseAutoFocus,
  onDone,
}: ExchangeActionDialogProps) {
  const remove = useDeleteBowlRecord();
  const undo = useUndoBowlExchange();
  const reopen = useReopenBowlRecord();
  const [error, setError] = useState<unknown>(null);
  const { action, record } = target;

  if (action === "edit") {
    return (
      <BowlRecordEditDialog
        recordId={record.id}
        onClose={onClose}
        onCloseAutoFocus={onCloseAutoFocus}
        onDone={onDone}
      />
    );
  }

  const confirm = CONFIRMS[action];
  const mutation = { delete: remove, "undo-exchange": undo, reopen }[action];
  const version: BowlRecordVersion = { id: record.id, expectedUpdatedAt: record.updated_at };

  async function handleConfirm() {
    setError(null);
    try {
      await mutation.mutateAsync(version);
      onDone(confirm.success);
    } catch (caught) {
      setError(caught);
    }
  }

  return (
    <ConfirmDialog
      icon={confirm.icon}
      title={confirm.title}
      description={confirm.description}
      confirmLabel={confirm.confirmLabel}
      pendingLabel={confirm.pendingLabel}
      isSubmitting={mutation.isPending}
      confirmDisabled={error instanceof BowlRecordConflictError}
      errorMessage={error ? getBowlRecordEditErrorMessage(error, confirm.failure) : null}
      onCancel={onClose}
      onConfirm={() => void handleConfirm()}
      onCloseAutoFocus={onCloseAutoFocus}
    />
  );
}
