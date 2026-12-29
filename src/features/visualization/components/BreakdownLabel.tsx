type BreakdownLabelProps = {
  color: string;
  label: string;
};

/** 内訳の色の印と名前。色だけに頼らず、必ず名前を並べる */
export function BreakdownLabel({ color, label }: BreakdownLabelProps) {
  return (
    <span className="inline-flex min-w-0 items-center gap-1.5">
      <span
        className="size-2 shrink-0 rounded-[2px]"
        style={{ backgroundColor: color }}
        aria-hidden="true"
      />
      <span className="truncate">{label}</span>
    </span>
  );
}
