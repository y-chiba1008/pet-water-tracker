import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type DeactivateBowlDialogProps = {
  open: boolean;
  bowlName: string;
  /** 設置中（進行中サイクルあり）のため削除できない場合 true */
  blockedByActiveCycle: boolean;
  isSubmitting: boolean;
  errorMessage: string | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
};

export function DeactivateBowlDialog({
  open,
  bowlName,
  blockedByActiveCycle,
  isSubmitting,
  errorMessage,
  onOpenChange,
  onConfirm,
}: DeactivateBowlDialogProps) {
  if (blockedByActiveCycle) {
    return (
      <AlertDialog open={open} onOpenChange={onOpenChange}>
        <AlertDialogContent className="max-w-xs gap-2 rounded-2xl border-0 bg-white p-4 shadow-[0_16px_36px_-6px_rgba(41,37,36,0.16)] ring-0">
          <AlertDialogHeader className="place-items-center text-center">
            <AlertDialogMedia className="mb-1 size-12 rounded-full bg-[#ffdad6]/40 text-[#ba1a1a]">
              <Trash2 className="size-7" />
            </AlertDialogMedia>
            <AlertDialogTitle className="font-heading text-base font-semibold text-[#292524]">
              設置中の水皿は削除できません
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-[#78716C]">
              「<span className="font-semibold text-[#292524]">{bowlName}</span>
              」は設置中です。先に水皿交換画面で終了を記録してから、削除してください。
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="mt-3">
            <Button
              type="button"
              variant="ghost"
              className="h-12 w-full rounded-full bg-[#F5EFEB] text-base font-semibold text-[#78716C] hover:bg-[#eae1da]"
              onClick={() => onOpenChange(false)}
            >
              閉じる
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    );
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-xs gap-2 rounded-2xl border-0 bg-white p-4 shadow-[0_16px_36px_-6px_rgba(41,37,36,0.16)] ring-0">
        <AlertDialogHeader className="place-items-center text-center">
          <AlertDialogMedia className="mb-1 size-12 rounded-full bg-[#ffdad6]/40 text-[#ba1a1a]">
            <Trash2 className="size-7" />
          </AlertDialogMedia>
          <AlertDialogTitle className="font-heading text-base font-semibold text-[#292524]">
            水皿を削除しますか？
          </AlertDialogTitle>
          <AlertDialogDescription className="text-xs text-[#78716C]">
            「<span className="font-semibold text-[#292524]">{bowlName}</span>
            」を削除します。過去の飲水量ログは保持されます。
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
            onClick={() => onOpenChange(false)}
          >
            キャンセル
          </Button>
          <Button
            type="button"
            disabled={isSubmitting}
            className="h-12 flex-1 rounded-full bg-[#ba1a1a] text-base font-semibold text-white hover:bg-[#93000a]"
            onClick={onConfirm}
          >
            {isSubmitting ? "削除中…" : "削除する"}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
