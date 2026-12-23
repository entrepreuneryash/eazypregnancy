import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart2,
  BookOpen,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronRight,
  Droplets,
  Footprints,
  Heart,
  Moon,
  Package,
  Phone,
  Play,
  ShieldCheck,
  Smile,
  Sparkles,
  Wind,
  X,
} from 'lucide-react';
import { getWeekInfoFromMilestones, useAdminConfig } from '../data/adminConfig';
import {
  buildOnDeviceInsight,
  checkJournalEscalationLocal,
  detectBaselineDrift,
  isCheckInItemLogged,
} from '../utils/onDeviceAI';
import {
  getNextScheduledSession,
  sanitizeTelHref,
} from '../utils/schedule';
import { ASSETS_3D } from './BrandArt';
import { CheckInRowKey, LoggerModal } from './LoggerModal';
import { SheetPortal } from './SheetPortal';
import type {
  DailyCheckIn,
  PlatformStyle,
  ProgramEnrollment,
  UserProfile,
} from '../types';

interface TodayTabProps {
  profile: UserProfile;
  platform: PlatformStyle;
  checkIns: Record<string, DailyCheckIn>;
  enrolledProgramIds: string[];
  enrollments: Record<string, ProgramEnrollment>;
  doctorQuestions: string[];
  doctorPhone: string;
  journalSafetyGateEnabled: boolean;
  onDevicePersonalization: boolean;
  onSaveCheckIn: (entry: DailyCheckIn) => void;
  onAddDoctorQuestion: (q: string) => void;
  onLoadSampleHistory: () => void;
  onRemoveSampleHistory: () => void;
  onOpenRecipe: (id: string) => void;
  onOpenArticle: (id: string) => void;
  onOpenReel: (id: string) => void;
  onOpenPrograms: () => void;
  onOpenDoctorSummary: () => void;
  onOpenBreathStudio: () => void;
  onOpenStageGuide: () => void;
  onOpenKickCounter: () => void;
}

const MOODS_LABEL: Record<DailyCheckIn['mood'], string> = {
  calm: 'Calm',
  hopeful: 'Hopeful',
  tired: 'Tired',
  tender: 'Tender',
  unsteady: 'Unsteady',
};

