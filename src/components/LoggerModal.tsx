import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart2,
  Check,
  Edit3,
  Minus,
  Phone,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import { useAdminConfig } from '../data/adminConfig';
import { sanitizeTelHref } from '../utils/schedule';
import { getTrackerArtwork } from './BrandArt';
import {
  checkJournalEscalationLocal,
  isCheckInItemLogged,
  tagJournalNoteLocal,
} from '../utils/onDeviceAI';
import {
  BarTrendChart,
  ConsistencyDots,
  FrequencyBarList,
  LineTrendChart,
} from './Charts';
import { SheetPortal } from './SheetPortal';
import type {
  DailyCheckIn,
  PlatformStyle,
  UserProfile,
} from '../types';

export type CheckInRowKey =
  | 'mood'
  | 'hydration'
  | 'sleep'
  | 'signals'
  | 'movement';

interface LoggerModalProps {
  rowKey: CheckInRowKey;
  title: string;
  initialMode?: 'log' | 'history';
  profile: UserProfile;
  platform: PlatformStyle;
  todayEntry: DailyCheckIn | null;
  checkIns: Record<string, DailyCheckIn>;
  doctorPhone?: string;
  journalSafetyGateEnabled?: boolean;
  onClose: () => void;
  onSave: (key: CheckInRowKey, draft: {
    mood: DailyCheckIn['mood'];
    hydration: number;
    sleep: number;
    signals: string[];
    cyclePhase: string;
    movementDone: boolean;
    note: string;
    journalTags: string[];
  }) => void;
  onLoadSampleHistory: () => void;
}

const MOODS: Array<{ id: DailyCheckIn['mood']; label: string }> = [
  { id: 'calm', label: 'Calm' },
  { id: 'hopeful', label: 'Hopeful' },
  { id: 'tired', label: 'Tired' },
  { id: 'tender', label: 'Tender' },
  { id: 'unsteady', label: 'Unsteady' },
];

const CYCLE_PHASES = [
  'Period',
  'Follicular',
  'Fertile window',
  'Luteal',
  'Unsure',
];

const SHORT_DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function keyForOffset(offsetDaysAgo: number): { key: string; label: string } {
  const d = new Date();
  d.setDate(d.getDate() - offsetDaysAgo);
  const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
  return { key, label: SHORT_DAYS[d.getDay()] };
}

