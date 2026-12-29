import type { Ref } from "react";
import { EllipsisVertical, Pencil, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { PreviousRecordAction } from "@/features/bowl-records/domain/recordActions";

const ITEMS = {
  edit: { label: "修正", icon: Pencil, variant: "default" },
  delete: { label: "削除", icon: Trash2, variant: "destructive" },
  "undo-exchange": { label: "交換を取り消す", icon: Undo2, variant: "destructive" },
  reopen: { label: "終了を取り消す", icon: Undo2, variant: "default" },
} as const;

type PreviousRecordMenuProps = {
  ref: Ref<HTMLButtonElement>;
  actions: PreviousRecordAction[];
  onSelect: (action: PreviousRecordAction) => void;
};

export function PreviousRecordMenu({ ref, actions, onSelect }: PreviousRecordMenuProps) {
  return (
    // modal のままだと、項目から開いたダイアログを閉じた後に画面を操作できなくなることがある
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          ref={ref}
          type="button"
          variant="ghost"
          size="icon"
          aria-label="前回の記録の操作"
          className="shrink-0 rounded-full bg-white text-[#78716C] hover:bg-[#eae1da]"
        >
          <EllipsisVertical className="size-5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-auto min-w-46 rounded-xl bg-[#fff8f5] p-1.5 shadow-[0_8px_24px_rgba(120,113,108,0.16)]"
      >
        {actions.map((action) => {
          const { label, icon: Icon, variant } = ITEMS[action];
          return (
            <DropdownMenuItem
              key={action}
              variant={variant}
              className="gap-2 rounded-lg p-2.5 font-medium"
              onSelect={() => onSelect(action)}
            >
              <Icon />
              {label}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
