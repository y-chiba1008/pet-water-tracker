type BreakdownLabelProps = {
  color: string;
  label: string;
  /** 名前の後ろに並べる量。名前が長くても省略しない */
  amountMl?: number;
};

/** 内訳の色の印と名前。色だけに頼らず、必ず名前を並べる */
export function BreakdownLabel({ color, label, amountMl }: BreakdownLabelProps) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <span
        className="size-2 shrink-0 rounded-[2px]"
        style={{ backgroundColor: color }}
        aria-hidden="true"
      />
      <span className="truncate">{label}</span>
      {amountMl === undefined ? null : <span className="shrink-0">{amountMl}ml</span>}
    </span>
  );
}
