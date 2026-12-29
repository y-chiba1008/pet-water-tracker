import { useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { BowlRecordForm } from "@/features/bowl-records/components/BowlRecordForm";
import { BowlSelector } from "@/features/bowl-records/components/BowlSelector";
import {
  ExchangeActionDialog,
  type ExchangeActionTarget,
} from "@/features/bowl-records/components/ExchangeActionDialog";
import { PreviousRecordMenu } from "@/features/bowl-records/components/PreviousRecordMenu";
import { getPreviousRecordActions } from "@/features/bowl-records/domain/recordActions";
import {
  useActiveCycles,
  useLatestCompletedCycle,
} from "@/features/bowl-records/hooks/useActiveCycle";
import {
  useCompleteCycleAndStartNext,
  useInsertStartRecord,
  useUpdateEndRecord,
} from "@/features/bowl-records/hooks/useBowlRecordMutations";
import {
  BowlRecordConflictError,
  getBowlRecordSaveErrorMessage,
} from "@/features/bowl-records/lib/bowlRecordErrors";
import { dateTimeLocalToIso } from "@/shared/lib/dateTime";
import type {
  ActiveCycleFormValues,
  NoActiveCycleFormValues,
} from "@/features/bowl-records/lib/bowlRecordFormSchema";
import type { BowlFormState } from "@/features/bowl-records/types";
import { useBowls } from "@/features/bowls/hooks/useBowls";
import { AppShell } from "@/shared/components/AppShell";
import { useRestoreFocus } from "@/shared/hooks/useRestoreFocus";
import { FetchErrorMessage, LoadingMessage } from "@/shared/components/QueryStatusMessage";
import { SuccessToast } from "@/shared/components/SuccessToast";
import { useSuccessMessage } from "@/shared/hooks/useSuccessMessage";
import { Button } from "@/components/ui/button";

export function BowlRecordPage() {
  const {
    data: bowls = [],
    isLoading: bowlsLoading,
    isError: bowlsError,
    refetch: refetchBowls,
    isFetching: bowlsFetching,
  } = useBowls();
  const {
    data: activeCycles = [],
    isLoading: cyclesLoading,
    isError: cyclesError,
    refetch: refetchCycles,
    isFetching: cyclesFetching,
  } = useActiveCycles();

  const insertStart = useInsertStartRecord();
  const updateEnd = useUpdateEndRecord();
  const completeAndStart = useCompleteCycleAndStartNext();
  // 保存後の再取得でフォームが作り直され、フォーカスが失われるため、フォームの領域へ戻す
  const { ref: formAreaRef, requestRestore: restoreFocusToFormArea } =
    useRestoreFocus<HTMLDivElement>();

  const [selectedBowlId, setSelectedBowlId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useSuccessMessage();
  // 「前回の記録」のメニューで選んだ操作
  const [actionTarget, setActionTarget] = useState<ExchangeActionTarget | null>(null);
  // 修正や取り消しの後は、入力中のフォームを初期化する
  const [formVersion, setFormVersion] = useState(0);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);

  const activeCyclesByBowlId = useMemo(() => {
    const map = new Map(activeCycles.map((record) => [record.bowl_id, record] as const));
    return map;
  }, [activeCycles]);

  const effectiveBowlId =
    selectedBowlId && bowls.some((bowl) => bowl.id === selectedBowlId)
      ? selectedBowlId
      : (bowls[0]?.id ?? null);

  const activeCycle = effectiveBowlId ? (activeCyclesByBowlId.get(effectiveBowlId) ?? null) : null;

  // 前回時刻との前後の検証と、「前回の記録」の操作の出し分けに使う
  const {
    data: latestCompleted,
    isLoading: latestLoading,
    isError: latestError,
    refetch: refetchLatest,
    isFetching: latestFetching,
  } = useLatestCompletedCycle(effectiveBowlId);

  // 設置中の入力は前回の記録を使わないため、取得状況にかかわらず表示する
  const waitingForLatest = !activeCycle && latestLoading;
  const latestFailed = !activeCycle && latestError;
  const lastCompleted = latestCompleted ?? null;
  // 設置中で取り直し中や取得失敗の場合、手元の前回の記録は古いことがあるため、つながりは不明とする
  const isLatestStale = Boolean(activeCycle) && (latestFetching || latestError);
  const menuActions = getPreviousRecordActions(
    activeCycle,
    isLatestStale ? undefined : latestCompleted,
  );

  const previousRecordedAt = activeCycle
    ? activeCycle.start_time
    : (lastCompleted?.end_time ?? null);

  const formState: BowlFormState | null = effectiveBowlId
    ? activeCycle
      ? { mode: "active-cycle", current: activeCycle }
      : { mode: "no-active-cycle" }
    : null;

  const isSubmitting = insertStart.isPending || updateEnd.isPending || completeAndStart.isPending;

  const isLoading = bowlsLoading || cyclesLoading;
  const isError = bowlsError || cyclesError;

  function handleSaveError(error: unknown) {
    // 競合のときは最新の状態を読み直してフォームが作り直されるため、フォーカスをフォームの領域へ戻す
    if (error instanceof BowlRecordConflictError) {
      restoreFocusToFormArea();
    }
    setFormError(getBowlRecordSaveErrorMessage(error));
  }

  async function handleNoActiveCycleSubmit(values: NoActiveCycleFormValues) {
    if (!effectiveBowlId) {
      return;
    }

    setFormError(null);
    setSuccessMessage(null);

    try {
      await insertStart.mutateAsync({
        bowlId: effectiveBowlId,
        startTime: dateTimeLocalToIso(values.recordedAt),
        startAmountMl: values.startAmountMl,
      });
      restoreFocusToFormArea();
      setSuccessMessage("給水を開始しました。");
    } catch (error) {
      handleSaveError(error);
    }
  }

  async function handleActiveCycleSubmit(values: ActiveCycleFormValues) {
    if (!effectiveBowlId || !activeCycle) {
      return;
    }

    setFormError(null);
    setSuccessMessage(null);

    const recordedAtIso = dateTimeLocalToIso(values.recordedAt);

    try {
      if (values.startAmountMl === undefined) {
        await updateEnd.mutateAsync({
          id: activeCycle.id,
          expectedUpdatedAt: activeCycle.updated_at,
          endTime: recordedAtIso,
          endAmountMl: values.endAmountMl,
        });
        restoreFocusToFormArea();
        setSuccessMessage("給水を終了しました。");
        return;
      }

      await completeAndStart.mutateAsync({
        activeRecordId: activeCycle.id,
        expectedUpdatedAt: activeCycle.updated_at,
        endTime: recordedAtIso,
        endAmountMl: values.endAmountMl,
        startTime: recordedAtIso,
        startAmountMl: values.startAmountMl,
      });
      restoreFocusToFormArea();
      setSuccessMessage("水皿の交換を記録しました。");
    } catch (error) {
      handleSaveError(error);
    }
  }

  function finishAction(message: string) {
    setActionTarget(null);
    setFormError(null);
    setFormVersion((version) => version + 1);
    restoreFocusToFormArea();
    setSuccessMessage(message);
  }

  /** ダイアログを閉じた後は、開いたメニューのボタンへ戻す。無くなっていればフォームの領域へ戻す */
  function focusAfterDialog() {
    (menuTriggerRef.current ?? formAreaRef.current)?.focus();
  }

  return (
    <AppShell title="水皿交換">
      <div className="relative flex flex-col gap-4 pt-4">
        {isLoading ? <LoadingMessage /> : null}

        {isError ? (
          <FetchErrorMessage
            message="水皿記録データの取得に失敗しました。もう一度お試しください。"
            isRetrying={bowlsFetching || cyclesFetching}
            onRetry={() => {
              void refetchBowls();
              void refetchCycles();
            }}
          />
        ) : null}

        {!isLoading && !isError && bowls.length === 0 ? (
          <div className="rounded-xl bg-white p-6 text-center shadow-[0_2px_8px_-2px_rgba(120,113,108,0.06)]">
            <p className="font-heading text-base font-semibold text-[#292524]">
              水皿がまだありません
            </p>
            <p className="mt-1 text-sm text-[#78716C]">先に水皿管理から水皿を登録してください。</p>
            <Button
              type="button"
              asChild
              className="mt-4 h-12 rounded-full bg-[#0EA5E9] px-6 text-base font-semibold text-white shadow-[0_4px_14px_rgba(14,165,233,0.25)] hover:bg-[#0284C7]"
            >
              <Link to="/bowls">水皿管理へ</Link>
            </Button>
          </div>
        ) : null}

        {!isLoading && !isError && bowls.length > 0 && formState ? (
          <>
            <BowlSelector
              bowls={bowls}
              activeCyclesByBowlId={activeCyclesByBowlId}
              selectedBowlId={effectiveBowlId}
              onSelect={(bowlId) => {
                setSelectedBowlId(bowlId);
                setFormError(null);
                setSuccessMessage(null);
              }}
            />

            {/* フォーカスの復帰先なので、前回記録の取得状況にかかわらず常に残す */}
            <div ref={formAreaRef} tabIndex={-1} className="outline-none">
              {waitingForLatest ? <LoadingMessage /> : null}
              {!waitingForLatest && latestFailed ? (
                <FetchErrorMessage
                  message="前回の記録の取得に失敗しました。もう一度お試しください。"
                  isRetrying={latestFetching}
                  onRetry={() => {
                    void refetchLatest();
                  }}
                />
              ) : null}
              {!waitingForLatest && !latestFailed ? (
                <BowlRecordForm
                  formState={formState}
                  bowlKey={`${effectiveBowlId}:${formState.mode}:${activeCycle?.id ?? "none"}:${formVersion}`}
                  previousRecordedAt={previousRecordedAt}
                  isSubmitting={isSubmitting}
                  errorMessage={formError}
                  lastCompleted={lastCompleted}
                  statusMenu={
                    menuActions.length > 0 ? (
                      <PreviousRecordMenu
                        ref={menuTriggerRef}
                        actions={menuActions}
                        onSelect={(action) => {
                          // 取り消しの対象は、設置中の記録。終了の取り消しは、直前の終了済みの記録
                          const record = activeCycle ?? lastCompleted;
                          if (!record) return;
                          setFormError(null);
                          setSuccessMessage(null);
                          setActionTarget({ action, record });
                        }}
                      />
                    ) : null
                  }
                  onSubmitNoActiveCycle={handleNoActiveCycleSubmit}
                  onSubmitActiveCycle={handleActiveCycleSubmit}
                />
              ) : null}
            </div>
          </>
        ) : null}

        {/* フォームの中に置くと、ダイアログの送信がフォームにも伝わるため、外に置く */}
        {actionTarget ? (
          <ExchangeActionDialog
            target={actionTarget}
            onClose={() => setActionTarget(null)}
            onCloseAutoFocus={focusAfterDialog}
            onDone={finishAction}
          />
        ) : null}

        <SuccessToast message={successMessage} />
      </div>
    </AppShell>
  );
}
