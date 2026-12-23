import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { formatInr } from '../data/content';
import { getGstQuoteWithRate, useAdminConfig } from '../data/adminConfig';
import { buildOnDeviceInsight, rankPrograms } from '../utils/onDeviceAI';
import {
  getNextScheduledSession,
  isRecurringProgram,
} from '../utils/schedule';
import { ASSETS_3D } from './BrandArt';
import { ProgramCheckoutFlow } from './ProgramCheckoutFlow';
import type {
  DailyCheckIn,
  PlatformStyle,
  ProgramEnrollment,
  ProgramItem,
  UserProfile,
} from '../types';

type ProgramFilter = 'recommended' | 'all';

interface ProgramsTabProps {
  profile: UserProfile;
  platform: PlatformStyle;
  todayCheckIn: DailyCheckIn | null;
  checkIns: Record<string, DailyCheckIn>;
  enrolledProgramIds: string[];
  enrollments: Record<string, ProgramEnrollment>;
  focusedProgramId: string | null;
  onClearFocusedProgram: () => void;
  onEnroll: (programId: string, slotLabel: string) => void;
  onUnenroll: (programId: string) => void;
  onToggleTimelineStep: (programId: string, stepId: string) => void;
}

const FILTER_OPTIONS: Array<{ id: ProgramFilter; label: string }> = [
  { id: 'recommended', label: 'Best match' },
  { id: 'all', label: 'All for your stage' },
];

function getProgramVisual(program: ProgramItem): string {
  if (program.id === 'prog-diet' || program.id === 'prog-pcos') {
    return ASSETS_3D.recipeBowl;
  }
  if (program.id === 'prog-garbh' || program.id === 'prog-yoga') {
    return ASSETS_3D.calmMeditation;
  }
  return ASSETS_3D.stages;
}

