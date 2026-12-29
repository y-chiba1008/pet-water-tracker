import { useEffect } from "react";
import { ChevronLeft } from "lucide-react";
import { PackageLabelArt } from "@/features/individual-record-presets/components/PackageLabelArt";

const STEPS = [
  {
    title: "内容量 →「1袋の内容量」",
    body: "1袋の量を入れます（この例では40）。「14g×4本」のように書かれている場合は、1本分の14です。",
  },
  {
    title: "保証成分値の「水分」→「水分の割合」",
    body: "「93.5%以下」のように書かれている場合は、93.5を入れます。",
  },
] as const;

/** 内容量と水分の割合の調べ方 */
export function PresetHelp({ onBack }: { onBack: () => void }) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="flex flex-col items-start gap-4 pt-4">
      <button
        type="button"
        className="flex items-center gap-1 text-sm font-semibold text-[#0284C7] hover:underline"
        onClick={onBack}
      >
        <ChevronLeft className="size-4" aria-hidden />
        入力に戻る
      </button>
      <div className="flex w-full flex-col gap-4 rounded-xl bg-white p-4 shadow-[0_2px_8px_-2px_rgba(120,113,108,0.06)]">
        <h2 className="font-heading text-base font-semibold">内容量と水分の割合の調べ方</h2>
        <p className="text-sm text-[#78716C]">どちらも、商品の裏面にある表示に書かれています。</p>
        <PackageLabelArt />
        <ol className="flex flex-col gap-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex gap-2.5 text-sm">
              <span
                aria-hidden
                className="grid size-[22px] shrink-0 place-items-center rounded-full bg-[#0284C7] text-[11px] font-bold text-white"
              >
                {index + 1}
              </span>
              <div>
                <p className="font-semibold">{step.title}</p>
                <p className="text-[#78716C]">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="rounded-xl bg-[#E0F2FE] px-4 py-3">
          <p className="text-xs text-[#78716C] tabular-nums">内容量 40g × 水分の割合 93.5%</p>
          <p className="text-xs text-[#78716C]">
            <strong className="text-2xl font-bold text-[#0284C7] tabular-nums">37ml</strong>{" "}
            水分量（1g を 1ml とし、四捨五入）
          </p>
        </div>
      </div>
    </div>
  );
}
