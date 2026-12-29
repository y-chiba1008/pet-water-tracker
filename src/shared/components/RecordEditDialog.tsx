import type { ReactNode } from "react";
import { Pencil, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type RecordEditDialogProps = {
  title: string;
  /** 保存中は閉じない */
  isSubmitting: boolean;
  onClose: () => void;
  /** 閉じた後のフォーカスの移し先を指定する。DialogTrigger を使わないため、省略するとフォーカスは戻らない */
  onCloseAutoFocus?: () => void;
  children: ReactNode;
};

/** 記録の修正ダイアログの枠。開いている間だけ描画する */
export function RecordEditDialog({
  title,
  isSubmitting,
  onClose,
  onCloseAutoFocus,
  children,
}: RecordEditDialogProps) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isSubmitting) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        onCloseAutoFocus={
          onCloseAutoFocus
            ? (event) => {
                event.preventDefault();
                onCloseAutoFocus();
              }
            : undefined
        }
        className="top-auto bottom-0 max-h-[92svh] max-w-lg translate-y-0 gap-4 overflow-y-auto rounded-t-2xl border-0 bg-white p-4 shadow-[0_16px_36px_-6px_rgba(41,37,36,0.16)] ring-0 data-open:slide-in-from-bottom-4 sm:top-1/2 sm:bottom-auto sm:max-w-lg sm:-translate-y-1/2 sm:rounded-2xl sm:data-open:slide-in-from-bottom-0"
      >
        <DialogHeader className="flex-row items-center justify-between gap-2 space-y-0">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-full bg-[#E0F2FE] text-[#006591]">
              <Pencil className="size-4" strokeWidth={2} />
            </div>
            <DialogTitle className="font-heading text-base font-semibold text-[#292524]">
              {title}
            </DialogTitle>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="rounded-full text-[#78716C] hover:bg-[#F5EFEB]"
            onClick={() => {
              if (!isSubmitting) onClose();
            }}
          >
            <span className="sr-only">閉じる</span>
            <X className="size-5" />
          </Button>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

type RecordEditActionsProps = {
  isSubmitting: boolean;
  disabled: boolean;
  onCancel: () => void;
  /** 省略すると、削除ボタンを表示しない */
  onDelete?: () => void;
};

export function RecordEditActions({
  isSubmitting,
  disabled,
  onCancel,
  onDelete,
}: RecordEditActionsProps) {
  return (
    <>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          disabled={isSubmitting}
          className="h-12 flex-1 rounded-full bg-[#F5EFEB] text-base font-semibold text-[#78716C] hover:bg-[#eae1da]"
          onClick={onCancel}
        >
          キャンセル
        </Button>
        <Button
          type="submit"
          disabled={isSubmitting || disabled}
          className="h-12 flex-1 rounded-full bg-[#0EA5E9] text-base font-semibold text-white shadow-[0_4px_14px_rgba(14,165,233,0.25)] hover:bg-[#0284C7]"
        >
          {isSubmitting ? "保存中…" : "保存する"}
        </Button>
      </div>
      {onDelete ? (
        <Button
          type="button"
          variant="ghost"
          disabled={isSubmitting}
          className="h-10 self-center rounded-full px-5 text-sm font-semibold text-[#ba1a1a] hover:bg-[#ffdad6] hover:text-[#ba1a1a]"
          onClick={onDelete}
        >
          <Trash2 className="size-4" />
          この記録を削除
        </Button>
      ) : null}
    </>
  );
}
