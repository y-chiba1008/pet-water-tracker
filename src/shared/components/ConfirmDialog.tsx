import type { LucideIcon } from "lucide-react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

type ConfirmDialogProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  confirmLabel: string;
  pendingLabel: string;
  isSubmitting: boolean;
  /** 競合など、もう一度実行できないとき */
  confirmDisabled?: boolean;
  errorMessage: string | null;
  onCancel: () => void;
  onConfirm: () => void;
  /** 閉じた後のフォーカスの移し先を指定する */
  onCloseAutoFocus?: () => void;
};

/** 元に戻せない操作の確認。開いている間だけ描画する */
export function ConfirmDialog({
  icon: Icon,
  title,
  description,
  confirmLabel,
  pendingLabel,
  isSubmitting,
  confirmDisabled = false,
  errorMessage,
  onCancel,
  onConfirm,
  onCloseAutoFocus,
}: ConfirmDialogProps) {
  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !isSubmitting) onCancel();
      }}
    >
      <AlertDialogContent
        onCloseAutoFocus={
          onCloseAutoFocus
            ? (event) => {
                event.preventDefault();
                onCloseAutoFocus();
              }
            : undefined
        }
        className="max-w-xs gap-2 rounded-2xl border-0 bg-white p-4 shadow-[0_16px_36px_-6px_rgba(41,37,36,0.16)] ring-0"
      >
        <AlertDialogHeader className="place-items-center text-center">
          <AlertDialogMedia className="mb-1 size-12 rounded-full bg-[#ffdad6]/40 text-[#ba1a1a]">
            <Icon className="size-7" />
          </AlertDialogMedia>
          <AlertDialogTitle className="font-heading text-base font-semibold text-[#292524]">
            {title}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-xs text-[#78716C]">
            {description}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {errorMessage ? (
          <p className="text-center text-sm text-destructive" role="alert">
            {errorMessage}
          </p>
        ) : null}

        <div className="mt-3 flex items-center gap-2">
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
            type="button"
            disabled={isSubmitting || confirmDisabled}
            className="h-12 flex-1 rounded-full bg-[#ba1a1a] text-base font-semibold text-white hover:bg-[#93000a]"
            onClick={onConfirm}
          >
            {isSubmitting ? pendingLabel : confirmLabel}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