function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function TodayTab({
  profile,
  platform,
  checkIns,
  enrolledProgramIds,
  enrollments,
  doctorQuestions,
  doctorPhone,
  journalSafetyGateEnabled,
  onDevicePersonalization,
  onSaveCheckIn,
  onAddDoctorQuestion,
  onLoadSampleHistory,
  onRemoveSampleHistory,
  onOpenRecipe,
  onOpenArticle,
  onOpenReel,
  onOpenPrograms,
  onOpenDoctorSummary,
  onOpenBreathStudio,
  onOpenStageGuide,
  onOpenKickCounter,
}: TodayTabProps) {
  const {
    config,
    publishedRecipes,
    publishedArticles,
    publishedReels,
    activePrograms,
  } = useAdminConfig();
  const todayKey = useMemo(() => toDateKey(new Date()), []);
  const entry = checkIns[todayKey] || null;
  const meta = config.stageMeta[profile.stage];
  const hasSampleData = useMemo(
    () => Object.values(checkIns).some((c) => c.isSample),
    [checkIns]
  );

  const [activeLogger, setActiveLogger] = useState<{
    key: CheckInRowKey;
    mode: 'log' | 'history';
  } | null>(null);
  const [modelDetailsOpen, setModelDetailsOpen] = useState(false);
  const [sessionSheetOpen, setSessionSheetOpen] = useState(false);

  const nextSession = useMemo(
    () =>
      getNextScheduledSession(
        enrolledProgramIds,
        enrollments,
        profile.stage,
        config.programs,
        config.batchSlots
      ),
    [enrolledProgramIds, enrollments, profile.stage, config.programs, config.batchSlots]
  );

  const stagePrograms = useMemo(
    () => activePrograms.filter((p) => p.stages.includes(profile.stage)),
    [activePrograms, profile.stage]
  );
  const featuredProgram = stagePrograms[0] || null;

  const completedSet = useMemo(() => {
    if (!entry) return new Set<CheckInRowKey>();
    if (entry.completedItems && entry.completedItems.length > 0) {
      return new Set<CheckInRowKey>(entry.completedItems);
    }
    return new Set<CheckInRowKey>([
      'mood',
      'hydration',
      'sleep',
      'signals',
      'movement',
    ]);
  }, [entry]);

  // Layer 2 — Personal 7–14 day baseline drift detection (strict 3-part phrasing)
  const driftAlerts = useMemo(
    () => (onDevicePersonalization ? detectBaselineDrift(profile, checkIns) : []),
    [profile, checkIns, onDevicePersonalization]
  );

  // Layer 1 — Persistent calm reminder on Home if today has any saved urgent red-flag sign or note cue
  const savedUrgentRules = useMemo(() => {
    if (!entry) return [];
    const allRules = [
      ...config.redFlags[profile.stage],
      ...config.redFlags.ttc,
      ...config.redFlags.pregnant,
      ...config.redFlags.postpartum,
    ];
    const matched: typeof allRules = [];
    const seen = new Set<string>();
    if (isCheckInItemLogged(entry, 'signals')) {
      for (const sig of entry.signals || []) {
        const rule = allRules.find((r) => r.label === sig);
        if (rule && !seen.has(rule.label)) {
          seen.add(rule.label);
          matched.push(rule);
        }
      }
    }
    if (journalSafetyGateEnabled && isCheckInItemLogged(entry, 'mood') && entry.note) {
      const noteRule = checkJournalEscalationLocal(entry.note, profile.stage);
      if (noteRule && !seen.has(noteRule.label)) {
        seen.add(noteRule.label);
        matched.push(noteRule);
      }
    }
    return matched;
  }, [entry, profile.stage, journalSafetyGateEnabled]);
  const dialableDoctorPhone = doctorPhone ? sanitizeTelHref(doctorPhone) : '';

  const handleSaveRow = (
    key: CheckInRowKey,
    draft: {
      mood: DailyCheckIn['mood'];
      hydration: number;
      sleep: number;
      signals: string[];
      cyclePhase: string;
      movementDone: boolean;
      note: string;
      journalTags: string[];
    }
  ) => {
    const nextCompleted = new Set<CheckInRowKey>(completedSet);
    nextCompleted.add(key);

    const effectiveMood = key === 'mood' ? draft.mood : entry?.mood || 'calm';
    const nextEntry: DailyCheckIn = {
      dateKey: todayKey,
      stage: profile.stage,
      mood: effectiveMood,
      energy:
        effectiveMood === 'tired' || effectiveMood === 'unsteady'
          ? 2
          : effectiveMood === 'tender'
            ? 3
            : 4,
      hydrationGlasses:
        key === 'hydration' ? draft.hydration : entry?.hydrationGlasses ?? 6,
      sleepHours: key === 'sleep' ? draft.sleep : entry?.sleepHours ?? 7,
      signals: key === 'signals' ? draft.signals : entry?.signals || [],
      cyclePhase:
        profile.stage === 'ttc'
          ? key === 'signals'
            ? draft.cyclePhase
            : entry?.cyclePhase || 'Fertile window'
          : undefined,
      movementDone:
        key === 'movement' ? draft.movementDone : entry?.movementDone || false,
      note: key === 'mood' ? draft.note.trim() : entry?.note || '',
      journalTags:
        key === 'mood' ? draft.journalTags : entry?.journalTags || [],
      completedItems: Array.from(nextCompleted),
      savedAt: new Date().toISOString(),
    };

    onSaveCheckIn(nextEntry);
    setActiveLogger(null);
  };

  const insight = useMemo(
    () =>
      buildOnDeviceInsight(
        profile,
        onDevicePersonalization ? entry : null,
        checkIns,
        {
          recipes: publishedRecipes,
          articles: publishedArticles,
          reels: publishedReels,
          programs: activePrograms,
        }
      ),
    [
      profile,
      checkIns,
      entry,
      onDevicePersonalization,
      publishedRecipes,
      publishedArticles,
      publishedReels,
      activePrograms,
    ]
  );

  const pickedRecipe =
    publishedRecipes.find((r) => r.id === insight.matchedRecipeId) ||
    publishedRecipes[0] ||
    config.recipes[0];
  const pickedArticle =
    publishedArticles.find((a) => a.id === insight.matchedArticleId) ||
    publishedArticles[0] ||
    config.articles[0];
  const pickedReel =
    publishedReels.find((v) => v.id === insight.matchedReelId) ||
    publishedReels[0] ||
    config.reels[0];

  const weekInfo =
    profile.stage === 'pregnant'
      ? getWeekInfoFromMilestones(profile.pregnancyWeek || 12, config.weekMilestones)
      : null;

  const stageContext =
    profile.stage === 'pregnant' && weekInfo
      ? `${weekInfo.trimester} · Week ${weekInfo.week} · Around a ${weekInfo.fruit.toLowerCase()}`
      : profile.stage === 'ttc'
        ? `Trying to conceive${profile.tryingDuration ? ` · ${profile.tryingDuration}` : ''}`
        : `New mom${profile.babyAge ? ` · Baby ${profile.babyAge}` : ''}`;

  const rows: Array<{
    key: CheckInRowKey;
    title: string;
    subtitle: string;
    valueLabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      key: 'mood',
      title: 'Mood & energy',
      subtitle: 'How today feels emotionally',
      valueLabel: completedSet.has('mood')
        ? MOODS_LABEL[entry?.mood || 'calm']
        : 'Log',
      icon: Smile,
    },
    {
      key: 'hydration',
      title: 'Hydration',
      subtitle: 'Glasses of water or fluids',
      valueLabel: completedSet.has('hydration')
        ? `${entry?.hydrationGlasses ?? 0} glasses`
        : 'Log',
      icon: Droplets,
    },
    {
      key: 'sleep',
      title: 'Rest & sleep',
      subtitle: 'Hours rested last night',
      valueLabel: completedSet.has('sleep')
        ? `${entry?.sleepHours ?? 0} hrs`
        : 'Log',
      icon: Moon,
    },
    {
      key: 'signals',
      title:
        profile.stage === 'ttc'
          ? 'Cycle phase & signals'
          : profile.stage === 'postpartum'
            ? 'Recovery signals'
            : 'Body signals',
      subtitle:
        profile.stage === 'ttc'
          ? 'Phase and everyday cues'
          : 'Comfort, symptoms & urgent checks',
      valueLabel: completedSet.has('signals')
        ? profile.stage === 'ttc' && entry?.cyclePhase
          ? entry.cyclePhase
          : entry?.signals?.length
            ? `${entry.signals.length} noted`
            : 'None'
        : 'Log',
      icon: Activity,
    },
    {
      key: 'movement',
      title:
        profile.stage === 'postpartum'
          ? 'Self-care & breath'
          : 'Gentle movement',
      subtitle: meta.movementLabel,
      valueLabel: completedSet.has('movement')
        ? entry?.movementDone
          ? 'Done'
          : 'Resting'
        : 'Log',
      icon: Heart,
    },
  ];

  const completedCount = completedSet.size;
  const totalCount = rows.length;
  const ringSize = 72;
  const strokeWidth = 6;
  const radius = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - completedCount / totalCount);

  return (
    <div className="relative px-4 pt-4 pb-6 space-y-5">
      {/* Greeting + Circular Progress Ring */}
      <section className="bg-white border border-[#EAE1EE] rounded-[24px] p-4 flex items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <p className="text-[12px] font-medium text-[#6E4378]">
            {stageContext}
          </p>
          <h2 className="font-serif text-[21px] leading-[1.2] text-[#2D2630]">
            Daily <span className="italic text-[#5A3563]">rhythm</span>
          </h2>
          <p className="text-[13px] text-[#6B5F72]">
            {completedCount === totalCount
              ? 'All check-ins complete today.'
              : `${totalCount - completedCount} left in today’s check-in.`}
          </p>
        </div>

        <div
          className="relative shrink-0 flex items-center justify-center"
          style={{ width: ringSize, height: ringSize }}
          role="progressbar"
          aria-valuenow={completedCount}
          aria-valuemin={0}
          aria-valuemax={totalCount}
          aria-label="Daily check-in progress"
        >
          <svg
            width={ringSize}
            height={ringSize}
            viewBox={`0 0 ${ringSize} ${ringSize}`}
            className="-rotate-90"
          >
            <circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={radius}
              stroke="#EFE7F3"
              strokeWidth={strokeWidth}
              fill="none"
            />
            <circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={radius}
              stroke={completedCount === totalCount ? '#446B5C' : '#6E4378'}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-all duration-300 ease-out"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
            <span className="text-[16px] font-semibold text-[#2D2630] tabular-nums">
              {completedCount}/{totalCount}
            </span>
            <span className="text-[9.5px] text-[#7D7184] mt-0.5">done</span>
          </div>
        </div>
      </section>

      {/* Persistent Layer 1 Urgent Care Banner whenever today has saved red-flag signs or flagged note */}
      {savedUrgentRules.length > 0 && (
        <section className="rounded-[22px] bg-[#FDF1F3] border border-[#EBC6CC] p-4 space-y-2.5 text-[12.5px] leading-[1.5] text-[#7D2435]">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B44C5E]" />
              <div className="min-w-0">
                <p className="font-semibold text-[#6E1A2B]">
                  {savedUrgentRules.some((r) => r.severity === 'emergency')
                    ? 'Urgent care reminder saved today'
                    : 'Same-day doctor check suggested'}
                </p>
                <p className="mt-0.5 text-[#7D2435]">
                  {savedUrgentRules.map((r) => r.label).join(' · ')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveLogger({ key: 'signals', mode: 'log' })}
              className="text-[12px] font-medium text-[#8E2A3C] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Review
            </button>
          </div>

          <div className="flex flex-wrap gap-2 pt-0.5">
            {savedUrgentRules.some((r) => r.hotline === 'emergency') && (
              <a
                href="tel:108"
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full bg-[#8E2A3C] text-white text-[12px] font-medium"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Emergency 108</span>
              </a>
            )}
            {savedUrgentRules.some((r) => r.hotline === 'mental_health') && (
              <a
                href="tel:14416"
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full bg-[#6E4378] text-white text-[12px] font-medium"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Tele-MANAS 14416</span>
              </a>
            )}
            {dialableDoctorPhone && (
              <a
                href={`tel:${dialableDoctorPhone}`}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full bg-white border border-[#E2BAC1] text-[#7D2435] text-[12px] font-medium"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Call my doctor</span>
              </a>
            )}
          </div>
        </section>
      )}

      {/* Stage Guide Snapshot Card (no calendar clutter) */}
      <button
        type="button"
        onClick={onOpenStageGuide}
        className="w-full text-left bg-white border border-[#EAE1EE] hover:bg-[#FCFBFD] rounded-[20px] px-4 py-3 flex items-center justify-between gap-3 transition-colors cursor-pointer"
      >
        <div className="min-w-0">
          <p className="text-[11.5px] font-medium text-[#6E4378]">
            {profile.stage === 'pregnant' && weekInfo
              ? `${weekInfo.trimester} · Week ${weekInfo.week} guide`
              : profile.stage === 'ttc'
                ? 'Trying to conceive guide'
                : 'Fourth-trimester guide'}
          </p>
          <p className="text-[13px] text-[#4F4554] truncate mt-0.5">
            {profile.stage === 'pregnant' && weekInfo
              ? `Around a ${weekInfo.fruit.toLowerCase()} · When to call & questions`
              : 'Typical rhythm, when to call & doctor questions'}
          </p>
        </div>
        <ChevronRight className="w-4 h-4 text-[#9A8FA1] shrink-0" />
      </button>

      {/* Sample history notice (only shown when preview logs exist) */}
      {hasSampleData && (
        <div className="bg-[#F6F2F7] border border-[#E6DCEB] rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-[12px]">
          <span className="text-[#5F5466]">
            Showing sample preview logs in charts.
          </span>
          <button
            type="button"
            onClick={onRemoveSampleHistory}
            className="font-medium text-[#6E4378] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Remove sample
          </button>
        </div>
      )}

      {/* Late-Pregnancy Kick Session Counter (Week 28+ only) */}
      {profile.stage === 'pregnant' && (profile.pregnancyWeek || 12) >= 28 && (
        <button
          type="button"
          onClick={onOpenKickCounter}
          className="w-full text-left bg-[#F3EDF5] hover:bg-[#ECE2F0] border border-[#E5D8EC] rounded-[20px] p-3.5 flex items-center justify-between gap-3 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-full bg-white text-[#6E4378] flex items-center justify-center shrink-0">
              <Footprints className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold text-[#2D2630]">
                Movement session counter
              </p>
              <p className="text-[11.5px] text-[#6B5F72] truncate">
                Log your baby’s usual pattern privately
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[#6E4378] shrink-0" />
        </button>
      )}

      {/* First Future Scheduled Class OR Gentle Discovery Card for New Users */}
      {nextSession ? (
        <section className="relative overflow-hidden rounded-[24px] bg-[#351F3B] text-white p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <p className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#E5D3EC]">
                <CalendarClock className="w-3.5 h-3.5" />
                <span>
                  {nextSession.dayLabel} · {nextSession.timeLabel} · {nextSession.durationLabel}
                </span>
              </p>
              <h2 className="font-serif text-[20px] leading-[1.2] text-white">
                {nextSession.sessionTitle}
              </h2>
              <p className="text-[12.5px] text-white/75">
                {nextSession.shortTitle} · {nextSession.guideRole}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSessionSheetOpen(true)}
              className="min-h-[40px] px-4 rounded-full bg-white text-[#2D2630] text-[13px] font-medium hover:bg-[#F6F0F8] transition-colors cursor-pointer"
            >
              {nextSession.isToday ? 'Join & prep' : 'View session prep'}
            </button>
            <button
              type="button"
              onClick={onOpenPrograms}
              className="min-h-[40px] px-3 text-[12.5px] font-medium text-white/85 hover:text-white cursor-pointer"
            >
              Program details
            </button>
          </div>
        </section>
      ) : (
        featuredProgram && (
          <section className="relative overflow-hidden rounded-[24px] bg-white border border-[#E5D8EC] p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <p className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[#6E4378]">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {stagePrograms.length} guided {config.stageMeta[profile.stage].shortLabel.toLowerCase()} plans
                  </span>
                </p>
                <h2 className="font-serif text-[19px] leading-[1.25] text-[#2D2630]">
                  Start with {featuredProgram.title}
                </h2>
                <p className="text-[12.5px] leading-[1.5] text-[#6B5F72]">
                  {featuredProgram.summary}
                </p>
              </div>
              <span className="w-10 h-10 rounded-2xl bg-[#F3EDF5] text-[#6E4378] flex items-center justify-center shrink-0">
                <Package className="w-5 h-5" />
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 pt-0.5">
              <button
                type="button"
                onClick={onOpenPrograms}
                className="min-h-[40px] px-4 rounded-full bg-[#6E4378] hover:bg-[#5A3563] text-white text-[13px] font-medium transition-colors cursor-pointer"
              >
                Explore programs
              </button>
              <span className="text-[11.5px] text-[#7D7184]">
                Transparent GST · Optional
              </span>
            </div>
          </section>
        )
      )}

      {/* Check-in List Form with dedicated Log + History Chart access */}
      <section className="space-y-2.5">
        <div className="flex items-baseline justify-between px-0.5">
          <h2 className="font-serif text-[19px] text-[#2D2630]">
            Today’s check-ins
          </h2>
          <span className="text-[12px] text-[#7D7184]">
            Log or view chart
          </span>
        </div>

        <div className="bg-white border border-[#EAE1EE] rounded-[24px] divide-y divide-[#F2EBF5] overflow-hidden">
          {rows.map((row) => {
            const Icon = row.icon;
            const done = completedSet.has(row.key);
            const hasUrgentFlag =
              row.key === 'signals' &&
              savedUrgentRules.some((r) => !r.id.startsWith('note-'));
            return (
              <div
                key={row.key}
                className="flex items-center gap-1 pr-2 hover:bg-[#FCFBFD] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setActiveLogger({ key: row.key, mode: 'log' })}
                  className="flex-1 min-w-0 min-h-[68px] pl-4 pr-1 py-3 flex items-center gap-3 text-left cursor-pointer"
                >
                  <span
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                      hasUrgentFlag
                        ? 'bg-[#B44C5E] text-white'
                        : done
                          ? 'bg-[#446B5C] text-white'
                          : 'bg-[#F3EDF5] text-[#6E4378]'
                    }`}
                  >
                    {hasUrgentFlag ? (
                      <AlertTriangle className="w-5 h-5" />
                    ) : done ? (
                      <Check className="w-5 h-5 stroke-[2.4]" />
                    ) : (
                      <Icon className="w-5 h-5" />
                    )}
                  </span>

                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-[14.5px] font-medium ${
                        hasUrgentFlag
                          ? 'text-[#7D2435]'
                          : done
                            ? 'text-[#2B493E]'
                            : 'text-[#2D2630]'
                      }`}
                    >
                      {row.title}
                    </p>
                    <p
                      className={`text-[12px] truncate ${
                        hasUrgentFlag ? 'text-[#9E3A4B] font-medium' : 'text-[#7D7184]'
                      }`}
                    >
                      {hasUrgentFlag
                        ? 'Urgent sign logged · tap to review'
                        : done
                          ? row.valueLabel
                          : row.subtitle}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveLogger({ key: row.key, mode: 'history' })}
                  aria-label={`View ${row.title} history chart`}
                  className="min-h-[44px] min-w-[44px] rounded-xl text-[#7D7184] hover:text-[#6E4378] hover:bg-[#F3EDF5] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <BarChart2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Layer 2 — Personal Baseline Drift Cards (3-part Observation -> Expectation -> Next step) */}
      {driftAlerts.length > 0 && (
        <section className="space-y-3">
          {driftAlerts.slice(0, 2).map((alert) => {
            const added = doctorQuestions.includes(alert.doctorQuestion);
            return (
              <div
                key={alert.id}
                className="bg-[#FAF2F5] border border-[#ECCFD9] rounded-[22px] p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-[11.5px] font-medium text-[#8C4261]">
                  <span>Personal baseline drift</span>
                  <span className="tabular-nums text-[#7D4B60]">
                    {alert.baselineText}
                  </span>
                </div>
                <p className="text-[13px] leading-[1.5] text-[#3F2832] font-medium">
                  {alert.observation}
                </p>
                <p className="text-[12.5px] leading-[1.5] text-[#5C3D4A]">
                  {alert.expectation}
                </p>
                <div className="pt-1 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={added}
                    onClick={() => onAddDoctorQuestion(alert.doctorQuestion)}
                    className={`min-h-[44px] px-4 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer ${
                      added
                        ? 'bg-[#446B5C] text-white cursor-default'
                        : 'bg-[#7D3654] hover:bg-[#662B44] text-white'
                    }`}
                  >
                    {added ? 'Added to doctor list' : 'Add to doctor list'}
                  </button>
                  <button
                    type="button"
                    onClick={onOpenDoctorSummary}
                    className="min-h-[44px] px-3 text-[12.5px] font-medium text-[#7D3654] hover:underline cursor-pointer"
                  >
                    Open summary
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Guided Breath & Posture Studio Quick Launcher */}
      <button
        type="button"
        onClick={onOpenBreathStudio}
        className="w-full text-left bg-[#2D1D33] hover:bg-[#3A2641] text-white rounded-[22px] p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center shrink-0">
            <Wind className="w-5 h-5 text-[#E8D4EF]" />
          </span>
          <div className="min-w-0">
            <p className="text-[14px] font-semibold leading-tight">
              Guided breath & posture pause
            </p>
            <p className="text-[12px] text-white/75 truncate mt-0.5">
              Live pacing ring · optional on-device hum check
            </p>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-white/75 shrink-0" />
      </button>

      {/* On-Device Daily Note */}
      <section className="bg-[#F3EDF5] rounded-[24px] p-4 space-y-2.5">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl overflow-hidden shrink-0 border border-white/70">
            <img
              src={ASSETS_3D.checkins}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <p className="text-[11.5px] font-medium text-[#6E4378]">
              On-device daily note
            </p>
            <h3 className="font-serif text-[17px] leading-[1.25] text-[#2D2630]">
              {insight.headline}
            </h3>
          </div>
        </div>

        <p className="text-[13.5px] leading-[1.55] text-[#564B5D]">
          {insight.guidance}
        </p>

        <div className="pt-2 border-t border-[#E4D9E9] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[#5F5366]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#446B5C] shrink-0" />
              <span>Private on device · No upload</span>
            </span>
            <button
              type="button"
              onClick={() => setModelDetailsOpen((v) => !v)}
              aria-expanded={modelDetailsOpen}
              className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#6E4378] hover:underline whitespace-nowrap cursor-pointer"
            >
              <span>{modelDetailsOpen ? 'Hide' : 'Why this?'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  modelDetailsOpen ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>

          {modelDetailsOpen && (
            <div className="bg-white/75 rounded-2xl p-3 space-y-2.5 text-[12px]">
              <div className="flex items-center justify-between text-[#564B5D]">
                <span className="font-medium text-[#2D2630]">
                  Top focus: {insight.primaryLabel}
                </span>
                <span className="tabular-nums text-[#7D7184]">
                  {insight.inferenceMs} ms local
                </span>
              </div>

              <div className="space-y-1.5">
                {insight.classScores.slice(0, 3).map((score) => {
                  const pct = Math.round(score.probability * 100);
                  return (
                    <div key={score.id} className="space-y-0.5">
                      <div className="flex justify-between text-[11px] text-[#5F5466]">
                        <span>{score.label}</span>
                        <span className="tabular-nums">{pct}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#ECE4F0] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#6E4378] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <p className="text-[11px] leading-[1.45] text-[#6B5F72]">
                Signals weighed: {insight.signalDrivers.join(' · ')}. General wellness guidance only—not medical advice or a diagnosis.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Picked for today */}
      <section className="space-y-2.5">
        <div className="flex items-baseline justify-between px-0.5">
          <h2 className="font-serif text-[19px] text-[#2D2630]">
            Picked for today
          </h2>
          <button
            type="button"
            onClick={onOpenPrograms}
            className="text-[12.5px] font-medium text-[#6E4378] hover:underline cursor-pointer"
          >
            View programs
          </button>
        </div>

        <div className="bg-white border border-[#EAE1EE] rounded-[22px] divide-y divide-[#F0E9F3] overflow-hidden">
          <button
            type="button"
            onClick={() => onOpenReel(pickedReel.id)}
            className="w-full min-h-[64px] px-4 py-3 flex items-center gap-3 text-left hover:bg-[#FCFBFD] transition-colors cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl overflow-hidden bg-[#351F3B] text-white flex items-center justify-center shrink-0 relative">
              <img
                src={ASSETS_3D.calmMeditation}
                alt=""
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-80"
              />
              <Play className="w-3.5 h-3.5 fill-current relative z-10 ml-0.5" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-[14px] font-medium text-[#2D2630] truncate">
                {pickedReel.title}
              </p>
              <p className="text-[12px] text-[#7D7184]">
                Video reel · {pickedReel.durationSec}s
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-[#9A8FA1] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onOpenRecipe(pickedRecipe.id)}
            className="w-full min-h-[64px] px-4 py-3 flex items-center gap-3 text-left hover:bg-[#FCFBFD] transition-colors cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl overflow-hidden bg-[#FAF3E8] shrink-0">
              <img
                src={ASSETS_3D.recipeBowl}
                alt=""
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-[14px] font-medium text-[#2D2630] truncate">
                {pickedRecipe.title}
              </p>
              <p className="text-[12px] text-[#7D7184]">
                Recipe · {pickedRecipe.prepTime}
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-[#9A8FA1] shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onOpenArticle(pickedArticle.id)}
            className="w-full min-h-[64px] px-4 py-3 flex items-center gap-3 text-left hover:bg-[#FCFBFD] transition-colors cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl bg-[#F3EDF5] text-[#6E4378] flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-[14px] font-medium text-[#2D2630] truncate">
                {pickedArticle.title}
              </p>
              <p className="text-[12px] text-[#7D7184]">
                Article · {pickedArticle.readTime}
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-[#9A8FA1] shrink-0" />
          </button>
        </div>
      </section>

      {/* Logging + History Graph Sheet */}
      {activeLogger && (
        <LoggerModal
          rowKey={activeLogger.key}
          title={rows.find((r) => r.key === activeLogger.key)?.title || 'Check-in'}
          initialMode={activeLogger.mode}
          profile={profile}
          platform={platform}
          todayEntry={entry}
          checkIns={checkIns}
          doctorPhone={doctorPhone}
          journalSafetyGateEnabled={journalSafetyGateEnabled}
          onClose={() => setActiveLogger(null)}
          onSave={handleSaveRow}
          onLoadSampleHistory={onLoadSampleHistory}
        />
      )}

      {/* Scheduled Session Prep Sheet */}
      {sessionSheetOpen && nextSession && (
        <SheetPortal>
          <div
            className="absolute inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end animate-fade-in"
            onClick={() => setSessionSheetOpen(false)}
          >
            <div
              className="w-full bg-white rounded-t-[28px] p-5 pb-7 animate-sheet-up space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 bg-[#DED4E3] rounded-full mx-auto" />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[12px] font-medium text-[#6E4378]">
                    {nextSession.dayLabel} · {nextSession.timeLabel}
                  </p>
                  <h2 className="font-serif text-[22px] text-[#2D2630] mt-0.5">
                    {nextSession.sessionTitle}
                  </h2>
                  <p className="text-[13px] text-[#6B5F72]">
                    {nextSession.programTitle} · {nextSession.guideRole}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSessionSheetOpen(false)}
                  aria-label="Close session prep"
                  className="min-h-[40px] min-w-[40px] rounded-full bg-[#F6F2F7] flex items-center justify-center text-[#4F4554] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="bg-[#FAF7FB] rounded-2xl p-4 space-y-2">
                <p className="text-[12.5px] font-semibold text-[#2D2630]">
                  Before you join
                </p>
                {nextSession.prepItems.map((item) => (
                  <div key={item} className="flex items-start gap-2 text-[13px] text-[#554A5C]">
                    <Check className="w-4 h-4 text-[#446B5C] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setSessionSheetOpen(false)}
                className="w-full min-h-[48px] rounded-full bg-[#6E4378] hover:bg-[#5A3563] text-white text-[14.5px] font-medium cursor-pointer"
              >
                Ready for session
              </button>
            </div>
          </div>
        </SheetPortal>
      )}
    </div>
  );
}
