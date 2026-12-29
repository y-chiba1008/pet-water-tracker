import { Plus, Settings2 } from "lucide-react";
import { Link } from "react-router";
import { usePresets } from "@/features/individual-record-presets/hooks/usePresets";
import { FetchErrorMessage } from "@/shared/components/QueryStatusMessage";

type PresetChipsProps = {
  onAdd: (amountMl: number) => void;
  /**
   * このタブでプリセット管理へ移動する直前に呼ぶ。入力中の値を残すために使う。
   * 省略すると、管理画面へのリンクを表示しない
   */
  onOpenPresets?: () => void;
};

/** 登録済みのプリセットのボタンと、管理画面へのリンク。取得に失敗しても、記録の入力は妨げない */
export function PresetChips({ onAdd, onOpenPresets }: PresetChipsProps) {
  const { data: presets, isError, isFetching, refetch } = usePresets();

  if (!presets) {
    return isError ? (
      <FetchErrorMessage
        message="プリセットの取得に失敗しました。もう一度お試しください。"
        isRetrying={isFetching}
        onRetry={() => void refetch()}
        className="py-2"
      />
    ) : null;
  }

  const LinkIcon = presets.length > 0 ? Settings2 : Plus;

  return (
    <div className="flex flex-col items-start gap-3">
      {presets.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {presets.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="rounded-full bg-[#E0F2FE] px-3.5 py-1.5 text-xs font-semibold break-all text-[#292524] transition-all hover:bg-[#bae6fd] active:scale-95"
              onClick={() => onAdd(preset.amount_ml)}
            >
              {preset.name} <span className="ml-1 text-[#0284C7]">+{preset.amount_ml}ml</span>
            </button>
          ))}
        </div>
      ) : null}
      {onOpenPresets ? (
        <Link
          to="/presets"
          state={{ fromRecord: true }}
          onClick={(event) => {
            // 別のタブで開く操作では、この画面は移動しない
            if (!(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) {
              onOpenPresets();
            }
          }}
          className="flex items-center gap-1 text-xs font-semibold text-[#0284C7] hover:underline"
        >
          <LinkIcon className="size-4" aria-hidden />
          {presets.length > 0 ? "プリセットを管理" : "プリセットを登録"}
        </Link>
      ) : null}
    </div>
  );
}
