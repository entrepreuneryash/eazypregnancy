import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart2,
  ChevronRight,
  Eye,
  EyeOff,
  FileText,
  SlidersHorizontal,
} from 'lucide-react';
import { useAdminConfig } from '../data/adminConfig';
import {
  computeCycleLengths,
  evaluateLochiaSafetyCue,
  evaluateVitalsSafetyCue,
  toLocalDateKey,
  type TrackerDefinition,
  type TrackerId,
} from '../data/trackers';
import {
  checkJournalEscalationLocal,
  isCheckInItemLogged,
} from '../utils/onDeviceAI';
import { getDailyDoseSummary } from '../utils/supplements';
import { ASSETS_3D, getTrackerArtwork } from './BrandArt';
import { LoggerModal, type CheckInRowKey } from './LoggerModal';
import { TrackerSheet } from './TrackerSheet';
import type {
  DailyCheckIn,
  KickSession,
  PlatformStyle,
  Stage,
  TrackerData,
  UserProfile,
} from '../types';

interface TrackersTabProps {
  profile: UserProfile;
  platform: PlatformStyle;
  checkIns: Record<string, DailyCheckIn>;
  kickSessions: KickSession[];
  trackerData: TrackerData;
  hiddenTrackerIds: string[];
  doctorPhone: string;
  journalSafetyGateEnabled: boolean;
  onSaveCheckIn: (entry: DailyCheckIn) => void;
  onUpdateTrackerData: (updater: (prev: TrackerData) => TrackerData) => void;
  onToggleHiddenTracker: (id: string) => void;
  onAddDoctorQuestion: (q: string) => void;
  onLoadSampleHistory: () => void;
  onOpenKickCounter: () => void;
  onOpenDoctorSummary: () => void;
}

const MOOD_LABELS: Record<DailyCheckIn['mood'], string> = {
  calm: 'Calm',
  hopeful: 'Hopeful',
  tired: 'Tired',
  tender: 'Tender',
  unsteady: 'Unsteady',
};

const WELLBEING_LABELS = {
  steady: 'Steady',
  mostly_okay: 'Mostly okay',
  tired_heavy: 'Tired / heavy',
  struggling: 'Struggling',
} as const;

const FLOW_LABELS = {
  none: 'None',
  light: 'Light',
  moderate: 'Moderate',
  heavy: 'Heavy',
} as const;

const STAGE_ACCENT: Record<
  Stage,
  { text: string; softBg: string; border: string; bar: string; heroImg: string; heroAlt: string }
> = {
  ttc: {
    text: 'text-[#915270]',
    softBg: 'bg-[#FAF2F5]',
    border: 'border-[#EDD7E1]',
    bar: 'bg-[#915270]',
    heroImg: ASSETS_3D.trackerFertilityCycle,
    heroAlt: '3D terracotta calendar block and ceramic lotus bud for fertility tracking',
  },
  pregnant: {
    text: 'text-[#6E4378]',
    softBg: 'bg-[#F3EDF5]',
    border: 'border-[#E6DCEB]',
    bar: 'bg-[#6E4378]',
    heroImg: ASSETS_3D.trackerPrenatalBody,
    heroAlt: '3D folded hospital tote and plum yoga cushion for pregnancy tracking',
  },
  postpartum: {
    text: 'text-[#446B5C]',
    softBg: 'bg-[#F1F6F3]',
    border: 'border-[#D8E6DF]',
    bar: 'bg-[#446B5C]',
    heroImg: ASSETS_3D.trackerBabyCare,
    heroAlt: '3D frosted feeding bottle, sage swaddle, and wooden rattle for postpartum care',
  },
};

const STAGE_PRIORITY_IDS: Record<Stage, TrackerId[]> = {
  ttc: [
    'signals',
    'periods',
    'opk',
    'hydration',
    'sleep',
    'mood',
    'bbt',
    'pcod_cues',
    'intimacy',
    'movement',
    'supplements',
    'appointments',
  ],
  pregnant: [
    'signals',
    'kick_counter',
    'vitals',
    'hydration',
    'sleep',
    'mood',
    'movement',
    'weight',
    'triggers',
    'pelvic_prenatal',
    'hospital_bag',
    'supplements',
    'appointments',
  ],
  postpartum: [
    'feedings',
    'diapers',
    'baby_sleep',
    'lochia',
    'wellbeing',
    'signals',
    'sleep',
    'hydration',
    'mood',
    'movement',
    'pelvic_postpartum',
    'supplements',
    'appointments',
  ],
};

const BAND_HEADLINES: Record<
  Stage,
  { grid: string; vertical: string; rail: string }
> = {
  ttc: {
    grid: 'Start with today’s cycle checks',
    vertical: 'Daily rhythm & rest',
    rail: 'More fertility logs',
  },
  pregnant: {
    grid: 'Priority checks for today',
    vertical: 'Daily hydration, rest & mood',
    rail: 'More pregnancy trackers',
  },
  postpartum: {
    grid: 'Baby’s essentials right now',
    vertical: 'Your recovery & wellbeing',
    rail: 'More daily & care logs',
  },
};

