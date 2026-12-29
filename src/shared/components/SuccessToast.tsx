/** ライブリージョンは常に描画し、中身だけを差し替えて読み上げさせる */
export function SuccessToast({ message }: { message: string | null }) {
  return (
    <output aria-live="polite" className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2">
      {message ? (
        <span className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm whitespace-nowrap text-[#292524] shadow-xl">
          <span aria-hidden="true" className="font-medium text-[#0284C7]">
            ✓
          </span>
          {message}
        </span>
      ) : null}
    </output>
  );
}