export function LoggerModal({
  rowKey,
  title,
  initialMode = 'log',
  profile,
  platform,
  todayEntry,
  checkIns,
  doctorPhone,
  journalSafetyGateEnabled = true,
  onClose,
  onSave,
  onLoadSampleHistory,
}: LoggerModalProps) {
  const [mode, setMode] = useState<'log' | 'history'>(initialMode);
  const [draftMood, setDraftMood] = useState<DailyCheckIn['mood']>(
    todayEntry?.mood || 'calm'
  );
  const [draftHydration, setDraftHydration] = useState<number>(
    todayEntry?.hydrationGlasses ?? 6
  );
  const [draftSleep, setDraftSleep] = useState<number>(
    todayEntry?.sleepHours ?? 7
  );
  const { config } = useAdminConfig();
  const artwork = getTrackerArtwork(rowKey);
  const [imgError, setImgError] = useState(false);
  const urgentRules = config.redFlags[profile.stage];
  const allUrgentRules = useMemo(
    () => [
      ...config.redFlags.ttc,
      ...config.redFlags.pregnant,
      ...config.redFlags.postpartum,
    ],
    [config.redFlags]
  );

  const [draftSignals, setDraftSignals] = useState<string[]>(() =>
    (todayEntry?.signals || []).filter(
      (s) => !allUrgentRules.some((r) => r.label === s)
    )
  );
  const [draftCyclePhase, setDraftCyclePhase] = useState<string>(
    todayEntry?.cyclePhase || CYCLE_PHASES[2]
  );
  const [draftMovement, setDraftMovement] = useState<boolean>(
    todayEntry?.movementDone ?? true
  );
  const [draftNote, setDraftNote] = useState<string>(todayEntry?.note || '');
  const [redFlagsChecked, setRedFlagsChecked] = useState<string[]>(() =>
    (todayEntry?.signals || []).filter((s) =>
      allUrgentRules.some((r) => r.label === s)
    )
  );

  const meta = config.stageMeta[profile.stage];
  const selectedRules = useMemo(() => {
    const picked: typeof urgentRules = [];
    const seen = new Set<string>();
    for (const label of redFlagsChecked) {
      const rule =
        urgentRules.find((r) => r.label === label) ||
        allUrgentRules.find((r) => r.label === label);
      if (rule && !seen.has(rule.label)) {
        seen.add(rule.label);
        picked.push(rule);
      }
    }
    return picked;
  }, [redFlagsChecked, urgentRules, allUrgentRules]);
  const liveJournalTags = useMemo(() => tagJournalNoteLocal(draftNote), [draftNote]);
  const noteEscalation = useMemo(
    () =>
      journalSafetyGateEnabled
        ? checkJournalEscalationLocal(draftNote, profile.stage)
        : null,
    [draftNote, journalSafetyGateEnabled, profile.stage]
  );
  const dialableDoctorPhone = doctorPhone ? sanitizeTelHref(doctorPhone) : '';
  const btnRadius = platform === 'ios' ? 'rounded-2xl' : 'rounded-full';

  const last7 = useMemo(() => {
    const arr: Array<{ key: string; label: string; entry: DailyCheckIn | null }> = [];
    for (let i = 6; i >= 0; i--) {
      const info = keyForOffset(i);
      arr.push({
        key: info.key,
        label: i === 0 ? 'Today' : info.label,
        entry: checkIns[info.key] || null,
      });
    }
    return arr;
  }, [checkIns]);

  const loggedEntries = useMemo(
    () =>
      Object.values(checkIns).sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
    [checkIns]
  );

  const toggleDraftSignal = (sig: string) => {
    setDraftSignals((prev) =>
      prev.includes(sig) ? prev.filter((item) => item !== sig) : [...prev, sig]
    );
  };

  const toggleRedFlag = (flag: string) => {
    setRedFlagsChecked((prev) =>
      prev.includes(flag) ? prev.filter((item) => item !== flag) : [...prev, flag]
    );
  };

  const handleSave = () => {
    onSave(rowKey, {
      mood: draftMood,
      hydration: draftHydration,
      sleep: draftSleep,
      signals: [...draftSignals, ...redFlagsChecked],
      cyclePhase: draftCyclePhase,
      movementDone: draftMovement,
      note: draftNote,
      journalTags: liveJournalTags,
    });
  };

  // History metrics (only count days where that specific row was logged!)
  const waterEntries = useMemo(
    () => loggedEntries.filter((e) => isCheckInItemLogged(e, 'hydration')),
    [loggedEntries]
  );
  const waterAvg = useMemo(() => {
    const vals = waterEntries.map((e) => e.hydrationGlasses);
    return vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : '–';
  }, [waterEntries]);

  const sleepEntries = useMemo(
    () => loggedEntries.filter((e) => isCheckInItemLogged(e, 'sleep')),
    [loggedEntries]
  );
  const sleepAvg = useMemo(() => {
    const vals = sleepEntries.map((e) => e.sleepHours);
    return vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : '–';
  }, [sleepEntries]);

  const moodCounts = useMemo(() => {
    const map = new Map<string, number>();
    loggedEntries
      .filter((e) => isCheckInItemLogged(e, 'mood'))
      .forEach((e) => {
        const label = MOODS.find((m) => m.id === e.mood)?.label || e.mood;
        map.set(label, (map.get(label) || 0) + 1);
      });
    return Array.from(map.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count);
  }, [loggedEntries]);

  const signalCounts = useMemo(() => {
    const map = new Map<string, number>();
    loggedEntries
      .filter((e) => isCheckInItemLogged(e, 'signals'))
      .forEach((e) => {
        e.signals.forEach((s) => map.set(s, (map.get(s) || 0) + 1));
      });
    return Array.from(map.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [loggedEntries]);

  const activeMovementDays = last7.filter(
    (d) => isCheckInItemLogged(d.entry, 'movement') && d.entry?.movementDone
  ).length;

  return (
    <SheetPortal>
      <div className="absolute inset-0 z-50 bg-[#FAF7FB] flex flex-col animate-page-enter">
        {/* Sticky Full-Screen Header */}
        <header className="shrink-0 bg-white/95 backdrop-blur-sm border-b border-[#EFE7F3] pt-[env(safe-area-inset-top)]">
          <div className="h-[54px] px-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back"
              className="min-h-[44px] px-2 rounded-full flex items-center justify-center text-[#2D2630] hover:bg-[#F3EDF5] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="flex-1 min-w-0">
              <p className="font-serif text-[18px] leading-tight text-[#2D2630] truncate">
                {title}
              </p>
              <p className="text-[11px] font-medium text-[#6E4378] truncate">
                {meta.shortLabel} check-in · On device
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl overflow-hidden bg-[#F4EEF6] border border-[#EAE1EE] shrink-0 mr-2 flex items-center justify-center">
              {!imgError ? (
                <img
                  src={artwork.src}
                  alt={artwork.alt}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <ShieldCheck className="w-4 h-4 text-[#6E4378]" />
              )}
            </div>
          </div>

          <div className="px-4 pb-2.5">
            <div className="grid grid-cols-2 gap-1 p-1 bg-[#F2ECF5] rounded-xl">
              <button
                type="button"
                onClick={() => setMode('log')}
                className={`min-h-[38px] rounded-lg text-[13px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  mode === 'log' ? 'bg-white text-[#2D2630]' : 'text-[#6B5F72]'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Log today</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('history')}
                className={`min-h-[38px] rounded-lg text-[13px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  mode === 'history' ? 'bg-white text-[#2D2630]' : 'text-[#6B5F72]'
                }`}
              >
                <BarChart2 className="w-3.5 h-3.5" />
                <span>History & chart</span>
              </button>
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-4 py-5 pb-8 space-y-5 bg-white/60 animate-tab-enter">
          {mode === 'log' ? (
            <>
              {rowKey === 'mood' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-2">
                    {MOODS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setDraftMood(m.id)}
                        className={`min-h-[48px] rounded-2xl text-[14px] font-medium transition-colors cursor-pointer border ${
                          draftMood === m.id
                            ? 'bg-[#6E4378] border-[#6E4378] text-white'
                            : 'bg-[#FAF7FB] border-[#EAE1EE] text-[#4F4554]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  <div className="space-y-2">
                    <label
                      htmlFor="mood-note-modal"
                      className="flex items-center justify-between text-[12.5px] font-medium text-[#6B5F72]"
                    >
                      <span>Private journal note</span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#446B5C]">
                        <ShieldCheck className="w-3 h-3" />
                        Stays on device
                      </span>
                    </label>
                    <textarea
                      id="mood-note-modal"
                      rows={3}
                      value={draftNote}
                      onChange={(e) => setDraftNote(e.target.value)}
                      placeholder="e.g., Acidity after dinner, worried about upcoming scan…"
                      className="w-full p-3.5 rounded-xl bg-[#FAF7FB] border border-[#E5DAE9] focus:border-[#6E4378] text-[14px] text-[#2D2630] focus:outline-none resize-none"
                    />

                    {/* Local on-device journal tag preview */}
                    {liveJournalTags.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <span className="text-[11px] text-[#7D7184]">Local tags:</span>
                        {liveJournalTags.map((tag) => (
                          <span
                            key={tag}
                            className="px-2.5 py-0.5 rounded-full bg-[#F3EDF5] text-[#5A3563] text-[11.5px] font-medium"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Opt-in deterministic local phrase safety gate */}
                    {noteEscalation && (
                      <div className="rounded-2xl bg-[#FDF1F3] border border-[#EBC6CC] p-3.5 space-y-2.5 text-[12.5px] leading-[1.5] text-[#7D2435]">
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B44C5E]" />
                          <div>
                            <p className="font-semibold text-[#6E1A2B]">
                              {noteEscalation.label} · {noteEscalation.severity === 'emergency' ? 'Urgent support' : 'Same-day review'}
                            </p>
                            <p className="mt-0.5">{noteEscalation.guidance}</p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {noteEscalation.hotline === 'mental_health' && (
                            <a
                              href="tel:14416"
                              className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-full bg-[#8E2A3C] text-white text-[12px] font-medium"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>Call Tele-MANAS 14416</span>
                            </a>
                          )}
                          {noteEscalation.hotline === 'emergency' && (
                            <a
                              href="tel:108"
                              className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-full bg-[#8E2A3C] text-white text-[12px] font-medium"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>Emergency 108</span>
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
                      </div>
                    )}
                  </div>
                </div>
              )}

              {rowKey === 'hydration' && (
                <div className="py-3 flex flex-col items-center gap-5">
                  <div className="flex items-center justify-center gap-6">
                    <button
                      type="button"
                      aria-label="Decrease glasses"
                      onClick={() => setDraftHydration((v) => Math.max(0, v - 1))}
                      className="min-h-[54px] min-w-[54px] rounded-full bg-[#F6F2F7] border border-[#E5DAE9] flex items-center justify-center text-[#2D2630] cursor-pointer active:scale-95 transition-transform"
                    >
                      <Minus className="w-5 h-5" />
                    </button>
                    <div className="text-center min-w-[100px]">
                      <p className="font-serif text-[48px] leading-none text-[#6E4378] tabular-nums">
                        {draftHydration}
                      </p>
                      <p className="text-[13px] text-[#6B5F72] mt-1">glasses</p>
                    </div>
                    <button
                      type="button"
                      aria-label="Increase glasses"
                      onClick={() => setDraftHydration((v) => Math.min(16, v + 1))}
                      className="min-h-[54px] min-w-[54px] rounded-full bg-[#F6F2F7] border border-[#E5DAE9] flex items-center justify-center text-[#2D2630] cursor-pointer active:scale-95 transition-transform"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="flex gap-2">
                    {[4, 6, 8, 10, 12].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setDraftHydration(preset)}
                        className={`min-h-[38px] px-3.5 rounded-xl text-[13px] font-medium tabular-nums cursor-pointer ${
                          draftHydration === preset
                            ? 'bg-[#6E4378] text-white'
                            : 'bg-[#F3EDF5] text-[#4A2B52]'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {rowKey === 'sleep' && (
                <div className="py-3 flex flex-col items-center gap-5">
                  <div className="flex items-center justify-center gap-6">
                    <button
                      type="button"
                      aria-label="Decrease sleep hours"
                      onClick={() => setDraftSleep((v) => Math.max(2, v - 0.5))}
                      className="min-h-[54px] min-w-[54px] rounded-full bg-[#F6F2F7] border border-[#E5DAE9] flex items-center justify-center text-[#2D2630] cursor-pointer active:scale-95 transition-transform"
                    >
                      <Minus className="w-5 h-5" />
                    </button>
                    <div className="text-center min-w-[100px]">
                      <p className="font-serif text-[48px] leading-none text-[#6E4378] tabular-nums">
                        {draftSleep}
                      </p>
                      <p className="text-[13px] text-[#6B5F72] mt-1">hours</p>
                    </div>
                    <button
                      type="button"
                      aria-label="Increase sleep hours"
                      onClick={() => setDraftSleep((v) => Math.min(12, v + 0.5))}
                      className="min-h-[54px] min-w-[54px] rounded-full bg-[#F6F2F7] border border-[#E5DAE9] flex items-center justify-center text-[#2D2630] cursor-pointer active:scale-95 transition-transform"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={12}
                    step={0.5}
                    value={draftSleep}
                    onChange={(e) => setDraftSleep(Number(e.target.value))}
                    aria-label="Adjust rest hours"
                    className="w-full accent-[#6E4378] cursor-pointer h-8"
                  />
                </div>
              )}

              {rowKey === 'signals' && (
                <div className="space-y-4">
                  {profile.stage === 'ttc' && (
                    <div>
                      <p className="text-[12.5px] font-medium text-[#6B5F72] mb-2">
                        Cycle phase
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {CYCLE_PHASES.map((phase) => (
                          <button
                            key={phase}
                            type="button"
                            onClick={() => setDraftCyclePhase(phase)}
                            className={`min-h-[40px] px-3.5 rounded-xl text-[13px] font-medium cursor-pointer ${
                              draftCyclePhase === phase
                                ? 'bg-[#915270] text-white'
                                : 'bg-[#FAF2F5] text-[#6E4057]'
                            }`}
                          >
                            {phase}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div>
                    <p className="text-[12.5px] font-medium text-[#6B5F72] mb-2">
                      Everyday signals
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {meta.signals.map((sig) => {
                        const active = draftSignals.includes(sig);
                        return (
                          <button
                            key={sig}
                            type="button"
                            onClick={() => toggleDraftSignal(sig)}
                            className={`min-h-[40px] px-3.5 rounded-xl text-[13px] font-medium border transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#F3EDF5] border-[#6E4378] text-[#4A2B52]'
                                : 'bg-white border-[#EAE1EE] text-[#5F5466]'
                            }`}
                          >
                            {sig}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Layer 1 Deterministic Safety Escalation Check */}
                  <div className="pt-3 border-t border-[#F0E9F3] space-y-2.5">
                    <div>
                      <p className="text-[12.5px] font-semibold text-[#7D4751]">
                        Layer 1 urgent signs check (rule-based, not AI)
                      </p>
                      <p className="text-[11.5px] text-[#7D7184] mt-0.5">
                        Tap any symptom present today for immediate same-day vs. emergency guidance.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {urgentRules.map((rule) => {
                        const active = redFlagsChecked.includes(rule.label);
                        return (
                          <button
                            key={rule.id}
                            type="button"
                            onClick={() => toggleRedFlag(rule.label)}
                            className={`min-h-[38px] px-3 rounded-xl text-[12.5px] font-medium border transition-colors cursor-pointer ${
                              active
                                ? rule.severity === 'emergency'
                                  ? 'bg-[#FDF1F3] border-[#B44C5E] text-[#8E2A3C]'
                                  : 'bg-[#FFF7EE] border-[#C98842] text-[#7D4D1A]'
                                : 'bg-white border-[#EDDDE0] text-[#6E565B]'
                            }`}
                          >
                            {rule.label}
                          </button>
                        );
                      })}
                    </div>

                    {selectedRules.length > 0 && (
                      <div className="rounded-2xl bg-[#FDF1F3] border border-[#EBC6CC] p-3.5 space-y-3 text-[12.5px] leading-[1.5] text-[#7D2435]">
                        {selectedRules.map((rule) => (
                          <div key={rule.id} className="flex items-start gap-2">
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B44C5E]" />
                            <div>
                              <p className="font-semibold text-[#6E1A2B]">
                                {rule.label} ·{' '}
                                {rule.severity === 'emergency'
                                  ? 'Seek immediate care'
                                  : 'Same-day doctor call'}
                              </p>
                              <p className="mt-0.5 text-[#7D2435]">{rule.guidance}</p>
                            </div>
                          </div>
                        ))}

                        <div className="flex flex-wrap gap-2 pt-1 border-t border-[#EBC6CC]/70">
                          {selectedRules.some((r) => r.hotline === 'emergency') && (
                            <a
                              href="tel:108"
                              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full bg-[#8E2A3C] text-white text-[12px] font-medium"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>Call Emergency 108</span>
                            </a>
                          )}
                          {selectedRules.some((r) => r.hotline === 'mental_health') && (
                            <a
                              href="tel:14416"
                              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full bg-[#6E4378] text-white text-[12px] font-medium"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>Tele-MANAS 14416</span>
                            </a>
                          )}
                          {dialableDoctorPhone ? (
                            <a
                              href={`tel:${dialableDoctorPhone}`}
                              className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full bg-white border border-[#E2BAC1] text-[#7D2435] text-[12px] font-medium"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>Call my doctor</span>
                            </a>
                          ) : (
                            <span className="text-[11.5px] text-[#7D4751] self-center">
                              Tip: Save your doctor’s number in the You tab for 1-tap calling.
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {rowKey === 'movement' && (
                <div className="space-y-3 py-1">
                  <button
                    type="button"
                    onClick={() => setDraftMovement(true)}
                    className={`w-full min-h-[58px] px-4 rounded-2xl border flex items-center justify-between text-[14.5px] font-medium cursor-pointer ${
                      draftMovement
                        ? 'bg-[#F1F6F3] border-[#446B5C] text-[#2B493E]'
                        : 'bg-white border-[#EAE1EE] text-[#4F4554]'
                    }`}
                  >
                    <span>Yes, {meta.movementLabel.toLowerCase()}</span>
                    {draftMovement && <Check className="w-5 h-5 text-[#446B5C]" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraftMovement(false)}
                    className={`w-full min-h-[54px] px-4 rounded-2xl border flex items-center justify-between text-[14.5px] font-medium cursor-pointer ${
                      !draftMovement
                        ? 'bg-[#FAF7FB] border-[#6E4378] text-[#4A2B52]'
                        : 'bg-white border-[#EAE1EE] text-[#4F4554]'
                    }`}
                  >
                    <span>Resting today instead</span>
                    {!draftMovement && <Check className="w-5 h-5 text-[#6E4378]" />}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={handleSave}
                className={`w-full min-h-[50px] bg-[#6E4378] hover:bg-[#5A3563] active:scale-[0.99] text-white text-[15px] font-medium flex items-center justify-center gap-2 transition-all cursor-pointer ${btnRadius}`}
              >
                <Check className="w-4 h-4" />
                <span>Save & mark done</span>
              </button>
            </>
          ) : (
            /* HISTORY & CHARTS VIEW */
            <div className="space-y-5 pb-2">
              {loggedEntries.length === 0 ? (
                <div className="bg-[#FAF7FB] border border-[#EAE1EE] rounded-2xl p-5 text-center space-y-3">
                  <p className="font-serif text-[18px] text-[#2D2630]">
                    No history yet
                  </p>
                  <p className="text-[13px] leading-[1.55] text-[#6B5F72]">
                    Save a few daily check-ins to unlock charts built strictly from your own logs.
                  </p>
                  <button
                    type="button"
                    onClick={onLoadSampleHistory}
                    className="min-h-[42px] px-4 rounded-full bg-[#EFE5F4] hover:bg-[#E5D5ED] text-[#4A2B52] text-[13px] font-medium cursor-pointer"
                  >
                    Preview with 6-day sample logs
                  </button>
                </div>
              ) : (
                <>
                  {rowKey === 'hydration' && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-[#FAF7FB] rounded-2xl p-3.5">
                          <p className="text-[12px] text-[#7D7184]">Daily average</p>
                          <p className="font-serif text-[26px] text-[#2D2630] tabular-nums">
                            {waterAvg} <span className="text-[13px] font-sans text-[#6B5F72]">glasses</span>
                          </p>
                        </div>
                        <div className="bg-[#FAF7FB] rounded-2xl p-3.5">
                          <p className="text-[12px] text-[#7D7184]">Days logged</p>
                          <p className="font-serif text-[26px] text-[#2D2630] tabular-nums">
                            {waterEntries.length}
                          </p>
                        </div>
                      </div>
                      <div className="bg-[#FAF7FB] rounded-2xl p-3.5">
                        <p className="text-[12.5px] font-medium text-[#4F4554] mb-1">
                          Last 7 days
                        </p>
                        <BarTrendChart
                          data={last7.map((d) => ({
                            label: d.label,
                            value: isCheckInItemLogged(d.entry, 'hydration')
                              ? d.entry?.hydrationGlasses ?? null
                              : null,
                          }))}
                          maxValue={10}
                          goalValue={8}
                          unit="glasses"
                          color="#6E4378"
                        />
                      </div>
                    </div>
                  )}

                  {rowKey === 'sleep' && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-[#FAF7FB] rounded-2xl p-3.5">
                          <p className="text-[12px] text-[#7D7184]">Average rest</p>
                          <p className="font-serif text-[26px] text-[#2D2630] tabular-nums">
                            {sleepAvg} <span className="text-[13px] font-sans text-[#6B5F72]">hrs</span>
                          </p>
                        </div>
                        <div className="bg-[#FAF7FB] rounded-2xl p-3.5">
                          <p className="text-[12px] text-[#7D7184]">Days logged</p>
                          <p className="font-serif text-[26px] text-[#2D2630] tabular-nums">
                            {sleepEntries.length}
                          </p>
                        </div>
                      </div>
                      <div className="bg-[#FAF7FB] rounded-2xl p-3.5">
                        <p className="text-[12.5px] font-medium text-[#4F4554] mb-1">
                          Last 7 nights
                        </p>
                        <LineTrendChart
                          data={last7.map((d) => ({
                            label: d.label,
                            value: isCheckInItemLogged(d.entry, 'sleep')
                              ? d.entry?.sleepHours ?? null
                              : null,
                          }))}
                          minValue={0}
                          maxValue={10}
                          color="#6E4378"
                          formatValue={(v) => `${v}h`}
                        />
                      </div>
                    </div>
                  )}

                  {rowKey === 'mood' && (
                    <div className="space-y-4">
                      <div className="bg-[#FAF7FB] rounded-2xl p-3.5">
                        <p className="text-[12.5px] font-medium text-[#4F4554] mb-1">
                          Energy trend (1–5)
                        </p>
                        <LineTrendChart
                          data={last7.map((d) => ({
                            label: d.label,
                            value: isCheckInItemLogged(d.entry, 'mood')
                              ? d.entry?.energy ?? null
                              : null,
                          }))}
                          minValue={0}
                          maxValue={5}
                          color="#915270"
                          formatValue={(v) => String(v)}
                        />
                      </div>

                      <div className="bg-[#FAF7FB] rounded-2xl p-4 space-y-2.5">
                        <p className="text-[12.5px] font-medium text-[#4F4554]">
                          Mood distribution
                        </p>
                        {moodCounts.length > 0 ? (
                          <FrequencyBarList items={moodCounts} color="#915270" />
                        ) : (
                          <p className="text-[13px] text-[#7D7184]">
                            No mood logs yet.
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {rowKey === 'signals' && (
                    <div className="space-y-4">
                      <div className="bg-[#FAF7FB] rounded-2xl p-4 space-y-3">
                        <p className="text-[12.5px] font-medium text-[#4F4554]">
                          Most logged signals
                        </p>
                        {signalCounts.length > 0 ? (
                          <FrequencyBarList items={signalCounts} color="#6E4378" />
                        ) : (
                          <p className="text-[13px] text-[#7D7184]">
                            No specific signals noted yet.
                          </p>
                        )}
                      </div>

                      <div className="bg-[#FAF7FB] rounded-2xl p-3.5 space-y-2">
                        <p className="text-[12.5px] font-medium text-[#4F4554]">
                          Recent entries
                        </p>
                        {loggedEntries
                          .filter((e) => isCheckInItemLogged(e, 'signals'))
                          .slice(0, 5)
                          .map((e) => (
                            <div
                              key={e.dateKey}
                              className="flex items-start justify-between gap-3 py-1.5 border-b border-[#EFE7F3] last:border-0 text-[12.5px]"
                            >
                              <span className="text-[#7D7184] tabular-nums shrink-0">
                                {e.dateKey.slice(5)}
                              </span>
                              <span className="text-[#2D2630] text-right">
                                {e.cyclePhase ? `${e.cyclePhase} · ` : ''}
                                {e.signals.length ? e.signals.join(', ') : 'No signals'}
                              </span>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                  {rowKey === 'movement' && (
                    <div className="space-y-4">
                      <div className="bg-[#FAF7FB] rounded-2xl p-4 space-y-2">
                        <div className="flex items-baseline justify-between">
                          <p className="text-[12.5px] font-medium text-[#4F4554]">
                            Last 7 days
                          </p>
                          <p className="text-[13px] font-semibold text-[#446B5C] tabular-nums">
                            {activeMovementDays}/7 active
                          </p>
                        </div>
                        <ConsistencyDots
                          days={last7.map((d) => ({
                            label: d.label === 'Today' ? 'Now' : d.label,
                            done:
                              isCheckInItemLogged(d.entry, 'movement') &&
                              Boolean(d.entry?.movementDone),
                            logged: isCheckInItemLogged(d.entry, 'movement'),
                          }))}
                        />
                      </div>
                      <p className="text-[12.5px] leading-[1.55] text-[#6B5F72]">
                        Resting counts too. Use this chart only to notice what feels comfortable—not as a streak to force.
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </SheetPortal>
  );
}