const SHORT_GRID_TITLE: Partial<Record<TrackerId, string>> = {
  signals: 'Body signals',
  kick_counter: 'Kick counter',
  vitals: 'BP & sugar',
  periods: 'Periods',
  opk: 'Mucus & OPK',
  bbt: 'BBT temp',
  pcod_cues: 'PCOD cues',
  hospital_bag: 'Hospital bag',
  pelvic_prenatal: 'Pelvic floor',
  pelvic_postpartum: 'Pelvic floor',
  supplements: 'Supplements',
  appointments: 'Visits & labs',
  baby_sleep: 'Baby sleep',
  feedings: 'Feedings',
  diapers: 'Diapers',
  lochia: 'Recovery',
  wellbeing: 'Wellbeing',
  hydration: 'Hydration',
  sleep: 'Rest & sleep',
  mood: 'Mood & note',
  movement: 'Movement',
  triggers: 'Food triggers',
  weight: 'Weight log',
  intimacy: 'Intimacy',
};

function getLast7DateKeys(): string[] {
  const keys: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    keys.push(toLocalDateKey(d));
  }
  return keys;
}

function formatDurationCompact(totalMin: number): string {
  if (totalMin < 60) return `${totalMin}m`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function formatShortDate(dateKey: string): string {
  const parsed = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateKey;
  return parsed.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

interface CardStatus {
  summary: string;
  hasValue: boolean;
  tone?: 'neutral' | 'alert' | 'warn';
  progressPct?: number;
  miniDots?: boolean[];
}

function TrackerThumb({
  trackerId,
  tone,
}: {
  trackerId: TrackerId;
  tone?: 'neutral' | 'alert' | 'warn';
}) {
  const art = getTrackerArtwork(trackerId);
  const [failed, setFailed] = useState(false);

  if (tone === 'alert' || tone === 'warn') {
    return (
      <span
        className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
          tone === 'alert'
            ? 'bg-[#FCEBED] text-[#8E2A3C]'
            : 'bg-[#FBF1E1] text-[#8A5A19]'
        }`}
      >
        <AlertTriangle className="w-5 h-5" />
      </span>
    );
  }

  return (
    <span className="w-12 h-12 rounded-2xl overflow-hidden bg-[#F4EEF6] border border-[#EAE1EE] flex items-center justify-center shrink-0">
      {!failed ? (
        <img
          src={art.src}
          alt={art.alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <Activity className="w-5 h-5 text-[#6E4378]" />
      )}
    </span>
  );
}

export function TrackersTab({
  profile,
  platform,
  checkIns,
  kickSessions,
  trackerData,
  hiddenTrackerIds,
  doctorPhone,
  journalSafetyGateEnabled,
  onSaveCheckIn,
  onUpdateTrackerData,
  onToggleHiddenTracker,
  onAddDoctorQuestion,
  onLoadSampleHistory,
  onOpenKickCounter,
  onOpenDoctorSummary,
}: TrackersTabProps) {
  const { config } = useAdminConfig();
  const todayKey = useMemo(() => toLocalDateKey(new Date()), []);
  const last7Keys = useMemo(() => getLast7DateKeys(), []);
  const todayEntry = checkIns[todayKey] || null;
  const stageMeta = config.stageMeta[profile.stage];
  const accent = STAGE_ACCENT[profile.stage];
  const weekNum = profile.pregnancyWeek || 12;

  const [customizeMode, setCustomizeMode] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [activeLogger, setActiveLogger] = useState<{
    rowKey: CheckInRowKey;
    title: string;
    initialMode: 'log' | 'history';
  } | null>(null);
  const [activeTrackerSheet, setActiveTrackerSheet] = useState<{
    trackerId: TrackerId;
    title: string;
    initialMode: 'log' | 'history';
  } | null>(null);

  const stageEligible = useMemo(() => {
    const filtered = config.trackers.filter(
      (t) =>
        t.enabled &&
        t.stages.includes(profile.stage) &&
        (!t.minWeek || weekNum >= t.minWeek)
    );
    // Strict deduplication by tracker id so one tracker can never appear twice
    const seen = new Set<string>();
    const unique: typeof filtered = [];
    for (const item of filtered) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        unique.push(item);
      }
    }
    const order = new Map(
      STAGE_PRIORITY_IDS[profile.stage].map((id, idx) => [id, idx])
    );
    return unique.sort(
      (a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999)
    );
  }, [config.trackers, profile.stage, weekNum]);

  const visibleTrackers = useMemo(
    () =>
      customizeMode
        ? stageEligible
        : stageEligible.filter(
            (t) => !(t.optional && hiddenTrackerIds.includes(t.id))
          ),
    [stageEligible, customizeMode, hiddenTrackerIds]
  );

  // Disjoint slices from one deduplicated ordered list -> every tracker renders exactly once
  const gridTrackers = visibleTrackers.slice(0, 3);
  const verticalTrackers = visibleTrackers.slice(3, 6);
  const railTrackers = visibleTrackers.slice(6);
  const bandHeadlines = BAND_HEADLINES[profile.stage];

  const hiddenCount = stageEligible.filter(
    (t) => t.optional && hiddenTrackerIds.includes(t.id)
  ).length;

  const hasUrgentSignalToday = useMemo(() => {
    if (!todayEntry) return false;
    const allRules = [
      ...config.redFlags.ttc,
      ...config.redFlags.pregnant,
      ...config.redFlags.postpartum,
    ];
    if (
      isCheckInItemLogged(todayEntry, 'signals') &&
      todayEntry.signals.some((sig) => allRules.some((r) => r.label === sig))
    ) {
      return true;
    }
    if (
      journalSafetyGateEnabled &&
      isCheckInItemLogged(todayEntry, 'mood') &&
      todayEntry.note &&
      checkJournalEscalationLocal(todayEntry.note, profile.stage)
    ) {
      return true;
    }
    return false;
  }, [todayEntry, journalSafetyGateEnabled, profile.stage, config.redFlags]);

  const cycleLengths = useMemo(
    () => computeCycleLengths(trackerData.periods),
    [trackerData.periods]
  );

  const getStatus = (def: TrackerDefinition): CardStatus => {
    switch (def.id) {
      case 'mood': {
        const logged = isCheckInItemLogged(todayEntry, 'mood');
        return {
          summary: logged ? `${MOOD_LABELS[todayEntry!.mood]} today` : 'Tap to log mood & note',
          hasValue: logged,
          miniDots: last7Keys.map((k) => isCheckInItemLogged(checkIns[k], 'mood')),
        };
      }
      case 'hydration': {
        const logged = isCheckInItemLogged(todayEntry, 'hydration');
        return {
          summary: logged ? `${todayEntry!.hydrationGlasses} glasses today` : 'Tap to log glasses',
          hasValue: logged,
          miniDots: last7Keys.map((k) => isCheckInItemLogged(checkIns[k], 'hydration')),
        };
      }
      case 'sleep': {
        const logged = isCheckInItemLogged(todayEntry, 'sleep');
        return {
          summary: logged ? `${todayEntry!.sleepHours} hrs last night` : 'Tap to log rest hours',
          hasValue: logged,
          miniDots: last7Keys.map((k) => isCheckInItemLogged(checkIns[k], 'sleep')),
        };
      }
      case 'movement': {
        const logged = isCheckInItemLogged(todayEntry, 'movement');
        return {
          summary: logged
            ? todayEntry!.movementDone
              ? 'Gentle movement done'
              : 'Rest day logged'
            : 'Tap to log movement',
          hasValue: logged,
          miniDots: last7Keys.map((k) => isCheckInItemLogged(checkIns[k], 'movement')),
        };
      }
      case 'signals': {
        const logged = isCheckInItemLogged(todayEntry, 'signals');
        if (hasUrgentSignalToday) {
          return {
            summary: 'Urgent signal noted today',
            hasValue: true,
            tone: 'alert',
            miniDots: last7Keys.map((k) => isCheckInItemLogged(checkIns[k], 'signals')),
          };
        }
        return {
          summary: logged
            ? todayEntry!.signals.length > 0
              ? `${todayEntry!.signals.slice(0, 2).join(', ')}${
                  todayEntry!.signals.length > 2 ? ` +${todayEntry!.signals.length - 2}` : ''
                }`
              : todayEntry!.cyclePhase
                ? `${todayEntry!.cyclePhase} · Calm`
                : 'No signals today'
            : def.subtitle,
          hasValue: logged,
          miniDots: last7Keys.map((k) => isCheckInItemLogged(checkIns[k], 'signals')),
        };
      }
      case 'supplements': {
        const meds = trackerData.supplements;
        if (meds.length === 0) return { summary: 'Set up medicines & alarms', hasValue: false };
        const doseSummary = getDailyDoseSummary(meds, todayKey, todayKey);
        return {
          summary: `${doseSummary.takenDoses}/${doseSummary.totalDoses} doses taken`,
          hasValue: doseSummary.takenDoses > 0,
          progressPct: doseSummary.progressPct,
        };
      }
      case 'appointments': {
        const upcoming = [...trackerData.appointments]
          .filter((a) => a.dateKey >= todayKey)
          .sort((a, b) => a.dateKey.localeCompare(b.dateKey))[0];
        if (upcoming) {
          return {
            summary: `Next: ${formatShortDate(upcoming.dateKey)} · ${upcoming.title}`,
            hasValue: true,
          };
        }
        const total = trackerData.appointments.length;
        return {
          summary: total > 0 ? `${total} visit${total === 1 ? '' : 's'} recorded` : 'Save scans & clinic dates',
          hasValue: total > 0,
        };
      }
      case 'periods': {
        if (cycleLengths.length > 0) {
          const avg = Math.round(cycleLengths.reduce((s, n) => s + n, 0) / cycleLengths.length);
          return { summary: `Avg ${avg} days · ${trackerData.periods.length} logged`, hasValue: true };
        }
        const count = trackerData.periods.length;
        return {
          summary: count === 1 ? '1 cycle logged (add next for length)' : 'Log period start dates',
          hasValue: count > 0,
        };
      }
      case 'bbt': {
        const latest = [...trackerData.bbtLogs].sort((a, b) => b.dateKey.localeCompare(a.dateKey))[0];
        return {
          summary: latest
            ? `Latest: ${latest.temp.toFixed(1)}°${latest.unit} (${formatShortDate(latest.dateKey)})`
            : 'Morning reading before rising',
          hasValue: Boolean(latest),
          miniDots: last7Keys.map((k) => trackerData.bbtLogs.some((b) => b.dateKey === k)),
        };
      }
      case 'opk': {
        const latest = [...trackerData.opkLogs].sort((a, b) => b.dateKey.localeCompare(a.dateKey))[0];
        return {
          summary: latest
            ? `OPK ${latest.opk} · ${latest.mucus.replace('_', ' ')}`
            : 'Log mucus & strip cue',
          hasValue: Boolean(latest),
        };
      }
      case 'pcod_cues': {
        const todayCue = trackerData.pcodCues.find((c) => c.dateKey === todayKey);
        if (todayCue) {
          return {
            summary:
              todayCue.cues.length > 0
                ? `${todayCue.cues.length} cue${todayCue.cues.length === 1 ? '' : 's'} logged today`
                : 'Steady day noted',
            hasValue: true,
          };
        }
        return {
          summary:
            trackerData.pcodCues.length > 0
              ? `${trackerData.pcodCues.length} day${trackerData.pcodCues.length === 1 ? '' : 's'} tracked`
              : 'Cravings, skin & energy dips',
          hasValue: trackerData.pcodCues.length > 0,
        };
      }
      case 'intimacy': {
        const todayLogged = trackerData.intimacyLogs.some((i) => i.dateKey === todayKey && i.logged);
        const total = trackerData.intimacyLogs.filter((i) => i.logged).length;
        return {
          summary: todayLogged
            ? 'Noted privately today'
            : total > 0
              ? `${total} private note${total === 1 ? '' : 's'}`
              : 'Optional private checkmark',
          hasValue: todayLogged || total > 0,
        };
      }
      case 'weight': {
        const latest = [...trackerData.weights].sort((a, b) => b.dateKey.localeCompare(a.dateKey))[0];
        return {
          summary: latest
            ? `Latest: ${latest.kg.toFixed(1)} kg (${formatShortDate(latest.dateKey)})`
            : 'Optional clinic-guided log',
          hasValue: Boolean(latest),
        };
      }
      case 'vitals': {
        const latest = [...trackerData.vitals].sort((a, b) => b.dateKey.localeCompare(a.dateKey))[0];
        if (!latest) return { summary: 'Add home or clinic readings', hasValue: false };
        const cue = evaluateVitalsSafetyCue(latest, config.vitalsThresholds);
        const parts: string[] = [];
        if (latest.systolic && latest.diastolic) parts.push(`BP ${latest.systolic}/${latest.diastolic}`);
        if (latest.bloodSugar) parts.push(`${latest.bloodSugar} mg/dL`);
        return {
          summary: parts.join(' · ') || 'Reading saved',
          hasValue: true,
          tone: cue ? (cue.level === 'emergency' ? 'alert' : 'warn') : 'neutral',
        };
      }
      case 'triggers': {
        const total = trackerData.triggers.length;
        return {
          summary: total > 0 ? `${total} meal/cue note${total === 1 ? '' : 's'}` : 'Foods that eased or triggered',
          hasValue: total > 0,
        };
      }
      case 'pelvic_prenatal': {
        const todayItem = trackerData.pelvicPrenatal.find((p) => p.dateKey === todayKey);
        return {
          summary: todayItem
            ? `${todayItem.sessions} pause${todayItem.sessions === 1 ? '' : 's'} today`
            : 'Tap to count gentle pauses',
          hasValue: Boolean(todayItem && todayItem.sessions > 0),
        };
      }
      case 'pelvic_postpartum': {
        const todayItem = trackerData.pelvicPostpartum.find((p) => p.dateKey === todayKey);
        return {
          summary: todayItem
            ? `${todayItem.sessions} pause${todayItem.sessions === 1 ? '' : 's'} today`
            : 'Gentle breath & lift counter',
          hasValue: Boolean(todayItem && todayItem.sessions > 0),
        };
      }
      case 'kick_counter': {
        const latest = kickSessions[0];
        return {
          summary: latest
            ? `Last: ${latest.count} movements in ${Math.max(1, Math.round(latest.durationSec / 60))}m`
            : 'Tap to start calm session',
          hasValue: Boolean(latest),
        };
      }
      case 'hospital_bag': {
        const total = trackerData.hospitalBag.length;
        const packed = trackerData.hospitalBag.filter((i) => i.packed).length;
        return {
          summary: `${packed}/${total} packed`,
          hasValue: packed > 0,
          progressPct: total > 0 ? Math.round((packed / total) * 100) : 0,
        };
      }
      case 'feedings': {
        const todayFeeds = trackerData.feedings.filter((f) => f.dateKey === todayKey);
        return {
          summary:
            todayFeeds.length > 0
              ? `${todayFeeds.length} feed${todayFeeds.length === 1 ? '' : 's'} today`
              : 'Log breast, pump or formula',
          hasValue: todayFeeds.length > 0,
          miniDots: last7Keys.map((k) => trackerData.feedings.some((f) => f.dateKey === k)),
        };
      }
      case 'diapers': {
        const todayItems = trackerData.diapers.filter((d) => d.dateKey === todayKey);
        const wet = todayItems.filter((d) => d.kind === 'wet' || d.kind === 'both').length;
        const dirty = todayItems.filter((d) => d.kind === 'dirty' || d.kind === 'both').length;
        return {
          summary: todayItems.length > 0 ? `${wet} wet · ${dirty} dirty today` : 'Quick wet & dirty tally',
          hasValue: todayItems.length > 0,
        };
      }
      case 'baby_sleep': {
        const totalMin = trackerData.babySleeps
          .filter((s) => s.dateKey === todayKey)
          .reduce((sum, s) => sum + s.durationMin, 0);
        return {
          summary: totalMin > 0 ? `${formatDurationCompact(totalMin)} slept today` : 'Tap to log nap duration',
          hasValue: totalMin > 0,
        };
      }
      case 'lochia': {
        const latest = [...trackerData.lochiaLogs].sort((a, b) => b.dateKey.localeCompare(a.dateKey))[0];
        if (!latest) return { summary: 'Flow, colour & comfort check', hasValue: false };
        const cue = evaluateLochiaSafetyCue(latest);
        return {
          summary: `${FLOW_LABELS[latest.flow]} (${formatShortDate(latest.dateKey)})`,
          hasValue: true,
          tone: cue ? 'alert' : 'neutral',
        };
      }
      case 'wellbeing': {
        const latest = [...trackerData.wellbeingLogs].sort((a, b) => b.dateKey.localeCompare(a.dateKey))[0];
        if (!latest) return { summary: 'Weekly gentle reflection', hasValue: false };
        const heavy = latest.feeling === 'tired_heavy' || latest.feeling === 'struggling';
        return {
          summary: `${WELLBEING_LABELS[latest.feeling]} (${formatShortDate(latest.dateKey)})`,
          hasValue: true,
          tone: heavy ? 'warn' : 'neutral',
        };
      }
    }
  };

  const loggedTodayCount = useMemo(
    () =>
      visibleTrackers.filter((t) => {
        const s = getStatus(t);
        return s.hasValue && s.summary.toLowerCase().includes('today');
      }).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [visibleTrackers, todayEntry, trackerData, kickSessions, config.vitalsThresholds]
  );

  const handleSaveLoggerRow = (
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
    const existingSet = new Set<CheckInRowKey>(todayEntry?.completedItems || []);
    (['mood', 'hydration', 'sleep', 'signals', 'movement'] as const).forEach((k) => {
      if (isCheckInItemLogged(todayEntry, k)) existingSet.add(k);
    });
    existingSet.add(key);

    const effectiveMood = key === 'mood' ? draft.mood : todayEntry?.mood || 'calm';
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
      hydrationGlasses: key === 'hydration' ? draft.hydration : todayEntry?.hydrationGlasses ?? 6,
      sleepHours: key === 'sleep' ? draft.sleep : todayEntry?.sleepHours ?? 7,
      signals: key === 'signals' ? draft.signals : todayEntry?.signals || [],
      cyclePhase:
        profile.stage === 'ttc'
          ? key === 'signals'
            ? draft.cyclePhase
            : todayEntry?.cyclePhase || 'Fertile window'
          : undefined,
      movementDone: key === 'movement' ? draft.movementDone : todayEntry?.movementDone || false,
      note: key === 'mood' ? draft.note.trim() : todayEntry?.note || '',
      journalTags: key === 'mood' ? draft.journalTags : todayEntry?.journalTags || [],
      completedItems: Array.from(existingSet),
      savedAt: new Date().toISOString(),
    };
    onSaveCheckIn(nextEntry);
    setActiveLogger(null);
  };

  const openTracker = (def: TrackerDefinition, mode: 'log' | 'history' = 'log') => {
    if (def.sheetKind === 'logger_modal') {
      setActiveLogger({
        rowKey: def.id as CheckInRowKey,
        title: def.title,
        initialMode: mode,
      });
      return;
    }
    if (def.sheetKind === 'kick_counter') {
      onOpenKickCounter();
      return;
    }
    setActiveTrackerSheet({
      trackerId: def.id,
      title: def.title,
      initialMode: mode,
    });
  };

  const renderTrackerCard = (def: TrackerDefinition) => {
    const status = getStatus(def);
    const isHidden = Boolean(def.optional && hiddenTrackerIds.includes(def.id));
    const supportsHistoryBtn =
      def.sheetKind === 'logger_modal' ||
      def.id === 'periods' ||
      def.id === 'bbt' ||
      def.id === 'weight' ||
      def.id === 'vitals' ||
      def.id === 'feedings' ||
      def.id === 'diapers' ||
      def.id === 'baby_sleep';

    return (
      <div
        key={`${def.section}-${def.id}`}
        className={`bg-white border rounded-[22px] transition-colors ${
          status.tone === 'alert'
            ? 'border-[#E6BAC2] bg-[#FFF8F9]'
            : status.tone === 'warn'
              ? 'border-[#EBD4B4] bg-[#FFFCF6]'
              : isHidden
                ? 'border-dashed border-[#D6CBD9] opacity-65'
                : 'border-[#EAE1EE]'
        }`}
      >
        <div className="flex items-center gap-1 pr-1.5">
          <button
            type="button"
            onClick={() =>
              customizeMode && def.optional
                ? onToggleHiddenTracker(def.id)
                : openTracker(def, 'log')
            }
            className="flex-1 min-w-0 min-h-[76px] pl-3 pr-1 py-2.5 flex items-center gap-3 text-left cursor-pointer"
          >
            <TrackerThumb trackerId={def.id} tone={status.tone} />

            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-[14.5px] font-semibold text-[#2D2630] truncate">
                {def.title}
              </p>
              <p
                className={`text-[12px] truncate tabular-nums ${
                  status.tone === 'alert'
                    ? 'text-[#8E2A3C] font-medium'
                    : status.tone === 'warn'
                      ? 'text-[#8A5A19] font-medium'
                      : 'text-[#6B5F72]'
                }`}
              >
                {status.tone === 'alert'
                  ? `Review · ${status.summary}`
                  : status.tone === 'warn'
                    ? `Check · ${status.summary}`
                    : status.summary}
              </p>

              {typeof status.progressPct === 'number' && (
                <div className="h-1.5 w-full max-w-[160px] rounded-full bg-[#EFE7F3] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${accent.bar} transition-all`}
                    style={{ width: `${status.progressPct}%` }}
                  />
                </div>
              )}

              {status.miniDots && !customizeMode && (
                <div className="flex items-center gap-1 pt-0.5" aria-label="Last 7 days logged">
                  {status.miniDots.map((filled, idx) => (
                    <span
                      key={idx}
                      className={`w-1.5 h-1.5 rounded-full ${
                        filled ? accent.bar : 'bg-[#E5DAE9]'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          </button>

          {customizeMode ? (
            def.optional ? (
              <button
                type="button"
                onClick={() => onToggleHiddenTracker(def.id)}
                aria-label={isHidden ? `Show ${def.title}` : `Hide ${def.title}`}
                className={`min-h-[44px] px-3 rounded-xl text-[12px] font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  isHidden
                    ? 'bg-[#F3EDF5] text-[#6E4378]'
                    : 'bg-[#FAF7FB] text-[#5F5466]'
                }`}
              >
                {isHidden ? (
                  <>
                    <Eye className="w-3.5 h-3.5" />
                    <span>Show</span>
                  </>
                ) : (
                  <>
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Hide</span>
                  </>
                )}
              </button>
            ) : (
              <span className="pr-2.5 text-[11px] font-medium text-[#9A8FA1] shrink-0">
                Core
              </span>
            )
          ) : (
            <div className="flex items-center shrink-0">
              {supportsHistoryBtn && (
                <button
                  type="button"
                  onClick={() => openTracker(def, 'history')}
                  aria-label={`View ${def.title} history`}
                  className="min-h-[44px] min-w-[44px] rounded-xl text-[#7D7184] hover:text-[#4A2B52] hover:bg-[#F3EDF5] flex items-center justify-center cursor-pointer"
                >
                  <BarChart2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => openTracker(def, 'log')}
                aria-label={`Open ${def.title}`}
                className="min-h-[44px] min-w-[32px] pr-1 text-[#A497AB] flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderGridTile = (def: TrackerDefinition) => {
    const status = getStatus(def);
    const art = getTrackerArtwork(def.id);
    const shortTitle =
      def.id === 'signals' && profile.stage === 'ttc'
        ? 'Cycle cues'
        : SHORT_GRID_TITLE[def.id] || def.title;

    return (
      <button
        key={def.id}
        type="button"
        onClick={() => openTracker(def, 'log')}
        className={`flex flex-col text-left rounded-[20px] border p-2 transition-colors min-h-[138px] cursor-pointer ${
          status.tone === 'alert'
            ? 'border-[#E6BAC2] bg-[#FFF8F9]'
            : status.tone === 'warn'
              ? 'border-[#EBD4B4] bg-[#FFFCF6]'
              : 'border-[#EAE1EE] bg-white hover:bg-[#FCFBFD]'
        }`}
      >
        <div className="relative w-full aspect-[4/3] rounded-[14px] overflow-hidden bg-[#F4EEF6] mb-2">
          {status.tone === 'alert' || status.tone === 'warn' ? (
            <div
              className={`w-full h-full flex flex-col items-center justify-center gap-1 ${
                status.tone === 'alert'
                  ? 'bg-[#FCEBED] text-[#8E2A3C]'
                  : 'bg-[#FBF1E1] text-[#8A5A19]'
              }`}
            >
              <AlertTriangle className="w-5 h-5" />
              <span className="text-[10.5px] font-semibold">
                {status.tone === 'alert' ? 'Review' : 'Check'}
              </span>
            </div>
          ) : (
            <img
              src={art.src}
              alt={art.alt}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          )}
        </div>
        <p className="text-[12.5px] font-semibold leading-[1.2] text-[#2D2630] line-clamp-2">
          {shortTitle}
        </p>
        <p
          className={`text-[10.5px] leading-[1.25] mt-auto pt-1 truncate tabular-nums ${
            status.tone === 'alert'
              ? 'text-[#8E2A3C] font-medium'
              : status.tone === 'warn'
                ? 'text-[#8A5A19] font-medium'
                : status.hasValue
                  ? `${accent.text} font-medium`
                  : 'text-[#7D7184]'
          }`}
        >
          {status.hasValue
            ? status.summary.replace(' today', '')
            : 'Tap to log'}
        </p>
      </button>
    );
  };

  const renderRailCard = (def: TrackerDefinition) => {
    const status = getStatus(def);
    const art = getTrackerArtwork(def.id);
    return (
      <button
        key={def.id}
        type="button"
        onClick={() => openTracker(def, 'log')}
        className={`w-[152px] shrink-0 snap-start flex flex-col text-left rounded-[22px] border p-2.5 transition-colors cursor-pointer ${
          status.tone === 'alert'
            ? 'border-[#E6BAC2] bg-[#FFF8F9]'
            : status.tone === 'warn'
              ? 'border-[#EBD4B4] bg-[#FFFCF6]'
              : 'border-[#EAE1EE] bg-white hover:bg-[#FCFBFD]'
        }`}
      >
        <div className="w-full aspect-[4/3] rounded-[16px] overflow-hidden bg-[#F4EEF6] mb-2.5">
          {status.tone === 'alert' || status.tone === 'warn' ? (
            <div
              className={`w-full h-full flex flex-col items-center justify-center gap-1 ${
                status.tone === 'alert'
                  ? 'bg-[#FCEBED] text-[#8E2A3C]'
                  : 'bg-[#FBF1E1] text-[#8A5A19]'
              }`}
            >
              <AlertTriangle className="w-5 h-5" />
              <span className="text-[11px] font-semibold">
                {status.tone === 'alert' ? 'Review' : 'Check'}
              </span>
            </div>
          ) : (
            <img
              src={art.src}
              alt={art.alt}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          )}
        </div>
        <p className="text-[13.5px] font-semibold leading-[1.25] text-[#2D2630] line-clamp-1">
          {SHORT_GRID_TITLE[def.id] || def.title}
        </p>
        <p
          className={`text-[11.5px] mt-0.5 line-clamp-1 tabular-nums ${
            status.tone === 'alert'
              ? 'text-[#8E2A3C] font-medium'
              : status.tone === 'warn'
                ? 'text-[#8A5A19] font-medium'
                : 'text-[#6B5F72]'
          }`}
        >
          {status.summary}
        </p>
        {typeof status.progressPct === 'number' && (
          <div className="h-1.5 w-full rounded-full bg-[#EFE7F3] overflow-hidden mt-2">
            <div
              className={`h-full rounded-full ${accent.bar} transition-all`}
              style={{ width: `${status.progressPct}%` }}
            />
          </div>
        )}
        {status.miniDots && typeof status.progressPct !== 'number' && (
          <div className="flex items-center gap-1 mt-2" aria-label="Last 7 days logged">
            {status.miniDots.map((filled, idx) => (
              <span
                key={idx}
                className={`w-1.5 h-1.5 rounded-full ${
                  filled ? accent.bar : 'bg-[#E5DAE9]'
                }`}
              />
            ))}
          </div>
        )}
      </button>
    );
  };

  return (
    <div className="px-4 pt-4 pb-6 space-y-5 relative">
      {/* Compact summary + Customize action row (title lives in collapsing app bar) */}
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] font-medium text-[#5F5466] tabular-nums">
          {stageMeta.label}
          {profile.stage === 'pregnant' && profile.pregnancyWeek ? ` · Wk ${profile.pregnancyWeek}` : ''}
          {' · '}
          {loggedTodayCount} logged today
        </p>

        <button
          type="button"
          onClick={() => setCustomizeMode((v) => !v)}
          className={`min-h-[38px] px-3 rounded-xl text-[12.5px] font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
            customizeMode
              ? 'bg-[#6E4378] text-white'
              : 'bg-white border border-[#EAE1EE] text-[#4F4554]'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>{customizeMode ? 'Done' : 'Customize'}</span>
        </button>
      </div>

      {/* Customize Mode: Single Clean Toggle List */}
      {customizeMode ? (
        <section className="space-y-3">
          <p className="text-[12.5px] text-[#5F5466] bg-[#F3EDF5] rounded-2xl px-3.5 py-2.5">
            Hide optional trackers you don’t need right now. Saved entries stay on this device and return anytime you tap Show.
          </p>
          <div className="space-y-2.5">{visibleTrackers.map(renderTrackerCard)}</div>
        </section>
      ) : (
        <>
          {/* 1. Three trackers in a 3-column grid with a useful stage headline */}
          {gridTrackers.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-serif text-[19px] leading-[1.2] text-[#2D2630]">
                  {bandHeadlines.grid}
                </h2>
                {profile.stage === 'pregnant' && weekNum < 28 && (
                  <span className="text-[11px] text-[#7D7184] whitespace-nowrap">
                    Wk 28+ adds kicks
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                {gridTrackers.map(renderGridTile)}
              </div>
            </section>
          )}

          {/* 2. Three trackers in the vertical card layout */}
          {verticalTrackers.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="font-serif text-[19px] leading-[1.2] text-[#2D2630]">
                {bandHeadlines.vertical}
              </h2>
              <div className="space-y-2.5">{verticalTrackers.map(renderTrackerCard)}</div>
            </section>
          )}

          {/* 3. One horizontal scrolling rail for the remaining trackers */}
          {railTrackers.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="font-serif text-[19px] leading-[1.2] text-[#2D2630]">
                  {bandHeadlines.rail}
                </h2>
                <span className="text-[11.5px] text-[#7D7184] whitespace-nowrap tabular-nums">
                  Swipe · {railTrackers.length}
                </span>
              </div>
              <div className="flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 pb-1">
                {railTrackers.map(renderRailCard)}
              </div>
            </section>
          )}

          {/* Doctor Visit Summary Sync Card */}
          <button
            type="button"
            onClick={onOpenDoctorSummary}
            className={`w-full text-left ${accent.softBg} border ${accent.border} rounded-[22px] p-3 flex items-center gap-3.5 cursor-pointer hover:brightness-[0.985] transition`}
          >
            <div className="w-[56px] h-[56px] rounded-[16px] overflow-hidden bg-white border border-white/80 shrink-0 flex items-center justify-center">
              {!heroImgFailed ? (
                <img
                  src={accent.heroImg}
                  alt={accent.heroAlt}
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <FileText className={`w-5 h-5 ${accent.text}`} />
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className={`text-[11.5px] font-medium ${accent.text}`}>
                14-day doctor visit summary
              </p>
              <p className="text-[14px] font-semibold leading-[1.25] text-[#2D2630]">
                Bring your patterns to clinic
              </p>
            </div>
            <ChevronRight className={`w-4 h-4 ${accent.text} shrink-0 mr-1`} />
          </button>

          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={() => setCustomizeMode(true)}
              className="w-full min-h-[44px] rounded-2xl border border-dashed border-[#D6CBD9] text-[12.5px] font-medium text-[#6B5F72] hover:text-[#4A2B52] hover:bg-white transition-colors cursor-pointer"
            >
              Show {hiddenCount} hidden optional tracker{hiddenCount === 1 ? '' : 's'}
            </button>
          )}
        </>
      )}

      <p className="text-[11.5px] leading-[1.5] text-[#7D7184] text-center px-2">
        Trackers organise personal notes only—never diagnose conditions or replace your OB-GYN or paediatrician.
      </p>

      {/* Existing LoggerModal for Core + Stage Signals */}
      {activeLogger && (
        <LoggerModal
          rowKey={activeLogger.rowKey}
          title={activeLogger.title}
          initialMode={activeLogger.initialMode}
          profile={profile}
          platform={platform}
          todayEntry={todayEntry}
          checkIns={checkIns}
          doctorPhone={doctorPhone}
          journalSafetyGateEnabled={journalSafetyGateEnabled}
          onClose={() => setActiveLogger(null)}
          onSave={handleSaveLoggerRow}
          onLoadSampleHistory={onLoadSampleHistory}
        />
      )}

      {/* New Stage-Aware TrackerSheet */}
      {activeTrackerSheet && (
        <TrackerSheet
          trackerId={activeTrackerSheet.trackerId}
          title={activeTrackerSheet.title}
          initialMode={activeTrackerSheet.initialMode}
          profile={profile}
          platform={platform}
          trackerData={trackerData}
          doctorPhone={doctorPhone}
          onUpdateTrackerData={onUpdateTrackerData}
          onAddDoctorQuestion={onAddDoctorQuestion}
          onClose={() => setActiveTrackerSheet(null)}
        />
      )}
    </div>
  );
}
