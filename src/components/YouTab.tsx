import React, { useMemo, useState } from 'react';
import {
  Bell,
  Bookmark,
  CalendarClock,
  Check,
  ChevronRight,
  Copy,
  Cpu,
  Download,
  FileText,
  HelpCircle,
  LogOut,
  Package,
  Phone,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useAdminConfig, getWeekInfoFromMilestones } from '../data/adminConfig';
import {
  detectBaselineDrift,
  isCheckInItemLogged,
  recommendReminderSlot,
} from '../utils/onDeviceAI';
import {
  computeCycleLengths,
  evaluateLochiaSafetyCue,
  evaluateVitalsSafetyCue,
  toLocalDateKey,
} from '../data/trackers';
import { getNextScheduledSession, isRecurringProgram, sanitizeTelHref } from '../utils/schedule';
import { getDailyDoseSummary } from '../utils/supplements';
import { SheetPortal } from './SheetPortal';
import type {
  DailyCheckIn,
  KickSession,
  ProgramEnrollment,
  ReminderBanditState,
  TrackerData,
  UserProfile,
} from '../types';

interface YouTabProps {
  profile: UserProfile;
  checkIns: Record<string, DailyCheckIn>;
  savedIds: string[];
  enrolledProgramIds: string[];
  enrollments: Record<string, ProgramEnrollment>;
  kickSessions: KickSession[];
  trackerData: TrackerData;
  hiddenTrackerIds: string[];
  doctorQuestions: string[];
  doctorPhone: string;
  reminderTime: string;
  smartReminderEnabled: boolean;
  reminderBandit: ReminderBanditState;
  journalSafetyGateEnabled: boolean;
  onDevicePersonalization: boolean;
  doctorSummaryOpenExternal?: boolean;
  onCloseDoctorSummaryExternal?: () => void;
  onTogglePersonalization: () => void;
  onToggleSmartReminder: () => void;
  onToggleJournalSafetyGate: () => void;
  onToggleSave: (id: string) => void;
  onChangeDoctorPhone: (phone: string) => void;
  onSelectManualReminderTime: (time: string) => void;
  onBanditFeedback: (slot: string, outcome: 'complete' | 'ignore') => void;
  onResumeReminders: () => void;
  onAddDoctorQuestion: (q: string) => void;
  onRemoveDoctorQuestion: (idx: number) => void;
  onLoadSampleHistory: () => void;
  onRemoveSampleHistory: () => void;
  onUnenrollProgram: (programId: string) => void;
  onManageProgram: (programId: string) => void;
  onEditOnboarding: () => void;
  onOpenRecipe: (id: string) => void;
  onOpenArticle: (id: string) => void;
  onOpenReel: (id: string) => void;
  onOpenPrograms: () => void;
  onClearHistory: () => void;
  onSignOut: () => void;
}

const REMINDER_SLOTS = ['8:30 AM', '12:30 PM', '8:00 PM', 'Off'];