export function ProgramsTab({
  profile,
  platform,
  todayCheckIn,
  checkIns,
  enrolledProgramIds,
  enrollments,
  focusedProgramId,
  onClearFocusedProgram,
  onEnroll,
  onUnenroll,
  onToggleTimelineStep,
}: ProgramsTabProps) {
  const {
    config,
    activePrograms,
    publishedRecipes,
    publishedArticles,
    publishedReels,
  } = useAdminConfig();
  const ranked = useMemo(
    () => rankPrograms(profile, todayCheckIn, activePrograms),
    [profile, todayCheckIn, activePrograms]
  );

  const insight = useMemo(
    () =>
      buildOnDeviceInsight(profile, todayCheckIn, checkIns, {
        recipes: publishedRecipes,
        articles: publishedArticles,
        reels: publishedReels,
        programs: activePrograms,
      }),
    [
      profile,
      todayCheckIn,
      checkIns,
      publishedRecipes,
      publishedArticles,
      publishedReels,
      activePrograms,
    ]
  );

  // Merge admin edits (pricing, stages, status, new programs) preserving local rank order
  const stagePrograms = useMemo(() => {
    const rankOrder = new Map(ranked.map((p, idx) => [p.id, idx]));
    return activePrograms
      .filter((p) => p.stages.includes(profile.stage))
      .sort(
        (a, b) =>
          (rankOrder.get(a.id) ?? 999) - (rankOrder.get(b.id) ?? 999)
      );
  }, [ranked, activePrograms, profile.stage]);

  const enrolledPrograms = useMemo(() => {
    const matched = config.programs.filter((p) => enrolledProgramIds.includes(p.id));
    return matched.sort((a, b) => {
      const aStage = a.stages.includes(profile.stage) ? 0 : 1;
      const bStage = b.stages.includes(profile.stage) ? 0 : 1;
      return aStage - bStage;
    });
  }, [config.programs, enrolledProgramIds, profile.stage]);

  const hasActivePrograms = enrolledPrograms.length > 0;

  const defaultSlotLabel = config.batchSlots[2]?.label || config.batchSlots[0]?.label || 'Evening · 5:30 PM';

  const [filter, setFilter] = useState<ProgramFilter>('recommended');
  const [showAllCatalog, setShowAllCatalog] = useState(false);
  const [activeProgram, setActiveProgram] = useState<ProgramItem | null>(() =>
    focusedProgramId
      ? config.programs.find((p) => p.id === focusedProgramId) || null
      : null
  );

  React.useEffect(() => {
    if (focusedProgramId) {
      const found = config.programs.find((p) => p.id === focusedProgramId);
      if (found) {
        setActiveProgram(found);
      } else {
        onClearFocusedProgram();
      }
    }
  }, [focusedProgramId, config.programs, onClearFocusedProgram]);

  const bestMatch = stagePrograms[0];
  const stageLabel = config.stageMeta[profile.stage].shortLabel;
  const gstPercent = Math.round(config.gstRate * 100);

  const displayedPrograms = useMemo(() => {
    if (filter === 'all') return stagePrograms;
    return stagePrograms.slice(1); // Best match is featured above
  }, [stagePrograms, filter]);

  const openProgram = (p: ProgramItem) => {
    setActiveProgram(p);
  };

  const closeFlow = () => {
    setActiveProgram(null);
    onClearFocusedProgram();
  };

  const showingActiveHome = hasActivePrograms && !showAllCatalog;

  return (
    <div className="px-4 pt-4 pb-6 space-y-5 relative">
      {showingActiveHome ? (
        <>
          {/* Compact subtitle row with top-right All programs CTA */}
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13px] text-[#5F5466] tabular-nums min-w-0">
              {enrolledPrograms.length}{' '}
              {enrolledPrograms.length === 1 ? 'active plan' : 'active plans'} · Tap for timeline
            </p>
            <button
              type="button"
              onClick={() => setShowAllCatalog(true)}
              className="min-h-[38px] px-3.5 rounded-full bg-white border border-[#DED4E4] hover:bg-[#FAF7FB] text-[#4A2B52] text-[12.5px] font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <span>All programs</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Active enrolled program cards */}
          <section className="space-y-3.5">
            {enrolledPrograms.map((program) => {
              const isCurrentStage = program.stages.includes(profile.stage);
              const recurring = isRecurringProgram(program);
              const enrollment = enrollments[program.id];
              const slotLabel = enrollment?.slotLabel || defaultSlotLabel;
              const next = getNextScheduledSession(
                [program.id],
                enrollments,
                profile.stage,
                config.programs,
                config.batchSlots
              );
              const steps = program.timeline || [];
              const completedIds = new Set(enrollment?.completedStepIds || []);
              const doneCount = steps.filter((s) => completedIds.has(s.id)).length;
              const pct =
                steps.length > 0 ? Math.round((doneCount / steps.length) * 100) : 0;
              const nextStep = steps.find((s) => !completedIds.has(s.id)) || null;

              return (
                <div
                  key={program.id}
                  className="bg-white border border-[#446B5C]/35 rounded-[24px] overflow-hidden shadow-[0_6px_20px_-14px_rgba(45,38,48,0.22)]"
                >
                  <div className="relative h-28 w-full overflow-hidden bg-[#2D1D33]">
                    <img
                      src={getProgramVisual(program)}
                      alt={program.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover opacity-90"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#241729]/85 via-[#241729]/30 to-transparent" />
                    <div className="absolute top-3 left-3.5 right-3.5 flex items-center justify-between gap-2 text-[11px] font-medium text-white">
                      <span
                        className={`px-2.5 py-1 rounded-full ${
                          isCurrentStage ? 'bg-[#446B5C]' : 'bg-[#8C6E42]'
                        }`}
                      >
                        {isCurrentStage ? 'Active plan' : 'Earlier stage plan'}
                      </span>
                      {next && (
                        <span className="inline-flex items-center gap-1 bg-black/40 backdrop-blur-sm px-2.5 py-1 rounded-full tabular-nums">
                          <CalendarClock className="w-3 h-3" />
                          <span>
                            {next.dayLabel} · {next.timeLabel}
                          </span>
                        </span>
                      )}
                    </div>
                    <h2 className="absolute bottom-2.5 left-3.5 right-3.5 font-serif text-[20px] leading-[1.18] text-white">
                      {program.title}
                    </h2>
                  </div>

                  <div className="p-4 space-y-3">
                    <p className="text-[12.5px] text-[#5F5466]">
                      {recurring
                        ? `Slot: ${slotLabel}`
                        : `Custom meal chart · Follow-up: ${slotLabel}`}
                    </p>

                    {steps.length > 0 && (
                      <div className="rounded-2xl bg-[#F6FAF8] border border-[#DCEAE3] p-3 space-y-2">
                        <div className="flex items-center justify-between text-[12px] tabular-nums">
                          <span className="font-medium text-[#2B493E]">
                            Program checklist
                          </span>
                          <span className="font-semibold text-[#446B5C]">
                            {doneCount}/{steps.length} done ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-[#DCEAE3] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#446B5C] transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        {nextStep ? (
                          <p className="text-[12px] text-[#455A52] leading-[1.4]">
                            <span className="font-medium text-[#2B493E]">
                              Up next ({nextStep.dayLabel}):
                            </span>{' '}
                            {nextStep.title}
                          </p>
                        ) : (
                          <p className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#2B493E]">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#446B5C]" />
                            <span>All timeline steps completed</span>
                          </p>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => openProgram(program)}
                      className="w-full min-h-[40px] py-1 text-[#6E4378] hover:text-[#4A2B52] text-[13.5px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer group"
                    >
                      <span>{steps.length > 0 ? 'Open timeline' : 'Manage plan'}</span>
                      <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </section>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13px] text-[#5F5466] min-w-0">
              {stagePrograms.length} {stageLabel.toLowerCase()} plans · GST shown upfront
            </p>
            {hasActivePrograms && (
              <button
                type="button"
                onClick={() => setShowAllCatalog(false)}
                className="min-h-[38px] px-3 rounded-full bg-white border border-[#DED4E4] hover:bg-[#FAF7FB] text-[#4A2B52] text-[12.5px] font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>My plans</span>
              </button>
            )}
          </div>

      {/* Filter bar */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5 -mx-4 px-4">
        {FILTER_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => setFilter(opt.id)}
            className={`min-h-[36px] px-3.5 rounded-full text-[12.5px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              filter === opt.id
                ? 'bg-[#6E4378] text-white'
                : 'bg-white border border-[#EAE1EE] text-[#5F5466] hover:bg-[#FAF7FB]'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Featured On-Device ML Best Match Hero Card */}
      {filter === 'recommended' && bestMatch && (() => {
        const quote = getGstQuoteWithRate(bestMatch.basePriceInr, config.gstRate);
        const isEnrolled = enrolledProgramIds.includes(bestMatch.id);
        return (
          <section className="relative overflow-hidden rounded-[26px] bg-[#2D1D33] text-white border border-[#442C4C]">
            <div className="relative h-36 w-full overflow-hidden">
              <img
                src={getProgramVisual(bestMatch)}
                alt={bestMatch.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover opacity-90"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#2D1D33] via-[#2D1D33]/40 to-transparent" />
              <div className="absolute top-3 left-4 right-4 flex items-center justify-between text-[11.5px] font-medium text-white">
                <span className="inline-flex items-center gap-1.5 bg-black/35 backdrop-blur-sm px-2.5 py-1 rounded-full">
                  <Sparkles className="w-3 h-3" />
                  <span>Best match · {stageLabel}</span>
                </span>
                {isEnrolled && (
                  <span className="bg-[#446B5C] px-2.5 py-1 rounded-full">
                    Enrolled
                  </span>
                )}
              </div>
            </div>

            <div className="px-4 pb-4 -mt-3 relative space-y-3">
              <div>
                <h2 className="font-serif text-[23px] leading-[1.18] text-white">
                  {bestMatch.title}
                </h2>
                <p className="text-[13px] leading-[1.5] text-white/80 mt-1">
                  {bestMatch.summary}
                </p>
              </div>

              <div className="rounded-xl bg-white/10 backdrop-blur-sm px-3 py-2 text-[12px] text-white/85 flex items-start gap-2">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#D8C1E3]" />
                <span>
                  Matched locally from: {insight.signalDrivers.join(' · ')}
                </span>
              </div>

              <div className="pt-1 flex items-center justify-between gap-3">
                <div className="tabular-nums">
                  <p className="text-[18px] font-semibold text-white leading-tight">
                    {formatInr(quote.base)}
                    <span className="text-[12px] font-normal text-white/70 ml-1">
                      {bestMatch.billingLabel}
                    </span>
                  </p>
                  <p className="text-[11px] text-white/65">
                    {formatInr(quote.total)} incl. {gstPercent}% GST
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => openProgram(bestMatch)}
                  className="min-h-[42px] px-4 rounded-full bg-white text-[#2D2630] text-[13px] font-medium hover:bg-[#F6F0F8] transition-colors shrink-0 cursor-pointer"
                >
                  {isEnrolled ? 'Manage plan' : 'Explore & pick slot'}
                </button>
              </div>
            </div>
          </section>
        );
      })()}

      {/* All / remaining stage-applicable program cards */}
      <section className="space-y-3">
        {filter === 'recommended' && displayedPrograms.length > 0 && (
          <h3 className="font-serif text-[18px] text-[#2D2630] px-0.5">
            More {stageLabel.toLowerCase()} plans
          </h3>
        )}

        {displayedPrograms.map((program) => {
          const quote = getGstQuoteWithRate(program.basePriceInr, config.gstRate);
          const isEnrolled = enrolledProgramIds.includes(program.id);
          const stageFit = program.stages.includes(profile.stage);
          const next = isEnrolled
            ? getNextScheduledSession(
                [program.id],
                enrollments,
                profile.stage,
                config.programs,
                config.batchSlots
              )
            : null;
          const recurring = isRecurringProgram(program);
          const steps = program.timeline || [];
          const doneCount = isEnrolled
            ? (enrollments[program.id]?.completedStepIds || []).filter((id) =>
                steps.some((s) => s.id === id)
              ).length
            : 0;

          return (
            <button
              key={program.id}
              type="button"
              onClick={() => openProgram(program)}
              className={`w-full text-left bg-white border rounded-[22px] overflow-hidden transition-colors hover:bg-[#FCFBFD] cursor-pointer ${
                isEnrolled ? 'border-[#446B5C]/50' : 'border-[#EAE1EE]'
              }`}
            >
              <div className="flex items-stretch">
                <div className="w-[88px] shrink-0 overflow-hidden bg-[#F4EEF6]">
                  <img
                    src={getProgramVisual(program)}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0 p-3.5 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p
                        className={`text-[11px] font-medium ${
                          isEnrolled ? 'text-[#446B5C]' : 'text-[#6E4378]'
                        }`}
                      >
                        {isEnrolled
                          ? 'Active plan'
                          : stageFit
                            ? `Fits ${stageLabel}`
                            : program.durationText}
                      </p>
                      <h2 className="font-serif text-[17px] leading-[1.2] text-[#2D2630] mt-0.5">
                        {program.title}
                      </h2>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#9A8FA1] shrink-0 mt-1" />
                  </div>
                  <p className="text-[12.5px] leading-[1.45] text-[#6B5F72] line-clamp-2">
                    {program.summary}
                  </p>
                </div>
              </div>

              <div className="px-3.5 py-2.5 border-t border-[#F4EEF7] flex items-center justify-between gap-2 text-[12px]">
                <div className="tabular-nums">
                  <span className="text-[14.5px] font-semibold text-[#2D2630]">
                    {formatInr(quote.base)}
                  </span>
                  <span className="text-[#7D7184] ml-1">
                    {program.billingLabel} · {formatInr(quote.total)} incl. GST
                  </span>
                </div>
                {isEnrolled && steps.length > 0 ? (
                  <span className="text-[#446B5C] font-medium shrink-0 tabular-nums">
                    {doneCount}/{steps.length} done
                  </span>
                ) : next ? (
                  <span className="inline-flex items-center gap-1 text-[#446B5C] font-medium shrink-0">
                    <CalendarClock className="w-3.5 h-3.5" />
                    <span>{next.dayLabel}</span>
                  </span>
                ) : (
                  isEnrolled && !recurring && (
                    <span className="text-[#446B5C] font-medium shrink-0">
                      Custom plan
                    </span>
                  )
                )}
              </div>
            </button>
          );
        })}
      </section>

      <p className="text-[11.5px] leading-[1.5] text-[#7D7184] px-1">
        All programs support everyday wellness habits alongside your doctor. No medical outcome claims are made.
      </p>
        </>
      )}

      {/* Full-screen Program Details → Checkout → Payment Success / Failed */}
      {activeProgram && (
        <ProgramCheckoutFlow
          program={activeProgram}
          programVisual={getProgramVisual(activeProgram)}
          profile={profile}
          platform={platform}
          isEnrolled={enrolledProgramIds.includes(activeProgram.id)}
          completedStepIds={enrollments[activeProgram.id]?.completedStepIds || []}
          initialSlot={enrollments[activeProgram.id]?.slotLabel || defaultSlotLabel}
          onClose={closeFlow}
          onEnroll={(programId, slotLabel) => {
            onEnroll(programId, slotLabel);
            setShowAllCatalog(false);
          }}
          onUnenroll={onUnenroll}
          onToggleTimelineStep={onToggleTimelineStep}
        />
      )}
    </div>
  );
}
