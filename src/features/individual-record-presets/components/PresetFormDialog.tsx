import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Calculator, CircleQuestionMark, Pencil, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  presetFormSchema,
  type PresetFormValues,
} from "@/features/individual-record-presets/lib/presetFormSchema";
import {
  calcWaterContentMl,
  getWaterContentInputError,
} from "@/features/individual-record-presets/lib/waterContent";
import { AmountField } from "@/shared/components/AmountField";
import { setAmountValueAs } from "@/shared/lib/setAmountValueAs";

type PresetFormDialogProps = {
  open: boolean;
  mode: "create" | "edit";
  /** 入力欄の初期値。開くたびに `key` を変えて作り直す */
  initialValues: Partial<PresetFormValues>;
  isSubmitting: boolean;
  errorMessage: string | null;
  onOpenChange: (open: boolean) => void;
  onOpenHelp: () => void;
  onSubmit: (values: PresetFormValues) => Promise<void>;
};

/**
 * ヘルプの表示中は `open` が false になり中身が外れるが、このコンポーネントは残るため、
 * 入力中の値は保たれる。
 */
export function PresetFormDialog({
  open,
  mode,
  initialValues,
  isSubmitting,
  errorMessage,
  onOpenChange,
  onOpenHelp,
  onSubmit,
}: PresetFormDialogProps) {
  const {
    register,
    handleSubmit,
    setValue,
    setFocus,
    formState: { errors, isValid },
  } = useForm<PresetFormValues>({
    resolver: zodResolver(presetFormSchema),
    defaultValues: initialValues,
    mode: "onChange",
  });
  const [massG, setMassG] = useState("");
  const [percent, setPercent] = useState("");
  // 水分量の欄の値が計算結果かどうか。直接入力した値は、計算の欄を変えても消さない
  const [isCalculated, setIsCalculated] = useState(false);

  const calcError = getWaterContentInputError(massG, percent);
  const isCreate = mode === "create";

  function applyCalculation(nextMassG: string, nextPercent: string) {
    setMassG(nextMassG);
    setPercent(nextPercent);

    const amountMl = calcWaterContentMl(nextMassG, nextPercent);
    if (amountMl !== null) {
      setValue("amountMl", amountMl, { shouldValidate: true });
      setIsCalculated(true);
    } else if (isCalculated) {
      // 入力途中の値で計算した結果は残さない
      setValue("amountMl", null as unknown as number, { shouldValidate: true });
      setIsCalculated(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          setFocus("name");
        }}
        className="top-auto bottom-0 max-h-[92svh] max-w-lg translate-y-0 gap-4 overflow-y-auto rounded-t-2xl border-0 bg-white p-4 shadow-[0_16px_36px_-6px_rgba(41,37,36,0.16)] ring-0 data-open:slide-in-from-bottom-4 sm:top-1/2 sm:bottom-auto sm:max-w-lg sm:-translate-y-1/2 sm:rounded-2xl sm:data-open:slide-in-from-bottom-0"
      >
        <DialogHeader className="flex-row items-center justify-between gap-2 space-y-0">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-full bg-[#E0F2FE] text-[#006591]">
              {isCreate ? (
                <Plus className="size-5" strokeWidth={2} />
              ) : (
                <Pencil className="size-4" strokeWidth={2} />
              )}
            </div>
            <DialogTitle className="font-heading text-base font-semibold text-[#292524]">
              {isCreate ? "プリセットを追加" : "プリセットの編集"}
            </DialogTitle>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="rounded-full text-[#78716C] hover:bg-[#F5EFEB]"
            onClick={() => onOpenChange(false)}
          >
            <span className="sr-only">閉じる</span>
            <X className="size-5" />
          </Button>
        </DialogHeader>

        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(event) => {
            void handleSubmit(onSubmit)(event);
          }}
        >
          <div className="flex flex-col gap-1">
            <Label htmlFor="preset-name" className="text-sm font-semibold text-[#292524]">
              名前 <span className="text-[#ba1a1a]">*</span>
            </Label>
            <Input
              id="preset-name"
              placeholder="例: ちゅーる"
              className="h-12 rounded-xl border-0 bg-[#F5EFEB] px-4 text-base text-[#292524] placeholder:text-[#A8A29E] focus-visible:bg-white focus-visible:ring-[#0EA5E9]/40"
              aria-invalid={Boolean(errors.name)}
              {...register("name")}
            />
            {errors.name ? (
              <p className="pt-1 text-xs text-destructive" role="alert">
                {errors.name.message}
              </p>
            ) : (
              <p className="pt-1 text-xs text-[#78716C]">20文字まで</p>
            )}
          </div>

          <div className="flex flex-col gap-2 rounded-xl bg-[#fcf2eb] p-3">
            <div className="flex items-center gap-1.5">
              <Calculator className="size-[18px] text-[#0284C7]" aria-hidden />
              <p className="text-sm font-semibold text-[#292524]">内容量と水分の割合から計算</p>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="ml-auto rounded-full text-[#0284C7] hover:bg-[#F5EFEB]"
                onClick={onOpenHelp}
              >
                <span className="sr-only">内容量と水分の割合の調べ方</span>
                <CircleQuestionMark className="size-5" />
              </Button>
            </div>
            <div className="flex items-end gap-2">
              <CalcInput
                id="preset-mass"
                label="1袋の内容量"
                unit="g"
                placeholder="14"
                value={massG}
                onChange={(value) => applyCalculation(value, percent)}
              />
              <span className="pb-3 text-[#78716C]" aria-hidden>
                ×
              </span>
              <CalcInput
                id="preset-percent"
                label="水分の割合"
                unit="%"
                placeholder="91"
                value={percent}
                onChange={(value) => applyCalculation(massG, value)}
              />
            </div>
            {calcError ? (
              <p className="text-xs text-destructive" role="alert">
                {calcError}
              </p>
            ) : (
              <p className="text-xs text-[#78716C]">
                計算結果が下の水分量に入ります。1g を 1ml とし、四捨五入します。
              </p>
            )}
          </div>

          <AmountField
            id="preset-amount"
            label="水分量"
            required
            unitAccent="water"
            min={1}
            max={500}
            error={errors.amountMl?.message}
            presets={[]}
            onPreset={() => {}}
            {...register("amountMl", {
              // 空欄を undefined にすると、ヘルプから戻って欄を作り直すときに初期値へ戻るため、
              // null で保持する
              setValueAs: (value: unknown) => setAmountValueAs(value) ?? null,
              onChange: () => {
                setIsCalculated(false);
              },
            })}
          />

          {errorMessage ? (
            <p className="text-sm text-destructive" role="alert">
              {errorMessage}
            </p>
          ) : null}

          <div className="flex items-center gap-2">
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
              type="submit"
              disabled={isSubmitting || !isValid}
              className="h-12 flex-1 rounded-full bg-[#0EA5E9] text-base font-semibold text-white shadow-[0_4px_14px_rgba(14,165,233,0.25)] hover:bg-[#0284C7]"
            >
              {isSubmitting ? "保存中…" : isCreate ? "追加する" : "保存する"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type CalcInputProps = {
  id: string;
  label: string;
  unit: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
};

function CalcInput({ id, label, unit, placeholder, value, onChange }: CalcInputProps) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <Label htmlFor={id} className="text-xs text-[#78716C]">
        {label}
      </Label>
      <div className="flex items-center gap-1 rounded-xl bg-white px-3 transition-all focus-within:shadow-md">
        <Input
          id={id}
          type="number"
          inputMode="decimal"
          step={0.1}
          placeholder={placeholder}
          className="h-11 border-0 bg-transparent p-0 text-base text-[#292524] shadow-none placeholder:text-[#A8A29E] focus-visible:ring-0"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
        <span className="text-sm text-[#78716C]">{unit}</span>
      </div>
    </div>
  );
}