export function YouTab({
  profile,
  checkIns,
  savedIds,
  enrolledProgramIds,
  enrollments,
  kickSessions,
  trackerData,
  hiddenTrackerIds,
  doctorQuestions,
  doctorPhone,
  reminderTime,
  smartReminderEnabled,
  reminderBandit,
  journalSafetyGateEnabled,
  onDevicePersonalization,
  doctorSummaryOpenExternal,
  onCloseDoctorSummaryExternal,
  onTogglePersonalization,
  onToggleSmartReminder,
  onToggleJournalSafetyGate,
  onToggleSave,
  onChangeDoctorPhone,
  onSelectManualReminderTime,
  onBanditFeedback,
  onResumeReminders,
  onAddDoctorQuestion,
  onRemoveDoctorQuestion,
  onLoadSampleHistory,
  onRemoveSampleHistory,
  onUnenrollProgram,
  onManageProgram,
  onEditOnboarding,
  onOpenRecipe,
  onOpenArticle,
  onOpenReel,
  onOpenPrograms,
  onClearHistory,
  onSignOut,
}: YouTabProps) {
  const { config } = useAdminConfig();
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [newQuestion, setNewQuestion] = useState('');
  const [copiedToast, setCopiedToast] = useState(false);
  const [savedFilter, setSavedFilter] = useState<'all' | 'Recipe' | 'Article' | 'Reel'>('all');
  const [confirmAction, setConfirmAction] = useState<'clear' | 'signout' | null>(null);

  const isSummaryVisible = summaryOpen || Boolean(doctorSummaryOpenExternal);
  const closeSummary = () => {
    setSummaryOpen(false);
    onCloseDoctorSummaryExternal?.();
  };

  const meta = config.stageMeta[profile.stage];
  const weekInfo =
    profile.stage === 'pregnant'
      ? getWeekInfoFromMilestones(profile.pregnancyWeek || 12, config.weekMilestones)
      : null;

  const entries = useMemo(
    () =>
      Object.values(checkIns).sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
    [checkIns]
  );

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

  const hasSampleData = useMemo(
    () => entries.some((e) => e.isSample),
    [entries]
  );

  const banditInfo = useMemo(
    () => recommendReminderSlot(reminderBandit, checkIns),
    [reminderBandit, checkIns]
  );

  const driftAlerts = useMemo(
    () => (onDevicePersonalization ? detectBaselineDrift(profile, checkIns) : []),
    [profile, checkIns, onDevicePersonalization]
  );

  const summaryStats = useMemo(() => {
    const cutoff = new Date();
    cutoff.setHours(0, 0, 0, 0);
    cutoff.setDate(cutoff.getDate() - 13);
    const cutoffKey = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, '0')}-${String(
      cutoff.getDate()
    ).padStart(2, '0')}`;
    const recent = entries.filter((e) => e.dateKey >= cutoffKey);
    const waterDays = recent.filter((e) => isCheckInItemLogged(e, 'hydration'));
    const sleepDays = recent.filter((e) => isCheckInItemLogged(e, 'sleep'));
    const avgWater = waterDays.length
      ? (waterDays.reduce((s, e) => s + e.hydrationGlasses, 0) / waterDays.length).toFixed(1)
      : '–';
    const avgSleep = sleepDays.length
      ? (sleepDays.reduce((s, e) => s + e.sleepHours, 0) / sleepDays.length).toFixed(1)
      : '–';
    const signalMap = new Map<string, number>();
    const tagMap = new Map<string, number>();
    recent.forEach((e) => {
      if (isCheckInItemLogged(e, 'signals')) {
        e.signals.forEach((sig) => signalMap.set(sig, (signalMap.get(sig) || 0) + 1));
      }
      if (isCheckInItemLogged(e, 'mood')) {
        (e.journalTags || []).forEach((t) => tagMap.set(t, (tagMap.get(t) || 0) + 1));
      }
    });
    const topSignals = Array.from(signalMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    const topTags = Array.from(tagMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    return { count: recent.length, avgWater, avgSleep, topSignals, topTags };
  }, [entries]);

  const trackerHighlights = useMemo(() => {
    const today = toLocalDateKey(new Date());
    const cutoff = new Date();
    cutoff.setHours(0, 0, 0, 0);
    cutoff.setDate(cutoff.getDate() - 13);
    const cutoffKey = toLocalDateKey(cutoff);
    const items: Array<{ label: string; value: string; flagged?: boolean }> = [];

    if (trackerData.supplements.length > 0) {
      const doseSummary = getDailyDoseSummary(trackerData.supplements, today, today);
      items.push({
        label: 'Supplements & meds',
        value: `${doseSummary.takenDoses}/${doseSummary.totalDoses} doses taken today`,
      });
    }

    const upcomingAppt = [...trackerData.appointments]
      .filter((a) => a.dateKey >= today)
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey))[0];
    if (upcomingAppt) {
      items.push({
        label: 'Next appointment',
        value: `${upcomingAppt.dateKey} · ${upcomingAppt.title}`,
      });
    } else if (trackerData.appointments.length > 0) {
      const recentAppt = [...trackerData.appointments].sort((a, b) =>
        b.dateKey.localeCompare(a.dateKey)
      )[0];
      items.push({
        label: 'Recent appointment',
        value: `${recentAppt.dateKey} · ${recentAppt.title}`,
      });
    }

    if (profile.stage === 'ttc') {
      const lengths = computeCycleLengths(trackerData.periods);
      if (lengths.length > 0) {
        const avg = Math.round(lengths.reduce((s, n) => s + n, 0) / lengths.length);
        items.push({
          label: 'Cycle length',
          value: `Avg ${avg} days (${lengths.length} interval${lengths.length === 1 ? '' : 's'})`,
        });
      } else if (trackerData.periods.length > 0) {
        items.push({
          label: 'Periods logged',
          value: `${trackerData.periods.length} cycle start date logged`,
        });
      }
      const recentBbt = trackerData.bbtLogs.filter((b) => b.dateKey >= cutoffKey);
      if (recentBbt.length > 0) {
        items.push({
          label: 'BBT readings (14d)',
          value: `${recentBbt.length} reading${recentBbt.length === 1 ? '' : 's'}`,
        });
      }
      const recentOpk = [...trackerData.opkLogs]
        .filter((o) => o.dateKey >= cutoffKey)
        .sort((a, b) => b.dateKey.localeCompare(a.dateKey))[0];
      if (recentOpk) {
        items.push({
          label: 'Latest OPK & mucus',
          value: `OPK ${recentOpk.opk} · ${recentOpk.mucus.replace('_', ' ')}`,
        });
      }
      const recentPcod = trackerData.pcodCues.filter((c) => c.dateKey >= cutoffKey);
      if (recentPcod.length > 0) {
        items.push({
          label: 'PCOD / PCOS cues (14d)',
          value: `${recentPcod.length} day${recentPcod.length === 1 ? '' : 's'} logged`,
        });
      }
    }

    if (profile.stage === 'pregnant') {
      const latestWeight = [...trackerData.weights].sort((a, b) =>
        b.dateKey.localeCompare(a.dateKey)
      )[0];
      if (latestWeight) {
        items.push({
          label: 'Latest weight',
          value: `${latestWeight.kg.toFixed(1)} kg (${latestWeight.dateKey})`,
        });
      }
      const latestVital = [...trackerData.vitals].sort((a, b) =>
        b.dateKey.localeCompare(a.dateKey)
      )[0];
      if (latestVital) {
        const cue = evaluateVitalsSafetyCue(latestVital, config.vitalsThresholds);
        const parts: string[] = [];
        if (latestVital.systolic && latestVital.diastolic) {
          parts.push(`BP ${latestVital.systolic}/${latestVital.diastolic}`);
        }
        if (latestVital.bloodSugar) {
          parts.push(
            `Sugar ${latestVital.bloodSugar} mg/dL${
              latestVital.sugarContext ? ` (${latestVital.sugarContext.replace('_', ' ')})` : ''
            }`
          );
        }
        items.push({
          label: 'Latest BP / sugar',
          value: `${parts.join(' · ')}${cue ? ' · Review with doctor' : ''}`,
          flagged: Boolean(cue),
        });
      }
      const recentTriggers = trackerData.triggers.filter((t) => t.dateKey >= cutoffKey);
      if (recentTriggers.length > 0) {
        items.push({
          label: 'Food / acidity notes (14d)',
          value: `${recentTriggers.length} ${recentTriggers.length === 1 ? 'entry' : 'entries'}`,
        });
      }
      if (kickSessions.length > 0) {
        const latest = kickSessions[0];
        items.push({
          label: 'Latest movement session',
          value: `${latest.count} movements in ${Math.max(1, Math.round(latest.durationSec / 60))}m`,
        });
      }
      const packed = trackerData.hospitalBag.filter((i) => i.packed).length;
      if (packed > 0) {
        items.push({
          label: 'Hospital bag',
          value: `${packed}/${trackerData.hospitalBag.length} packed`,
        });
      }
    }

    if (profile.stage === 'postpartum') {
      const todayFeeds = trackerData.feedings.filter((f) => f.dateKey === today);
      if (todayFeeds.length > 0 || trackerData.feedings.length > 0) {
        items.push({
          label: 'Feedings',
          value: `${todayFeeds.length} today · ${trackerData.feedings.filter((f) => f.dateKey >= cutoffKey).length} in 14d`,
        });
      }
      const todayDiapers = trackerData.diapers.filter((d) => d.dateKey === today);
      if (todayDiapers.length > 0) {
        const wet = todayDiapers.filter((d) => d.kind === 'wet' || d.kind === 'both').length;
        const dirty = todayDiapers.filter((d) => d.kind === 'dirty' || d.kind === 'both').length;
        items.push({
          label: 'Diapers today',
          value: `${wet} wet · ${dirty} dirty`,
        });
      }
      const latestLochia = [...trackerData.lochiaLogs].sort((a, b) =>
        b.dateKey.localeCompare(a.dateKey)
      )[0];
      if (latestLochia) {
        const cue = evaluateLochiaSafetyCue(latestLochia);
        items.push({
          label: 'Recovery bleeding',
          value: `${latestLochia.flow} (${latestLochia.dateKey})${cue ? ' · Prompt check advised' : ''}`,
          flagged: Boolean(cue),
        });
      }
      const latestWellbeing = [...trackerData.wellbeingLogs].sort((a, b) =>
        b.dateKey.localeCompare(a.dateKey)
      )[0];
      if (latestWellbeing) {
        const labelMap = {
          steady: 'Steady',
          mostly_okay: 'Mostly okay',
          tired_heavy: 'Tired / heavy',
          struggling: 'Struggling',
        } as const;
        items.push({
          label: 'Emotional wellbeing',
          value: `${labelMap[latestWellbeing.feeling]} (${latestWellbeing.dateKey})`,
          flagged:
            latestWellbeing.feeling === 'tired_heavy' ||
            latestWellbeing.feeling === 'struggling',
        });
      }
    }

    return items;
  }, [trackerData, profile.stage, kickSessions]);

  const savedItems = [
    ...config.recipes.filter((r) => savedIds.includes(r.id)).map((r) => ({
      id: r.id,
      kind: 'Recipe' as const,
      title: r.title,
      onClick: () => onOpenRecipe(r.id),
    })),
    ...config.articles.filter((a) => savedIds.includes(a.id)).map((a) => ({
      id: a.id,
      kind: 'Article' as const,
      title: a.title,
      onClick: () => onOpenArticle(a.id),
    })),
    ...config.reels.filter((v) => savedIds.includes(v.id)).map((v) => ({
      id: v.id,
      kind: 'Reel' as const,
      title: v.title,
      onClick: () => onOpenReel(v.id),
    })),
  ];

  const filteredSaved =
    savedFilter === 'all'
      ? savedItems
      : savedItems.filter((item) => item.kind === savedFilter);

  const enrolled = config.programs.filter((p) => enrolledProgramIds.includes(p.id));

  const handleCopySummary = () => {
    const lines = [
      `eazyPregnancy Personal Check-In Summary — ${profile.name}`,
      `Stage: ${meta.label}${weekInfo ? ` (Week ${weekInfo.week})` : ''}`,
      `Days logged: ${summaryStats.count}`,
      `Average hydration: ${summaryStats.avgWater} glasses/day`,
      `Average rest: ${summaryStats.avgSleep} hrs/night`,
      summaryStats.topSignals.length
        ? `Frequent signals: ${summaryStats.topSignals.map(([k, v]) => `${k} (${v}d)`).join(', ')}`
        : 'Frequent signals: None logged',
      summaryStats.topTags.length
        ? `Journal themes (local tags only): ${summaryStats.topTags.map(([k, v]) => `${k} (${v}d)`).join(', ')}`
        : '',
      trackerHighlights.length
        ? `Stage tracker highlights:\n${trackerHighlights.map((h) => `- ${h.label}: ${h.value}`).join('\n')}`
        : '',
      driftAlerts.length
        ? `Observed baseline patterns:\n${driftAlerts.map((d) => `- ${d.observation}`).join('\n')}`
        : '',
      doctorQuestions.length
        ? `Questions for doctor:\n${doctorQuestions.map((q) => `- ${q}`).join('\n')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(lines).catch(() => {});
    }
    setCopiedToast(true);
    window.setTimeout(() => setCopiedToast(false), 1800);
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(
      {
        profile,
        checkIns,
        kickSessions,
        trackerData,
        hiddenTrackerIds,
        savedIds,
        enrolledProgramIds,
        enrollments,
        doctorQuestions,
        doctorPhone,
        reminderTime,
        smartReminderEnabled,
        journalSafetyGateEnabled,
        onDevicePersonalization,
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eazypregnancy-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleAddQ = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newQuestion.trim();
    if (!trimmed) return;
    onAddDoctorQuestion(trimmed);
    setNewQuestion('');
  };

  return (
    <div className="px-4 pt-4 pb-6 space-y-5 relative">

      {/* Profile Header */}
      <section className="bg-white border border-[#EAE1EE] rounded-[24px] p-4 space-y-3.5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[12px] font-medium text-[#6E4378]">
              {meta.label}
              {weekInfo ? ` · Week ${weekInfo.week}` : ''}
            </p>
            <h2 className="font-serif text-[22px] text-[#2D2630] mt-0.5">
              {profile.name}
              {profile.partnerName ? ` & ${profile.partnerName}` : ''}
            </h2>
            <p className="text-[12.5px] text-[#7D7184] tabular-nums mt-0.5">
              {profile.phone}
            </p>
          </div>
          <button
            type="button"
            onClick={onEditOnboarding}
            className="min-h-[38px] px-3 rounded-xl bg-[#F3EDF5] text-[#4A2B52] text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#EAE0EE] transition-colors shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Edit</span>
          </button>
        </div>

        <div className="pt-3 border-t border-[#F2EBF5] grid grid-cols-3 gap-2 text-center">
          <div>
            <p className="text-[18px] font-semibold text-[#2D2630] tabular-nums">
              {entries.length}
            </p>
            <p className="text-[11.5px] text-[#7D7184]">Check-ins</p>
          </div>
          <div>
            <p className="text-[18px] font-semibold text-[#2D2630] tabular-nums">
              {savedItems.length}
            </p>
            <p className="text-[11.5px] text-[#7D7184]">Saved</p>
          </div>
          <div>
            <p className="text-[18px] font-semibold text-[#2D2630] tabular-nums">
              {enrolled.length}
            </p>
            <p className="text-[11.5px] text-[#7D7184]">Programs</p>
          </div>
        </div>
      </section>

      {/* Doctor Visit Summary Card */}
      <button
        type="button"
        onClick={() => setSummaryOpen(true)}
        className="w-full text-left bg-[#F3EDF5] hover:bg-[#ECE2F0] rounded-[22px] p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-10 h-10 rounded-full bg-white text-[#6E4378] flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[14.5px] font-semibold text-[#2D2630]">
              Doctor visit summary
            </p>
            <p className="text-[12px] text-[#5F5466] truncate">
              14-day averages, signals & questions to ask
            </p>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-[#6E4378] shrink-0" />
      </button>

      {/* My Active Programs List (with empty state for new users) */}
      <section className="space-y-2.5">
        <div className="flex items-baseline justify-between">
          <h3 className="font-serif text-[18px] text-[#2D2630]">
            My active programs
          </h3>
          <button
            type="button"
            onClick={onOpenPrograms}
            className="text-[12px] font-medium text-[#6E4378] hover:underline cursor-pointer"
          >
            {enrolled.length > 0 ? 'Browse stage plans' : 'View all'}
          </button>
        </div>
        {enrolled.length > 0 ? (
          <div className="bg-white border border-[#EAE1EE] rounded-[22px] divide-y divide-[#F4EEF7] overflow-hidden">
            {enrolled.map((program) => {
              const isCurrentStage = program.stages.includes(profile.stage);
              const recurring = isRecurringProgram(program);
              const slot = enrollments[program.id]?.slotLabel || 'Evening · 5:30 PM';
              const steps = program.timeline || [];
              const doneCount = (enrollments[program.id]?.completedStepIds || []).filter(
                (id) => steps.some((s) => s.id === id)
              ).length;
              const pct = steps.length > 0 ? Math.round((doneCount / steps.length) * 100) : 0;
              return (
                <div key={program.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p
                        className={`text-[11px] font-medium ${
                          isCurrentStage ? 'text-[#446B5C]' : 'text-[#8C6E42]'
                        }`}
                      >
                        {isCurrentStage ? 'Current stage plan' : 'Earlier stage plan'}
                      </p>
                      <p className="font-serif text-[17px] leading-[1.2] text-[#2D2630] mt-0.5">
                        {program.title}
                      </p>
                      <p className="text-[12px] text-[#7D7184] mt-0.5">
                        {recurring
                          ? slot
                          : `One-time meal chart · Follow-up: ${slot}`}
                      </p>
                    </div>
                  </div>
                  {steps.length > 0 && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11.5px] text-[#5F5466] tabular-nums">
                        <span>Timeline progress</span>
                        <span className="font-medium text-[#446B5C]">
                          {doneCount}/{steps.length} done ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#EDF3F0] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#446B5C] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )}
                  <div className="flex items-center gap-3 pt-0.5">
                    {isCurrentStage && (
                      <button
                        type="button"
                        onClick={() => onManageProgram(program.id)}
                        className="text-[12.5px] font-medium text-[#6E4378] hover:underline cursor-pointer"
                      >
                        {steps.length > 0
                          ? 'Open timeline'
                          : recurring
                            ? 'Change slot'
                            : 'View milestones'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onUnenrollProgram(program.id)}
                      className="text-[12.5px] font-medium text-[#9E3A4B] hover:underline cursor-pointer"
                    >
                      Remove plan
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white border border-dashed border-[#D9CBE0] rounded-[22px] p-4 flex items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <span className="w-10 h-10 rounded-2xl bg-[#F3EDF5] text-[#6E4378] flex items-center justify-center shrink-0">
                <Package className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-[#2D2630]">
                  No programs yet
                </p>
                <p className="text-[12px] leading-[1.45] text-[#6B5F72] mt-0.5">
                  Daily checklists and live session slots appear here once you enroll.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenPrograms}
              className="min-h-[38px] px-3.5 rounded-full bg-[#6E4378] hover:bg-[#5A3563] text-white text-[12px] font-medium shrink-0 cursor-pointer transition-colors"
            >
              Browse
            </button>
          </div>
        )}
      </section>

      {/* Next Scheduled Session (current stage only) */}
      {nextSession && (
        <section className="bg-white border border-[#EAE1EE] rounded-[22px] p-4 space-y-2">
          <div className="flex items-center justify-between text-[12px]">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#446B5C]">
              <CalendarClock className="w-3.5 h-3.5" />
              <span>Next scheduled class</span>
            </span>
            <button
              type="button"
              onClick={onOpenPrograms}
              className="text-[#6E4378] font-medium hover:underline cursor-pointer"
            >
              Manage
            </button>
          </div>
          <p className="font-serif text-[18px] text-[#2D2630]">
            {nextSession.sessionTitle}
          </p>
          <p className="text-[12.5px] text-[#6B5F72]">
            {nextSession.dayLabel} · {nextSession.timeLabel} · {nextSession.shortTitle}
          </p>
        </section>
      )}

      {/* Daily reminder preference + Contextual Bandit Smart Timing */}
      <section className="bg-white border border-[#EAE1EE] rounded-[22px] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-[#2D2630]">
            <Bell className="w-4 h-4 text-[#6E4378]" />
            <span>Smart timing nudges</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={smartReminderEnabled}
            aria-label="Toggle smart reminder timing"
            onClick={onToggleSmartReminder}
            className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
              smartReminderEnabled ? 'bg-[#6E4378]' : 'bg-[#D6CBD9]'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                smartReminderEnabled ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {REMINDER_SLOTS.map((slot) => {
            const active =
              smartReminderEnabled && slot !== 'Off'
                ? banditInfo.recommendedSlot === slot
                : reminderTime === slot;
            return (
              <button
                key={slot}
                type="button"
                onClick={() => onSelectManualReminderTime(slot)}
                className={`min-h-[42px] rounded-xl text-[11.5px] font-medium cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#6E4378] text-white'
                    : 'bg-[#F6F2F7] text-[#5F5466]'
                }`}
              >
                {slot}
              </button>
            );
          })}
        </div>

        {smartReminderEnabled && (
          <div className="bg-[#FAF7FB] rounded-xl p-3 space-y-2 text-[12px]">
            <p className="text-[#4F4554] leading-[1.45]">
              {banditInfo.reason}
            </p>
            {banditInfo.pausedByFatigue ? (
              <button
                type="button"
                onClick={onResumeReminders}
                className="min-h-[34px] px-3 rounded-full bg-[#6E4378] text-white text-[11.5px] font-medium cursor-pointer"
              >
                Resume gentle nudges
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onBanditFeedback(banditInfo.recommendedSlot, 'complete')}
                  className="min-h-[32px] px-3 rounded-full bg-[#F1F6F3] text-[#2B493E] text-[11.5px] font-medium cursor-pointer"
                >
                  Good time (+1)
                </button>
                <button
                  type="button"
                  onClick={() => onBanditFeedback(banditInfo.recommendedSlot, 'ignore')}
                  className="min-h-[32px] px-3 rounded-full bg-white border border-[#E5DAE9] text-[#6B5F72] text-[11.5px] font-medium cursor-pointer"
                >
                  Skip nudge
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Doctor Phone & Safety Settings */}
      <section className="bg-white border border-[#EAE1EE] rounded-[22px] p-4 space-y-3.5">
        <div className="space-y-1.5">
          <label
            htmlFor="doctor-phone-input"
            className="flex items-center gap-2 text-[13.5px] font-semibold text-[#2D2630]"
          >
            <Phone className="w-4 h-4 text-[#6E4378]" />
            <span>My doctor / clinic phone</span>
          </label>
          <input
            id="doctor-phone-input"
            type="tel"
            value={doctorPhone}
            onChange={(e) => onChangeDoctorPhone(e.target.value)}
            placeholder="+91 98XXX XXXXX (for 1-tap urgent call)"
            className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#FAF7FB] border border-[#E5DAE9] focus:border-[#6E4378] text-[13px] text-[#2D2630] tabular-nums focus:outline-none"
          />
        </div>

        <div className="pt-3 border-t border-[#F2EBF5] flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-[13.5px] font-semibold text-[#2D2630]">
              <ShieldCheck className="w-4 h-4 text-[#446B5C]" />
              <span>Local phrase safety check</span>
            </div>
            <p className="text-[12px] leading-[1.45] text-[#6B5F72]">
              Opt-in deterministic check on journal notes for urgent phrases. Runs strictly offline.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={journalSafetyGateEnabled}
            aria-label="Toggle local phrase safety check"
            onClick={onToggleJournalSafetyGate}
            className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
              journalSafetyGateEnabled ? 'bg-[#446B5C]' : 'bg-[#D6CBD9]'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                journalSafetyGateEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="pt-3 border-t border-[#F2EBF5] flex items-start justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-[13.5px] font-semibold text-[#2D2630]">
              <Cpu className="w-4 h-4 text-[#6E4378]" />
              <span>On-device personalisation</span>
            </div>
            <p className="text-[12px] leading-[1.45] text-[#6B5F72]">
              Ranks programs, recipes, reads, reels, and drift notes locally with zero uploads.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={onDevicePersonalization}
            aria-label="Toggle on-device personalisation"
            onClick={onTogglePersonalization}
            className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer ${
              onDevicePersonalization ? 'bg-[#6E4378]' : 'bg-[#D6CBD9]'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                onDevicePersonalization ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Saved library with filter */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-serif text-[18px] text-[#2D2630]">
            Saved items
          </h3>
          {savedItems.length > 0 && (
            <div className="flex gap-1 text-[11.5px]">
              {(['all', 'Recipe', 'Article', 'Reel'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setSavedFilter(tab)}
                  className={`min-h-[36px] px-2.5 rounded-lg font-medium cursor-pointer ${
                    savedFilter === tab
                      ? 'bg-[#6E4378] text-white'
                      : 'text-[#6B5F72] hover:bg-[#EFE7F3]'
                  }`}
                >
                  {tab === 'all' ? 'All' : tab}
                </button>
              ))}
            </div>
          )}
        </div>
        {filteredSaved.length === 0 ? (
          <div className="bg-white border border-[#EAE1EE] rounded-[22px] p-4 text-[13px] text-[#7D7184] flex items-center gap-2.5">
            <Bookmark className="w-4 h-4 shrink-0" />
            <span>Bookmark recipes, articles, or reels to keep them handy here.</span>
          </div>
        ) : (
          <div className="bg-white border border-[#EAE1EE] rounded-[22px] divide-y divide-[#F4EEF7] overflow-hidden">
            {filteredSaved.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-1 pr-2 hover:bg-[#FCFBFD]"
              >
                <button
                  type="button"
                  onClick={item.onClick}
                  className="flex-1 min-w-0 min-h-[54px] pl-4 pr-1 py-3 flex items-center justify-between gap-2 text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-medium text-[#2D2630] truncate">
                      {item.title}
                    </p>
                    <p className="text-[11.5px] text-[#7D7184]">{item.kind}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#9A8FA1] shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => onToggleSave(item.id)}
                  aria-label={`Remove ${item.title} from saved items`}
                  className="min-h-[44px] min-w-[44px] rounded-xl text-[#6E4378] hover:bg-[#F3EDF5] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Bookmark className="w-4 h-4 fill-current" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Data, Support & Account Controls */}
      <div className="bg-white border border-[#EAE1EE] rounded-[22px] divide-y divide-[#F4EEF7] overflow-hidden">
        {hasSampleData ? (
          <button
            type="button"
            onClick={onRemoveSampleHistory}
            className="w-full min-h-[50px] px-4 flex items-center gap-3 text-[13.5px] font-medium text-[#8C4261] hover:bg-[#FAF2F5] cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Remove 6-day sample preview logs</span>
          </button>
        ) : (
          entries.length < 3 && (
            <button
              type="button"
              onClick={onLoadSampleHistory}
              className="w-full min-h-[50px] px-4 flex items-center gap-3 text-[13.5px] font-medium text-[#6E4378] hover:bg-[#FAF7FB] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Load 6-day sample check-ins (preview charts)</span>
            </button>
          )
        )}
        <button
          type="button"
          onClick={() => setSupportOpen(true)}
          className="w-full min-h-[50px] px-4 flex items-center gap-3 text-[14px] text-[#4F4554] hover:bg-[#FCFBFD] cursor-pointer"
        >
          <HelpCircle className="w-4 h-4 text-[#6E4378]" />
          <span>Medical disclaimer & support</span>
        </button>
        <button
          type="button"
          onClick={handleExportJson}
          className="w-full min-h-[50px] px-4 flex items-center gap-3 text-[14px] text-[#4F4554] hover:bg-[#FCFBFD] cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Export my local data (JSON)</span>
        </button>
        {confirmAction === 'clear' ? (
          <div className="p-4 bg-[#FDF4F5] space-y-2.5">
            <p className="text-[13px] font-medium text-[#6E1A2B]">
              Clear all saved check-in logs from this device?
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearHistory();
                  setConfirmAction(null);
                }}
                className="min-h-[40px] px-4 rounded-full bg-[#8E2A3C] text-white text-[12.5px] font-medium cursor-pointer"
              >
                Clear history
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="min-h-[40px] px-3 text-[12.5px] font-medium text-[#5F5466] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmAction('clear')}
            className="w-full min-h-[50px] px-4 flex items-center gap-3 text-[14px] text-[#6B5F72] hover:bg-[#FCFBFD] cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Clear check-in history</span>
          </button>
        )}
        {confirmAction === 'signout' ? (
          <div className="p-4 bg-[#FDF4F5] space-y-2.5">
            <p className="text-[13px] font-medium text-[#6E1A2B]">
              Sign out and remove local MVP data from this device?
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmAction(null);
                  onSignOut();
                }}
                className="min-h-[40px] px-4 rounded-full bg-[#8E2A3C] text-white text-[12.5px] font-medium cursor-pointer"
              >
                Sign out
              </button>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="min-h-[40px] px-3 text-[12.5px] font-medium text-[#5F5466] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmAction('signout')}
            className="w-full min-h-[50px] px-4 flex items-center gap-3 text-[14px] text-[#9E3A4B] hover:bg-[#FDF6F7] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign out & restart tour</span>
          </button>
        )}
      </div>

      {/* 14-Day Doctor Visit Summary Sheet */}
      {isSummaryVisible && (
        <SheetPortal>
          <div
            className="absolute inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end animate-fade-in"
            onClick={closeSummary}
          >
          <div
            className="w-full max-h-[90%] bg-white rounded-t-[28px] overflow-y-auto animate-sheet-up p-5 pb-7 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-[#DED4E3] rounded-full mx-auto -mt-1" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[12px] font-medium text-[#6E4378]">
                  Prepared privately on device
                </p>
                <h2 className="font-serif text-[23px] text-[#2D2630] mt-0.5">
                  Doctor visit summary
                </h2>
              </div>
              <button
                type="button"
                onClick={closeSummary}
                aria-label="Close summary"
                className="min-h-[40px] min-w-[40px] rounded-full bg-[#F6F2F7] flex items-center justify-center text-[#4F4554] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="bg-[#FAF7FB] rounded-2xl p-3">
                <p className="font-serif text-[22px] text-[#2D2630] tabular-nums">
                  {summaryStats.count}
                </p>
                <p className="text-[11px] text-[#7D7184]">Days logged</p>
              </div>
              <div className="bg-[#FAF7FB] rounded-2xl p-3">
                <p className="font-serif text-[22px] text-[#2D2630] tabular-nums">
                  {summaryStats.avgWater}
                </p>
                <p className="text-[11px] text-[#7D7184]">Avg glasses</p>
              </div>
              <div className="bg-[#FAF7FB] rounded-2xl p-3">
                <p className="font-serif text-[22px] text-[#2D2630] tabular-nums">
                  {summaryStats.avgSleep}
                </p>
                <p className="text-[11px] text-[#7D7184]">Avg sleep hrs</p>
              </div>
            </div>

            {driftAlerts.length > 0 && (
              <div className="bg-[#FAF2F5] border border-[#ECCFD9] rounded-2xl p-4 space-y-2">
                <p className="text-[12px] font-semibold text-[#8C4261]">
                  Personal baseline shifts noticed
                </p>
                {driftAlerts.map((alert) => (
                  <p key={alert.id} className="text-[12.5px] leading-[1.45] text-[#4C313C]">
                    · {alert.observation}
                  </p>
                ))}
              </div>
            )}

            <div className="bg-[#FAF7FB] rounded-2xl p-4 space-y-2">
              <p className="text-[12.5px] font-semibold text-[#2D2630]">
                Frequent logged signals
              </p>
              {summaryStats.topSignals.length === 0 ? (
                <p className="text-[13px] text-[#7D7184]">
                  No signals logged yet.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {summaryStats.topSignals.map(([sig, count]) => (
                    <span
                      key={sig}
                      className="px-3 py-1 rounded-full bg-white border border-[#E6DCEB] text-[12.5px] text-[#4F4554] tabular-nums"
                    >
                      {sig} · {count}d
                    </span>
                  ))}
                </div>
              )}
            </div>

            {summaryStats.topTags.length > 0 && (
              <div className="bg-[#F3EDF5] rounded-2xl p-4 space-y-2">
                <p className="text-[12.5px] font-semibold text-[#2D2630]">
                  Private journal themes (local tags only)
                </p>
                <div className="flex flex-wrap gap-2">
                  {summaryStats.topTags.map(([tag, count]) => (
                    <span
                      key={tag}
                      className="px-3 py-1 rounded-full bg-white text-[12px] text-[#5A3563] tabular-nums"
                    >
                      {tag} · {count}d
                    </span>
                  ))}
                </div>
              </div>
            )}

            {trackerHighlights.length > 0 && (
              <div className="bg-[#FAF7FB] rounded-2xl p-4 space-y-2">
                <p className="text-[12.5px] font-semibold text-[#2D2630]">
                  Stage tracker highlights
                </p>
                <div className="space-y-1.5">
                  {trackerHighlights.map((h) => (
                    <div
                      key={h.label}
                      className="flex items-start justify-between gap-3 text-[12.5px]"
                    >
                      <span className="text-[#6B5F72] shrink-0">{h.label}</span>
                      <span
                        className={`text-right tabular-nums font-medium ${
                          h.flagged ? 'text-[#8E2A3C]' : 'text-[#2D2630]'
                        }`}
                      >
                        {h.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              <p className="text-[12.5px] font-semibold text-[#2D2630]">
                Questions for my doctor
              </p>
              <form onSubmit={handleAddQ} className="flex gap-2">
                <input
                  type="text"
                  value={newQuestion}
                  onChange={(e) => setNewQuestion(e.target.value)}
                  placeholder="Add a question to remember…"
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#FAF7FB] border border-[#E5DAE9] focus:border-[#6E4378] text-[13.5px] focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Add question"
                  className="min-h-[44px] min-w-[44px] rounded-xl bg-[#6E4378] text-white flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </form>

              {doctorQuestions.length > 0 && (
                <ul className="divide-y divide-[#F0E9F3] bg-[#FAF7FB] rounded-2xl px-3.5">
                  {doctorQuestions.map((q, idx) => (
                    <li
                      key={`${q}-${idx}`}
                      className="py-2.5 flex items-center justify-between gap-2 text-[13px] text-[#3C3341]"
                    >
                      <span>{q}</span>
                      <button
                        type="button"
                        onClick={() => onRemoveDoctorQuestion(idx)}
                        aria-label="Remove question"
                        className="text-[#8C8093] hover:text-[#9E3A4B] p-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <button
              type="button"
              onClick={handleCopySummary}
              className="w-full min-h-[48px] rounded-full bg-[#6E4378] hover:bg-[#5A3563] text-white text-[14.5px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {copiedToast ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Summary copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copy summary for appointment</span>
                </>
              )}
            </button>

            <p className="text-[11.5px] text-center text-[#7D7184]">
              Organises your own check-in notes only—not a medical diagnosis or assessment.
            </p>
          </div>
        </div>
        </SheetPortal>
      )}

      {/* Medical Disclaimer, Editorial Policy & Support Sheet */}
      {supportOpen && (
        <SheetPortal>
          <div
            className="absolute inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end animate-fade-in"
            onClick={() => setSupportOpen(false)}
          >
            <div
              className="w-full max-h-[90%] bg-white rounded-t-[28px] overflow-y-auto animate-sheet-up p-5 pb-7 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-10 h-1 bg-[#DED4E3] rounded-full mx-auto -mt-1" />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[12px] font-medium text-[#6E4378]">
                    eazyPregnancy · Care & Safety
                  </p>
                  <h2 className="font-serif text-[22px] text-[#2D2630] mt-0.5">
                    Disclaimer & support
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSupportOpen(false)}
                  aria-label="Close support"
                  className="min-h-[40px] min-w-[40px] rounded-full bg-[#F6F2F7] flex items-center justify-center text-[#4F4554] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="bg-[#FDF4F5] border border-[#EED3D7] rounded-2xl p-4 space-y-2 text-[12.5px] leading-[1.55] text-[#6E2A36]">
                <p className="font-semibold text-[#5B1D29]">Medical disclaimer</p>
                <p>{config.supportInfo.disclaimerText}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <a
                    href={`tel:${sanitizeTelHref(config.supportInfo.emergencyNumber)}`}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full bg-[#8E2A3C] text-white text-[12px] font-medium"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Emergency {config.supportInfo.emergencyNumber}</span>
                  </a>
                  <a
                    href={`tel:${sanitizeTelHref(config.supportInfo.mentalHealthNumber)}`}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full bg-[#6E4378] text-white text-[12px] font-medium"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Tele-MANAS {config.supportInfo.mentalHealthNumber}</span>
                  </a>
                </div>
              </div>

              <div className="bg-[#FAF7FB] rounded-2xl p-4 space-y-2 text-[13px] text-[#4F4554]">
                <p className="font-semibold text-[#2D2630]">Contact support</p>
                <p>Email: {config.supportInfo.email}</p>
                <p>Response window: {config.supportInfo.responseWindow}</p>
                <p>Location: {config.supportInfo.location}</p>
              </div>

              <div className="bg-[#F3EDF5] rounded-2xl p-4 space-y-1.5 text-[12.5px] leading-[1.5] text-[#4F4554]">
                <p className="font-semibold text-[#2D2630]">Privacy & editorial rules</p>
                <p>
                  All check-in logs, private journal notes, tags, and local recommendations remain stored on your device. No outcome promises or invented metrics are used inside the app.
                </p>
              </div>
            </div>
          </div>
        </SheetPortal>
      )}
    </div>
  );
}
