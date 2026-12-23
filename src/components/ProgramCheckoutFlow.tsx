import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  Check,
  CheckCircle2,
  CreditCard,
  Landmark,
  Loader2,
  Lock,
  ShieldCheck,
  Smartphone,
  XCircle,
} from 'lucide-react';
import { formatInr } from '../data/content';
import { getGstQuoteWithRate, useAdminConfig } from '../data/adminConfig';
import { isRecurringProgram } from '../utils/schedule';
import { SheetPortal } from './SheetPortal';
import type { PlatformStyle, ProgramItem, UserProfile } from '../types';

type FlowStep = 'details' | 'checkout' | 'processing' | 'success' | 'failed';
type PaymentMethod = 'upi' | 'card' | 'netbanking';
type DemoOutcome = 'success' | 'failed';

interface PaymentRecord {
  refId: string;
  timestamp: string;
  methodLabel: string;
  slotLabel: string;
  base: number;
  gst: number;
  total: number;
  gstPercent: number;
  failureReason?: string;
}

interface ProgramCheckoutFlowProps {
  program: ProgramItem;
  programVisual: string;
  profile: UserProfile;
  platform: PlatformStyle;
  isEnrolled: boolean;
  completedStepIds: string[];
  initialSlot: string;
  onClose: () => void;
  onEnroll: (programId: string, slotLabel: string) => void;
  onUnenroll: (programId: string) => void;
  onToggleTimelineStep: (programId: string, stepId: string) => void;
}

const DEMO_BANKS = ['HDFC Bank', 'ICICI Bank', 'State Bank of India', 'Axis Bank'];

