import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocation, useNavigate } from "react-router";
import { PresetChips } from "@/features/individual-record-presets/components/PresetChips";
import {
  createIndividualRecordFormSchema,
  type IndividualRecordFormValues,
} from "@/features/individual-records/lib/individualRecordFormSchema";
import { readRecordDraft } from "@/features/individual-records/lib/recordDraft";
import { AmountField } from "@/shared/components/AmountField";
import { DateTimeField } from "@/shared/components/DateTimeField";
import { RecordSubmitButton } from "@/shared/components/RecordSubmitButton";
import { toDateTimeLocalValue } from "@/shared/lib/dateTime";
import { setAmountValueAs } from "@/shared/lib/setAmountValueAs";

const AMOUNT_PRESETS = [
  { label: "+10ml", value: 10 },
  { label: "+20ml", value: 20 },
  { label: "+50ml", value: 50 },
] as const;

type IndividualRecordFormProps = {
  isSubmitting: boolean;
  errorMessage: string | null;
  onSubmit: (values: IndividualRecordFormValues) => Promise<void>;
};

export function IndividualRecordForm({
  isSubmitting,
  errorMessage,
  onSubmit,
}: IndividualRecordFormProps) {
  const schema = useMemo(() => createIndividualRecordFormSchema(), []);

  // プリセット管理から戻った場合だけ、移動する前の入力がある
  const location = useLocation();
  const navigate = useNavigate();
  const [draft] = useState(() => readRecordDraft(location.state));

  const {
    control,
    getValues,
    trigger,
    register,
    handleSubmit,
    setValue,
    formState: { errors, isValid },
  } = useForm<IndividualRecordFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      recordedAt: draft?.recordedAt ?? toDateTimeLocalValue(),
      amountMl: draft?.amountMl,
    },
    mode: "onChange",
  });

  const amountMl = useWatch({ control, name: "amountMl" });

  useEffect(() => {
    if (!draft) {
      return;
    }
    // 一度使ったら消す。残すと、保存後に作り直したフォームや再読み込みで、同じ値が入る
    void navigate(".", { replace: true, state: null });
    // 範囲外の量を引き継いだ場合に、保存できない理由を表示する
    if (draft.amountMl !== undefined) {
      void trigger("amountMl");
    }
  }, [draft, navigate, trigger]);

  function keepDraft() {
    void navigate(".", { replace: true, state: { draft: getValues() } });
  }

  function addAmount(value: number) {
    const current = typeof amountMl === "number" && !Number.isNaN(amountMl) ? amountMl : 0;
    setValue("amountMl", current + value, { shouldValidate: true });
  }

  return (
    <form
      className="flex flex-col gap-4 rounded-xl bg-white p-4 shadow-[0_2px_8px_-2px_rgba(120,113,108,0.06)]"
      onSubmit={(event) => {
        void handleSubmit(async (values) => {
          await onSubmit(values);
        })(event);
      }}
    >
      <DateTimeField
        id="individual-record-time"
        error={errors.recordedAt?.message}
        onSetNow={() =>
          setValue("recordedAt", toDateTimeLocalValue(), {
            shouldValidate: true,
          })
        }
        {...register("recordedAt")}
      />

      <div className="flex flex-col gap-2">
        <AmountField
          id="individual-record-amount"
          label="飲水量"
          required
          unitAccent="water"
          min={1}
          max={500}
          error={errors.amountMl?.message}
          presets={AMOUNT_PRESETS}
          onPreset={addAmount}
          {...register("amountMl", { setValueAs: setAmountValueAs })}
        />
        <PresetChips onAdd={addAmount} onOpenPresets={keepDraft} />
      </div>

      {errorMessage ? (
        <p className="text-sm text-destructive" role="alert">
          {errorMessage}
        </p>
      ) : null}

      <RecordSubmitButton isSubmitting={isSubmitting} disabled={!isValid} />
    </form>
  );
}