function formatTimestamp(date: Date): string {
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getMethodLabel(
  method: PaymentMethod,
  upiId: string,
  bank: string
): string {
  if (method === 'upi') {
    const clean = upiId.trim();
    return clean ? `UPI (${clean})` : 'UPI (Demo)';
  }
  if (method === 'card') {
    return 'Card ending 4242 (Demo)';
  }
  return `Netbanking · ${bank}`;
}

export function ProgramCheckoutFlow({
  program,
  programVisual,
  profile,
  platform,
  isEnrolled,
  completedStepIds,
  initialSlot,
  onClose,
  onEnroll,
  onUnenroll,
  onToggleTimelineStep,
}: ProgramCheckoutFlowProps) {
  const { config } = useAdminConfig();
  const quote = getGstQuoteWithRate(program.basePriceInr, config.gstRate);
  const gstPercent = Math.round(config.gstRate * 100);
  const recurring = isRecurringProgram(program);
  const stageLabel = config.stageMeta[profile.stage].shortLabel;
  const btnRadius = platform === 'ios' ? 'rounded-2xl' : 'rounded-full';
  const timelineSteps = program.timeline || [];
  const validDoneIds = completedStepIds.filter((id) =>
    timelineSteps.some((s) => s.id === id)
  );
  const completedCount = validDoneIds.length;
  const totalSteps = timelineSteps.length;
  const progressPct =
    totalSteps > 0 ? Math.round((completedCount / totalSteps) * 100) : 0;
  const nextStep = timelineSteps.find((s) => !validDoneIds.includes(s.id));

  const [flowStep, setFlowStep] = useState<FlowStep>('details');
  const [selectedSlot, setSelectedSlot] = useState<string>(initialSlot);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [upiId, setUpiId] = useState<string>('');
  const [selectedBank, setSelectedBank] = useState<string>(DEMO_BANKS[0]);
  const [demoOutcome, setDemoOutcome] = useState<DemoOutcome>('success');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [lastPayment, setLastPayment] = useState<PaymentRecord | null>(null);
  const [detailsScrolled, setDetailsScrolled] = useState(false);
  const [timelineFilter, setTimelineFilter] = useState<'all' | 'upcoming' | 'done'>('all');

  const timerRef = useRef<number | null>(null);
  const timelineSectionRef = useRef<HTMLElement | null>(null);

  const visibleTimelineSteps = timelineSteps.filter((step) => {
    const done = validDoneIds.includes(step.id);
    if (timelineFilter === 'done') return done;
    if (timelineFilter === 'upcoming') return !done;
    return true;
  });

  useEffect(() => {
    setSelectedSlot(initialSlot);
    setFlowStep('details');
    setConfirmCancel(false);
    setLastPayment(null);
    setDetailsScrolled(false);
    setTimelineFilter('all');
    // Only reset when opening a different program; enrolling updates initialSlot
    // and must not kick the user off the payment success screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [program.id]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const clearPendingTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const handleClose = () => {
    clearPendingTimer();
    onClose();
  };

  const handlePayNow = () => {
    clearPendingTimer();
    setFlowStep('processing');
    const methodLabel = getMethodLabel(paymentMethod, upiId, selectedBank);
    const refId = `EP-${Date.now().toString().slice(-6)}`;
    const timestamp = formatTimestamp(new Date());

    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      if (demoOutcome === 'success') {
        setLastPayment({
          refId,
          timestamp,
          methodLabel,
          slotLabel: selectedSlot,
          base: quote.base,
          gst: quote.gst,
          total: quote.total,
          gstPercent,
        });
        onEnroll(program.id, selectedSlot);
        setFlowStep('success');
      } else {
        setLastPayment({
          refId,
          timestamp,
          methodLabel,
          slotLabel: selectedSlot,
          base: quote.base,
          gst: quote.gst,
          total: quote.total,
          gstPercent,
          failureReason:
            paymentMethod === 'upi'
              ? 'UPI request was declined or timed out at the demo bank gateway. No money was debited.'
              : paymentMethod === 'card'
                ? 'Card authorization was declined by the demo issuer. No money was debited.'
                : 'Netbanking session could not be verified. No money was debited.',
        });
        setFlowStep('failed');
      }
    }, 650);
  };

  return (
    <SheetPortal>
      <div className="absolute inset-0 z-50 bg-[#FAF7FB] flex flex-col animate-fade-in">
        {/* ==================== STEP 1: FULL-SCREEN PROGRAM DETAILS ==================== */}
        {flowStep === 'details' && (
          <div className="relative flex-1 flex flex-col min-h-0">
            {/* Floating top bar overlaid directly on hero image (and status bar safe area) */}
            <header
              className={`absolute top-0 left-0 right-0 z-20 pt-[env(safe-area-inset-top)] transition-colors duration-200 ${
                detailsScrolled
                  ? 'bg-[#241729]/92 backdrop-blur-md shadow-sm'
                  : 'bg-transparent'
              }`}
            >
              <div className="h-[54px] px-2 flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Back to programs"
                  className="min-h-[44px] px-2.5 rounded-full flex items-center gap-1.5 text-white hover:bg-white/15 active:bg-white/20 transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5 shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]" />
                  <span
                    className={`text-[15px] font-medium tracking-[-0.01em] truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] ${
                      detailsScrolled ? 'font-serif text-[17px]' : ''
                    }`}
                  >
                    {detailsScrolled ? program.title : 'Programs'}
                  </span>
                </button>
              </div>
            </header>

            <div
              className="flex-1 overflow-y-auto"
              onScroll={(e) => {
                const top = e.currentTarget.scrollTop;
                setDetailsScrolled(top > 160);
              }}
            >
              {/* Edge-to-edge hero covering the very top / status bar */}
              <div className="relative w-full h-[284px] overflow-hidden bg-[#2D1D33]">
                <img
                  src={programVisual}
                  alt={program.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                {/* Top dim black overlay for status bar + overlaid back icon & text contrast */}
                <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/70 via-black/35 to-transparent" />
                {/* Bottom scrim for duration, stage & program title */}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#241729]/90 via-[#241729]/30 to-transparent" />
                <div className="absolute bottom-4 left-5 right-5 text-white space-y-1.5">
                  <div className="flex items-center gap-2 text-[11.5px] font-medium text-white/85">
                    <span>{program.durationText}</span>
                    <span>·</span>
                    <span>Fits {stageLabel}</span>
                    {isEnrolled && (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 text-[#C5E4D6]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Active
                        </span>
                      </>
                    )}
                  </div>
                  <h1 className="font-serif text-[26px] leading-[1.15] text-white">
                    {program.title}
                  </h1>
                </div>
              </div>

              <div className="px-5 py-5 space-y-6">
                <p className="text-[14.5px] leading-[1.6] text-[#4F4554]">
                  {program.summary}
                </p>

                {/* Program Timeline & Progress Checklist (visible only after payment) */}
                {totalSteps > 0 && isEnrolled && (
                  <section
                    ref={timelineSectionRef}
                    className="space-y-3 scroll-mt-16"
                  >
                    {/* Progress summary card */}
                    <div className="bg-white border border-[#DCE7E1] rounded-2xl p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h2 className="text-[14px] font-semibold text-[#2D2630]">
                            Your program timeline
                          </h2>
                          <p className="text-[12.5px] text-[#5F5466] mt-0.5 truncate">
                            {nextStep
                              ? `Up next: ${nextStep.dayLabel} · ${nextStep.title}`
                              : 'All milestones completed — lovely pace!'}
                          </p>
                        </div>
                        <span className="text-[15px] font-semibold text-[#446B5C] tabular-nums shrink-0">
                          {progressPct}%
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <div
                          className="h-2.5 w-full rounded-full bg-[#EDF3F0] overflow-hidden"
                          role="progressbar"
                          aria-valuenow={progressPct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label="Program progress"
                        >
                          <div
                            className="h-full rounded-full bg-[#446B5C] transition-all duration-300"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11.5px] text-[#6B5F72] tabular-nums">
                          <span>
                            {completedCount} of {totalSteps} steps done
                          </span>
                          <span>
                            {totalSteps - completedCount} upcoming
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Filter toggle */}
                    <div className="flex items-center gap-1.5">
                      {(
                        [
                          { id: 'all', label: `All (${totalSteps})` },
                          { id: 'upcoming', label: `Up next (${totalSteps - completedCount})` },
                          { id: 'done', label: `Done (${completedCount})` },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setTimelineFilter(tab.id)}
                          className={`min-h-[34px] px-3 rounded-full text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                            timelineFilter === tab.id
                              ? 'bg-[#6E4378] text-white'
                              : 'bg-white border border-[#EAE1EE] text-[#5F5466]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {/* Vertical interactive checklist */}
                    <div className="bg-white border border-[#EAE1EE] rounded-2xl p-4">
                      {visibleTimelineSteps.length === 0 ? (
                        <p className="text-[13px] text-[#6B5F72] py-2 text-center">
                          {timelineFilter === 'done'
                            ? 'Tap any milestone below once done to track your progress.'
                            : 'Everything in your timeline is checked off!'}
                        </p>
                      ) : (
                        <ol className="space-y-0">
                          {visibleTimelineSteps.map((step, idx) => {
                            const done = validDoneIds.includes(step.id);
                            const isNext = !done && nextStep?.id === step.id;
                            const isLast = idx === visibleTimelineSteps.length - 1;
                            return (
                              <li key={step.id} className="relative flex items-stretch gap-3">
                                {/* Vertical rail + interactive check circle */}
                                <div className="flex flex-col items-center shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => onToggleTimelineStep(program.id, step.id)}
                                    aria-label={
                                      done
                                        ? `Mark ${step.title} as not done`
                                        : `Mark ${step.title} as done`
                                    }
                                    aria-pressed={done}
                                    className={`w-7 h-7 mt-0.5 rounded-full border-2 flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                                      done
                                        ? 'bg-[#446B5C] border-[#446B5C] text-white'
                                        : isNext
                                          ? 'bg-[#F3EDF5] border-[#6E4378] text-transparent hover:border-[#5A3563]'
                                          : 'bg-white border-[#D3C7D9] text-transparent hover:border-[#6E4378]'
                                    }`}
                                  >
                                    <Check className="w-3.5 h-3.5 stroke-[2.6]" />
                                  </button>
                                  {!isLast && (
                                    <span
                                      className={`w-[2px] flex-1 my-1 rounded-full ${
                                        done ? 'bg-[#446B5C]/45' : 'bg-[#EAE1EE]'
                                      }`}
                                    />
                                  )}
                                </div>

                                {/* Step content button */}
                                <button
                                  type="button"
                                  onClick={() => onToggleTimelineStep(program.id, step.id)}
                                  className={`flex-1 min-w-0 text-left rounded-xl px-3 py-2 -mt-1.5 transition-colors cursor-pointer ${
                                    isLast ? 'mb-0' : 'mb-3'
                                  } ${
                                    isNext
                                      ? 'bg-[#F7F2FA]'
                                      : done
                                        ? 'hover:bg-[#F4F8F5]'
                                        : 'hover:bg-[#FAF7FB]'
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2 text-[11.5px] font-medium">
                                    <span
                                      className={
                                        done
                                          ? 'text-[#446B5C]'
                                          : isNext
                                            ? 'text-[#6E4378]'
                                            : 'text-[#7D7184]'
                                      }
                                    >
                                      {step.dayLabel}
                                      {step.phase ? ` · ${step.phase}` : ''}
                                    </span>
                                    <span
                                      className={
                                        done
                                          ? 'text-[#446B5C]'
                                          : isNext
                                            ? 'text-[#6E4378]'
                                            : 'text-[#9A8FA1]'
                                      }
                                    >
                                      {done ? 'Done' : isNext ? 'Up next' : 'Upcoming'}
                                    </span>
                                  </div>
                                  <p
                                    className={`text-[13.5px] font-medium leading-[1.35] mt-0.5 ${
                                      done
                                        ? 'text-[#6B7A72] line-through decoration-[#446B5C]/50'
                                        : 'text-[#2D2630]'
                                    }`}
                                  >
                                    {step.title}
                                  </p>
                                  <p className="text-[12.5px] leading-[1.45] text-[#6B5F72] mt-0.5">
                                    {step.description}
                                  </p>
                                </button>
                              </li>
                            );
                          })}
                        </ol>
                      )}
                    </div>
                  </section>
                )}

                {/* Locked timeline teaser before payment */}
                {totalSteps > 0 && !isEnrolled && (
                  <section className="bg-white border border-dashed border-[#D8CAE0] rounded-2xl p-4 flex items-start gap-3">
                    <span className="w-9 h-9 rounded-xl bg-[#F3EDF5] flex items-center justify-center text-[#6E4378] shrink-0">
                      <Lock className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 space-y-0.5">
                      <h2 className="text-[13.5px] font-semibold text-[#2D2630]">
                        Day-by-day checklist unlocks after enrollment
                      </h2>
                      <p className="text-[12.5px] leading-[1.45] text-[#6B5F72]">
                        Once enrolled, you&apos;ll get a {totalSteps}-step interactive timeline to check off what you&apos;ve done and see what&apos;s coming next.
                      </p>
                    </div>
                  </section>
                )}

                {/* What's included */}
                <section className="space-y-2.5">
                  <h2 className="text-[13.5px] font-semibold text-[#2D2630]">
                    What is included
                  </h2>
                  <ul className="space-y-2.5">
                    {program.includes.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2.5 text-[13.5px] leading-[1.45] text-[#4F4554]"
                      >
                        <Check className="w-4 h-4 text-[#446B5C] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                {/* Weekly schedule */}
                <section className="space-y-2.5">
                  <h2 className="text-[13.5px] font-semibold text-[#2D2630]">
                    Weekly schedule
                  </h2>
                  <div className="bg-white border border-[#EAE1EE] rounded-2xl divide-y divide-[#F4EEF7]">
                    {program.weeklyRhythm.map((row) => (
                      <div
                        key={row.day}
                        className="px-4 py-3 flex items-center justify-between gap-3 text-[13.5px]"
                      >
                        <span className="font-medium text-[#6E4378] w-16 shrink-0">
                          {row.day}
                        </span>
                        <span className="text-[#4F4554] text-right">
                          {row.focus}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Preferred batch slot / follow-up window */}
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[13.5px] font-semibold text-[#2D2630]">
                      {recurring
                        ? 'Preferred session slot'
                        : 'Preferred follow-up window'}
                    </h2>
                    <span className="text-[11.5px] text-[#7D7184] inline-flex items-center gap-1">
                      <CalendarClock className="w-3.5 h-3.5" />
                      IST
                    </span>
                  </div>
                  <div className="space-y-2">
                    {config.batchSlots.map((slot) => {
                      const active = selectedSlot === slot.label;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => setSelectedSlot(slot.label)}
                          className={`w-full min-h-[48px] px-4 rounded-xl border flex items-center justify-between text-[13.5px] font-medium cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#F3EDF5] border-[#6E4378] text-[#4A2B52]'
                              : 'bg-white border-[#EAE1EE] text-[#4F4554] hover:bg-[#FCFBFD]'
                          }`}
                        >
                          <span>{slot.label}</span>
                          <span
                            className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                              active
                                ? 'bg-[#6E4378] border-[#6E4378] text-white'
                                : 'border-[#CFC3D5]'
                            }`}
                          >
                            {active && <Check className="w-3 h-3" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Fee breakdown */}
                <section className="bg-[#F3EDF5] rounded-2xl p-4 space-y-2">
                  <h2 className="text-[13px] font-semibold text-[#2D2630] mb-1">
                    Fee breakdown
                  </h2>
                  <div className="flex justify-between text-[13.5px] text-[#554A5C] tabular-nums">
                    <span>Program fee ({program.billingLabel})</span>
                    <span>{formatInr(quote.base)}</span>
                  </div>
                  <div className="flex justify-between text-[13.5px] text-[#554A5C] tabular-nums">
                    <span>GST ({gstPercent}%)</span>
                    <span>{formatInr(quote.gst)}</span>
                  </div>
                  <div className="pt-2 border-t border-[#E0D4E6] flex justify-between text-[15px] font-semibold text-[#2D2630] tabular-nums">
                    <span>Total payable</span>
                    <span>{formatInr(quote.total)}</span>
                  </div>
                </section>

                {/* Safety line */}
                <div className="flex items-start gap-2.5 text-[12px] leading-[1.55] text-[#6B5F72] pb-2">
                  <ShieldCheck className="w-4 h-4 text-[#6E4378] shrink-0 mt-0.5" />
                  <p>{program.safetyLine}</p>
                </div>

                {/* Cancel demo enrollment inside scrollable body if enrolled */}
                {isEnrolled && (
                  <div className="pt-1 pb-2">
                    {confirmCancel ? (
                      <div className="bg-[#F9ECED] border border-[#E8C5CA] rounded-2xl p-3.5 space-y-2.5">
                        <p className="text-[12.5px] leading-[1.45] text-[#6A1F2E]">
                          Remove this demo enrollment from your account? Your daily logs stay safe.
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onUnenroll(program.id);
                              handleClose();
                            }}
                            className={`flex-1 min-h-[42px] bg-[#8E2A3C] text-white text-[13px] font-medium cursor-pointer ${btnRadius}`}
                          >
                            Yes, cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmCancel(false)}
                            className={`flex-1 min-h-[42px] bg-white border border-[#E8C5CA] text-[#4F4554] text-[13px] font-medium cursor-pointer ${btnRadius}`}
                          >
                            Keep plan
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmCancel(true)}
                        className="w-full min-h-[44px] text-[13px] font-medium text-[#8E2A3C] hover:underline cursor-pointer"
                      >
                        Cancel demo enrollment
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Sticky bottom CTA */}
            <footer className="shrink-0 bg-white border-t border-[#EAE1EE] px-4 py-3 flex items-center justify-between gap-3">
              {isEnrolled ? (
                <button
                  type="button"
                  onClick={() => {
                    onEnroll(program.id, selectedSlot);
                    handleClose();
                  }}
                  className={`w-full min-h-[48px] bg-[#446B5C] hover:bg-[#36574A] text-white text-[14.5px] font-medium transition-colors cursor-pointer ${btnRadius}`}
                >
                  {recurring
                    ? 'Update batch slot on Home'
                    : 'Update follow-up window'}
                </button>
              ) : (
                <>
                  <div className="tabular-nums shrink-0">
                    <p className="text-[17px] font-semibold text-[#2D2630] leading-tight">
                      {formatInr(quote.total)}
                    </p>
                    <p className="text-[11px] text-[#7D7184]">
                      Incl. {gstPercent}% GST
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFlowStep('checkout')}
                    className={`flex-1 min-h-[48px] bg-[#6E4378] hover:bg-[#5A3563] text-white text-[14.5px] font-medium transition-colors cursor-pointer ${btnRadius}`}
                  >
                    Continue to checkout
                  </button>
                </>
              )}
            </footer>
          </div>
        )}

        {/* ==================== STEP 2: FULL-SCREEN CHECKOUT ==================== */}
        {flowStep === 'checkout' && (
          <>
            <header className="h-[52px] shrink-0 bg-[#FAF7FB]/95 backdrop-blur-sm border-b border-[#EFE7F3] px-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setFlowStep('details')}
                  aria-label="Back to program details"
                  className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-[#2D2630] hover:bg-[#F1E8F5] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h1 className="font-serif text-[18px] text-[#2D2630] truncate">
                  Checkout
                </h1>
              </div>
              <span className="pr-3 inline-flex items-center gap-1 text-[11.5px] font-medium text-[#6B5F72] shrink-0">
                <Lock className="w-3.5 h-3.5 text-[#446B5C]" />
                Demo
              </span>
            </header>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
              {/* Order summary */}
              <section className="bg-white border border-[#EAE1EE] rounded-2xl p-3.5 flex items-center gap-3">
                <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-[#F4EEF6]">
                  <img
                    src={programVisual}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-[11px] font-medium text-[#6E4378]">
                    {program.durationText} · {program.billingLabel}
                  </p>
                  <h2 className="font-serif text-[16.5px] leading-tight text-[#2D2630] truncate">
                    {program.title}
                  </h2>
                  <p className="text-[12px] text-[#6B5F72] truncate">
                    {selectedSlot}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFlowStep('details')}
                  className="min-h-[36px] px-2 text-[12px] font-medium text-[#6E4378] hover:underline shrink-0 cursor-pointer"
                >
                  Change
                </button>
              </section>

              {/* Billing member info */}
              <section className="bg-white border border-[#EAE1EE] rounded-2xl px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11.5px] text-[#7D7184]">Billing for</p>
                  <p className="text-[13.5px] font-medium text-[#2D2630] truncate">
                    {profile.name}
                    {profile.phone ? ` · ${profile.phone}` : ''}
                  </p>
                </div>
                <span className="text-[11.5px] text-[#6B5F72] shrink-0">
                  {stageLabel}
                </span>
              </section>

              {/* Payment method selector */}
              <section className="space-y-2.5">
                <h2 className="text-[13.5px] font-semibold text-[#2D2630] px-0.5">
                  Payment method
                </h2>

                <div className="space-y-2">
                  {/* UPI */}
                  <div
                    className={`rounded-2xl border transition-colors ${
                      paymentMethod === 'upi'
                        ? 'bg-white border-[#6E4378]'
                        : 'bg-white border-[#EAE1EE]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('upi')}
                      className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 cursor-pointer text-left"
                    >
                      <span className="flex items-center gap-3">
                        <span className="w-9 h-9 rounded-xl bg-[#F3EDF5] flex items-center justify-center text-[#6E4378]">
                          <Smartphone className="w-4 h-4" />
                        </span>
                        <span>
                          <span className="block text-[13.5px] font-medium text-[#2D2630]">
                            UPI
                          </span>
                          <span className="block text-[11.5px] text-[#7D7184]">
                            GPay, PhonePe, Paytm or UPI ID
                          </span>
                        </span>
                      </span>
                      <span
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                          paymentMethod === 'upi'
                            ? 'bg-[#6E4378] border-[#6E4378] text-white'
                            : 'border-[#CFC3D5]'
                        }`}
                      >
                        {paymentMethod === 'upi' && <Check className="w-3 h-3" />}
                      </span>
                    </button>
                    {paymentMethod === 'upi' && (
                      <div className="px-4 pb-3.5 pt-0.5">
                        <label
                          htmlFor="demo-upi-id"
                          className="block text-[11.5px] text-[#6B5F72] mb-1.5"
                        >
                          UPI ID (optional for demo)
                        </label>
                        <input
                          id="demo-upi-id"
                          type="text"
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          placeholder="yourname@upi"
                          className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF7FB] border border-[#E2D8E8] text-[13.5px] text-[#2D2630] placeholder:text-[#9C8FA3] focus:outline-none focus:border-[#6E4378]"
                        />
                      </div>
                    )}
                  </div>

                  {/* Card */}
                  <div
                    className={`rounded-2xl border transition-colors ${
                      paymentMethod === 'card'
                        ? 'bg-white border-[#6E4378]'
                        : 'bg-white border-[#EAE1EE]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('card')}
                      className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 cursor-pointer text-left"
                    >
                      <span className="flex items-center gap-3">
                        <span className="w-9 h-9 rounded-xl bg-[#F3EDF5] flex items-center justify-center text-[#6E4378]">
                          <CreditCard className="w-4 h-4" />
                        </span>
                        <span>
                          <span className="block text-[13.5px] font-medium text-[#2D2630]">
                            Credit or debit card
                          </span>
                          <span className="block text-[11.5px] text-[#7D7184]">
                            Visa, Mastercard or RuPay
                          </span>
                        </span>
                      </span>
                      <span
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                          paymentMethod === 'card'
                            ? 'bg-[#6E4378] border-[#6E4378] text-white'
                            : 'border-[#CFC3D5]'
                        }`}
                      >
                        {paymentMethod === 'card' && <Check className="w-3 h-3" />}
                      </span>
                    </button>
                    {paymentMethod === 'card' && (
                      <div className="px-4 pb-3.5 pt-0.5">
                        <div className="px-3.5 py-2.5 rounded-xl bg-[#FAF7FB] border border-[#E2D8E8] flex items-center justify-between text-[13px] text-[#4F4554] tabular-nums">
                          <span>•••• •••• •••• 4242</span>
                          <span className="text-[11.5px] text-[#7D7184]">
                            Demo card
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Netbanking */}
                  <div
                    className={`rounded-2xl border transition-colors ${
                      paymentMethod === 'netbanking'
                        ? 'bg-white border-[#6E4378]'
                        : 'bg-white border-[#EAE1EE]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('netbanking')}
                      className="w-full min-h-[54px] px-4 flex items-center justify-between gap-3 cursor-pointer text-left"
                    >
                      <span className="flex items-center gap-3">
                        <span className="w-9 h-9 rounded-xl bg-[#F3EDF5] flex items-center justify-center text-[#6E4378]">
                          <Landmark className="w-4 h-4" />
                        </span>
                        <span>
                          <span className="block text-[13.5px] font-medium text-[#2D2630]">
                            Netbanking
                          </span>
                          <span className="block text-[11.5px] text-[#7D7184]">
                            Major Indian banks
                          </span>
                        </span>
                      </span>
                      <span
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                          paymentMethod === 'netbanking'
                            ? 'bg-[#6E4378] border-[#6E4378] text-white'
                            : 'border-[#CFC3D5]'
                        }`}
                      >
                        {paymentMethod === 'netbanking' && (
                          <Check className="w-3 h-3" />
                        )}
                      </span>
                    </button>
                    {paymentMethod === 'netbanking' && (
                      <div className="px-4 pb-3.5 pt-0.5 grid grid-cols-2 gap-2">
                        {DEMO_BANKS.map((bank) => {
                          const active = selectedBank === bank;
                          return (
                            <button
                              key={bank}
                              type="button"
                              onClick={() => setSelectedBank(bank)}
                              className={`min-h-[40px] px-3 rounded-xl border text-[12px] font-medium cursor-pointer transition-colors ${
                                active
                                  ? 'bg-[#F3EDF5] border-[#6E4378] text-[#4A2B52]'
                                  : 'bg-[#FAF7FB] border-[#E2D8E8] text-[#4F4554]'
                              }`}
                            >
                              {bank}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* Demo outcome selector */}
              <section className="bg-[#F3EDF5] rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[12.5px] font-semibold text-[#2D2630]">
                    Demo payment outcome
                  </h2>
                  <span className="text-[11px] text-[#6B5F72]">
                    No real charge
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDemoOutcome('success')}
                    className={`min-h-[42px] px-3 rounded-xl border text-[12.5px] font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      demoOutcome === 'success'
                        ? 'bg-white border-[#446B5C] text-[#2F5244]'
                        : 'bg-transparent border-[#DDD2E3] text-[#5F5466]'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Simulate success</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDemoOutcome('failed')}
                    className={`min-h-[42px] px-3 rounded-xl border text-[12.5px] font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      demoOutcome === 'failed'
                        ? 'bg-white border-[#8E2A3C] text-[#8E2A3C]'
                        : 'bg-transparent border-[#DDD2E3] text-[#5F5466]'
                    }`}
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Simulate failed</span>
                  </button>
                </div>
              </section>

              {/* Price details */}
              <section className="bg-white border border-[#EAE1EE] rounded-2xl p-4 space-y-2">
                <h2 className="text-[13px] font-semibold text-[#2D2630] mb-1">
                  Price details
                </h2>
                <div className="flex justify-between text-[13.5px] text-[#554A5C] tabular-nums">
                  <span>Program fee ({program.billingLabel})</span>
                  <span>{formatInr(quote.base)}</span>
                </div>
                <div className="flex justify-between text-[13.5px] text-[#554A5C] tabular-nums">
                  <span>GST ({gstPercent}%)</span>
                  <span>{formatInr(quote.gst)}</span>
                </div>
                <div className="pt-2 border-t border-[#EFE7F3] flex justify-between text-[15px] font-semibold text-[#2D2630] tabular-nums">
                  <span>Total payable</span>
                  <span>{formatInr(quote.total)}</span>
                </div>
              </section>

              <p className="text-[11.5px] leading-[1.5] text-[#7D7184] px-1 pb-2">
                Demo checkout only — no real payment is processed and no card or bank details are stored.
              </p>
            </div>

            <footer className="shrink-0 bg-white border-t border-[#EAE1EE] px-4 py-3">
              <button
                type="button"
                onClick={handlePayNow}
                className={`w-full min-h-[48px] bg-[#6E4378] hover:bg-[#5A3563] text-white text-[14.5px] font-medium tabular-nums transition-colors cursor-pointer ${btnRadius}`}
              >
                Pay {formatInr(quote.total)}
              </button>
            </footer>
          </>
        )}

        {/* ==================== PROCESSING ==================== */}
        {flowStep === 'processing' && (
          <div className="flex-1 flex flex-col items-center justify-center px-8 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-[#F3EDF5] flex items-center justify-center text-[#6E4378]">
              <Loader2 className="w-7 h-7 animate-spin" />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-serif text-[23px] text-[#2D2630]">
                Confirming demo payment
              </h1>
              <p className="text-[13.5px] text-[#6B5F72] tabular-nums">
                {formatInr(quote.total)} · {getMethodLabel(paymentMethod, upiId, selectedBank)}
              </p>
            </div>
            <p className="text-[12px] text-[#8E8295]">
              Please stay on this screen for a moment.
            </p>
          </div>
        )}

        {/* ==================== STEP 3A: PAYMENT SUCCESS ==================== */}
        {flowStep === 'success' && lastPayment && (
          <>
            <div className="flex-1 overflow-y-auto px-5 py-10 flex flex-col justify-center">
              <div className="text-center space-y-3 mb-7">
                <div className="w-16 h-16 rounded-full bg-[#EBF2EE] flex items-center justify-center mx-auto text-[#446B5C]">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <p className="text-[12.5px] font-semibold text-[#446B5C] tracking-wide">
                  Payment successful
                </p>
                <h1 className="font-serif text-[28px] leading-[1.15] text-[#2D2630]">
                  You&apos;re enrolled
                </h1>
                <p className="text-[13.5px] leading-[1.55] text-[#5F5466] max-w-[300px] mx-auto">
                  {recurring
                    ? 'Your next scheduled session will now appear right on your Home screen.'
                    : 'Your custom meal chart milestones are ready inside You → My active programs.'}
                </p>
              </div>

              <section className="bg-white border border-[#DCE7E1] rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#EEF3F0]">
                  <span className="text-[12px] text-[#6B5F72]">Reference ID</span>
                  <span className="text-[13px] font-semibold text-[#2D2630] tabular-nums">
                    {lastPayment.refId}
                  </span>
                </div>
                <div className="space-y-2 text-[13px]">
                  <div className="flex justify-between gap-3">
                    <span className="text-[#7D7184] shrink-0">Program</span>
                    <span className="text-[#2D2630] font-medium text-right">
                      {program.title}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-[#7D7184] shrink-0">
                      {recurring ? 'Session slot' : 'Follow-up'}
                    </span>
                    <span className="text-[#2D2630] text-right">
                      {lastPayment.slotLabel}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-[#7D7184] shrink-0">Method</span>
                    <span className="text-[#2D2630] text-right">
                      {lastPayment.methodLabel}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-[#7D7184] shrink-0">Date &amp; time</span>
                    <span className="text-[#2D2630] text-right tabular-nums">
                      {lastPayment.timestamp}
                    </span>
                  </div>
                </div>
                <div className="pt-2.5 border-t border-[#EEF3F0] space-y-1.5 text-[13px] tabular-nums">
                  <div className="flex justify-between text-[#6B5F72]">
                    <span>Base fee</span>
                    <span>{formatInr(lastPayment.base)}</span>
                  </div>
                  <div className="flex justify-between text-[#6B5F72]">
                    <span>GST ({lastPayment.gstPercent}%)</span>
                    <span>{formatInr(lastPayment.gst)}</span>
                  </div>
                  <div className="flex justify-between text-[15px] font-semibold text-[#2D2630] pt-1">
                    <span>Amount paid (demo)</span>
                    <span>{formatInr(lastPayment.total)}</span>
                  </div>
                </div>
              </section>
            </div>

            <footer className="shrink-0 bg-white border-t border-[#EAE1EE] px-4 py-3 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setFlowStep('details');
                  window.setTimeout(() => {
                    timelineSectionRef.current?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'start',
                    });
                  }, 120);
                }}
                className={`w-full min-h-[48px] bg-[#446B5C] hover:bg-[#36574A] text-white text-[14.5px] font-medium transition-colors cursor-pointer ${btnRadius}`}
              >
                Open my program timeline
              </button>
              <button
                type="button"
                onClick={handleClose}
                className={`w-full min-h-[44px] text-[#6E4378] text-[13.5px] font-medium hover:bg-[#F6F0F8] transition-colors cursor-pointer ${btnRadius}`}
              >
                Done · Back to programs
              </button>
            </footer>
          </>
        )}

        {/* ==================== STEP 3B: PAYMENT FAILED ==================== */}
        {flowStep === 'failed' && lastPayment && (
          <>
            <div className="flex-1 overflow-y-auto px-5 py-10 flex flex-col justify-center">
              <div className="text-center space-y-3 mb-7">
                <div className="w-16 h-16 rounded-full bg-[#F9ECED] flex items-center justify-center mx-auto text-[#8E2A3C]">
                  <XCircle className="w-8 h-8" />
                </div>
                <p className="text-[12.5px] font-semibold text-[#8E2A3C] tracking-wide">
                  Payment failed
                </p>
                <h1 className="font-serif text-[26px] leading-[1.18] text-[#2D2630]">
                  Couldn&apos;t complete payment
                </h1>
                <p className="text-[13.5px] leading-[1.55] text-[#5F5466] max-w-[310px] mx-auto">
                  {lastPayment.failureReason}
                </p>
              </div>

              <section className="bg-white border border-[#EBCED3] rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#F6E9EB]">
                  <span className="text-[12px] text-[#6B5F72]">Reference ID</span>
                  <span className="text-[13px] font-semibold text-[#2D2630] tabular-nums">
                    {lastPayment.refId}
                  </span>
                </div>
                <div className="space-y-2 text-[13px]">
                  <div className="flex justify-between gap-3">
                    <span className="text-[#7D7184] shrink-0">Status</span>
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#8E2A3C]">
                      <XCircle className="w-3.5 h-3.5" />
                      Failed (not enrolled)
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-[#7D7184] shrink-0">Program</span>
                    <span className="text-[#2D2630] font-medium text-right">
                      {program.title}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-[#7D7184] shrink-0">Attempted via</span>
                    <span className="text-[#2D2630] text-right">
                      {lastPayment.methodLabel}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-[#7D7184] shrink-0">Date &amp; time</span>
                    <span className="text-[#2D2630] text-right tabular-nums">
                      {lastPayment.timestamp}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 pt-2 border-t border-[#F6E9EB] tabular-nums">
                    <span className="text-[#7D7184]">Amount</span>
                    <span className="text-[#2D2630] font-semibold">
                      {formatInr(lastPayment.total)}
                    </span>
                  </div>
                </div>
              </section>
            </div>

            <footer className="shrink-0 bg-white border-t border-[#EAE1EE] px-4 py-3 space-y-2">
              <button
                type="button"
                onClick={() => setFlowStep('checkout')}
                className={`w-full min-h-[48px] bg-[#6E4378] hover:bg-[#5A3563] text-white text-[14.5px] font-medium transition-colors cursor-pointer ${btnRadius}`}
              >
                Try payment again
              </button>
              <button
                type="button"
                onClick={handleClose}
                className={`w-full min-h-[44px] text-[#5F5466] text-[13.5px] font-medium hover:bg-[#F6F0F8] transition-colors cursor-pointer ${btnRadius}`}
              >
                Back to programs
              </button>
            </footer>
          </>
        )}
      </div>
    </SheetPortal>
  );
}
