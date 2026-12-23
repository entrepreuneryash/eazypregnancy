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
  Trash2,
} from 'lucide-react';
import {
  computeCycleLengths,
  evaluateLochiaSafetyCue,
  evaluateVitalsSafetyCue,
  toLocalDateKey,
} from '../data/trackers';
import { useAdminConfig } from '../data/adminConfig';
import { sanitizeTelHref } from '../utils/schedule';
import { getTrackerArtwork } from './BrandArt';
import {
  BarTrendChart,
  ConsistencyDots,
  FrequencyBarList,
  LineTrendChart,
} from './Charts';
import { SheetPortal } from './SheetPortal';
import { SupplementsTrackerView } from './SupplementsTrackerView';
import type { TrackerId } from '../data/trackers';
import type {
  DiaperEntry,
  FeedingEntry,
  LochiaEntry,
  OpkEntry,
  PlatformStyle,
  TrackerData,
  UserProfile,
  WellbeingEntry,
} from '../types';

interface TrackerSheetProps {
  trackerId: TrackerId;
  title: string;
  initialMode?: 'log' | 'history';
  profile: UserProfile;
  platform: PlatformStyle;
  trackerData: TrackerData;
  doctorPhone?: string;
  onUpdateTrackerData: (updater: (prev: TrackerData) => TrackerData) => void;
  onAddDoctorQuestion: (q: string) => void;
  onClose: () => void;
}

const SHORT_DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function last7Keys(): Array<{ key: string; label: string }> {
  const out: Array<{ key: string; label: string }> = [];
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    out.push({
      key: toLocalDateKey(d),
      label: i === 0 ? 'Today' : SHORT_DAYS[d.getDay()],
    });
  }
  return out;
}

function formatShortDate(dateKey: string): string {
  const d = new Date(`${dateKey}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateKey;
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function TrackerSheet({
  trackerId,
  title,
  initialMode = 'log',
  profile,
  platform,
  trackerData,
  doctorPhone,
  onUpdateTrackerData,
  onAddDoctorQuestion,
  onClose,
}: TrackerSheetProps) {
  const { config } = useAdminConfig();
  const artwork = getTrackerArtwork(trackerId);
  const [imgError, setImgError] = useState(false);
  const todayKey = useMemo(() => toLocalDateKey(), []);
  const week = useMemo(() => last7Keys(), []);
  const dialableDoctor = doctorPhone ? sanitizeTelHref(doctorPhone) : '';
  const btnRadius = platform === 'ios' ? 'rounded-2xl' : 'rounded-full';

  const [mode, setMode] = useState<'log' | 'history'>(initialMode);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const flashSaved = (msg = 'Saved locally') => {
    setSavedNotice(msg);
    window.setTimeout(() => setSavedNotice(null), 1600);
  };

  // --- Shared / per-tracker draft states ---

  // Appointments
  const [apptDate, setApptDate] = useState(todayKey);
  const [apptTitle, setApptTitle] = useState('');
  const [apptClinic, setApptClinic] = useState('');
  const [apptNotes, setApptNotes] = useState('');

  // Period
  const [periodStart, setPeriodStart] = useState(todayKey);
  const [periodEnd, setPeriodEnd] = useState('');
  const [periodFlow, setPeriodFlow] = useState<'light' | 'medium' | 'heavy'>('medium');

  // BBT
  const existingBbt = trackerData.bbtLogs.find((b) => b.dateKey === todayKey);
  const [bbtUnit, setBbtUnit] = useState<'C' | 'F'>(existingBbt?.unit || 'C');
  const [bbtVal, setBbtVal] = useState<string>(
    existingBbt ? String(existingBbt.temp) : '36.5'
  );
  const [bbtFlagged, setBbtFlagged] = useState<boolean>(existingBbt?.flagged || false);

  // OPK & mucus
  const existingOpk = trackerData.opkLogs.find((o) => o.dateKey === todayKey);
  const [mucus, setMucus] = useState<OpkEntry['mucus']>(existingOpk?.mucus || 'creamy');
  const [opkResult, setOpkResult] = useState<OpkEntry['opk']>(existingOpk?.opk || 'none');

  // PCOD cues
  const existingPcod = trackerData.pcodCues.find((p) => p.dateKey === todayKey);
  const [pcodSelected, setPcodSelected] = useState<string[]>(existingPcod?.cues || []);
  const [pcodNote, setPcodNote] = useState(existingPcod?.note || '');

  // Weight
  const lastWeight = [...trackerData.weights].sort((a, b) =>
    b.dateKey.localeCompare(a.dateKey)
  )[0];
  const [weightKg, setWeightKg] = useState<string>(
    lastWeight ? String(lastWeight.kg) : ''
  );

  // Vitals (BP & Sugar)
  const [systolic, setSystolic] = useState('');
  const [diastolic, setDiastolic] = useState('');
  const [bloodSugar, setBloodSugar] = useState('');
  const [sugarContext, setSugarContext] = useState<'fasting' | 'post_meal'>('fasting');

  // Food triggers
  const [triggerKind, setTriggerKind] = useState<'triggered' | 'eased'>('triggered');
  const [triggerItem, setTriggerItem] = useState('');
  const [triggerSymptom, setTriggerSymptom] = useState(
    config.triggerSymptomOptions[0] || 'Acidity / heartburn'
  );

  // Hospital bag
  const [bagInput, setBagInput] = useState('');
  const [bagGroup, setBagGroup] = useState<'Mom' | 'Baby' | 'Documents'>('Mom');

  // Feeding
  const [feedType, setFeedType] = useState<FeedingEntry['type']>('both');
  const [feedDuration, setFeedDuration] = useState('15');
  const [feedMl, setFeedMl] = useState('');

  // Baby sleep
  const [napMin, setNapMin] = useState(45);

  // Lochia
  const existingLochia = trackerData.lochiaLogs.find((l) => l.dateKey === todayKey);
  const [lochiaFlow, setLochiaFlow] = useState<LochiaEntry['flow']>(
    existingLochia?.flow || 'light'
  );
  const [lochiaColor, setLochiaColor] = useState<LochiaEntry['color']>(
    existingLochia?.color || 'pink_brown'
  );
  const [lochiaNote, setLochiaNote] = useState(existingLochia?.comfortNote || '');

  // Wellbeing
  const existingWellbeing = trackerData.wellbeingLogs.find((w) => w.dateKey === todayKey);
  const [wellFeeling, setWellFeeling] = useState<WellbeingEntry['feeling']>(
    existingWellbeing?.feeling || 'steady'
  );
  const [wellNote, setWellNote] = useState(existingWellbeing?.supportNote || '');

  const isChecklistOnly = trackerId === 'hospital_bag' || trackerId === 'supplements';
  const showHistoryTab = !isChecklistOnly && trackerId !== 'intimacy';

  const latestVitalsCue = evaluateVitalsSafetyCue(
    {
      systolic: systolic ? Number(systolic) : undefined,
      diastolic: diastolic ? Number(diastolic) : undefined,
      bloodSugar: bloodSugar ? Number(bloodSugar) : undefined,
      sugarContext,
    },
    config.vitalsThresholds
  );

  const lochiaCue = evaluateLochiaSafetyCue({ flow: lochiaFlow, color: lochiaColor });

  const isPelvic = trackerId === 'pelvic_prenatal' || trackerId === 'pelvic_postpartum';
  const pelvicKey = trackerId === 'pelvic_prenatal' ? 'pelvicPrenatal' : 'pelvicPostpartum';
  const pelvicToday =
    trackerData[pelvicKey].find((p) => p.dateKey === todayKey)?.sessions || 0;

  const intimacyLoggedToday = trackerData.intimacyLogs.some(
    (i) => i.dateKey === todayKey && i.logged
  );

  // Helpers to render safety call buttons
  const renderSafetyCalls = (emergency: boolean, mentalHealth = false) => (
    <div className="flex flex-wrap gap-2 pt-1">
      {emergency && (
        <a
          href={`tel:${sanitizeTelHref(config.supportInfo.emergencyNumber)}`}
          className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full bg-[#8E2A3C] text-white text-[12px] font-medium"
        >
          <Phone className="w-3.5 h-3.5" />
          <span>Emergency {config.supportInfo.emergencyNumber}</span>
        </a>
      )}
      {mentalHealth && (
        <a
          href={`tel:${sanitizeTelHref(config.supportInfo.mentalHealthNumber)}`}
          className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full bg-[#6E4378] text-white text-[12px] font-medium"
        >
          <Phone className="w-3.5 h-3.5" />
          <span>Tele-MANAS {config.supportInfo.mentalHealthNumber}</span>
        </a>
      )}
      {dialableDoctor && (
        <a
          href={`tel:${dialableDoctor}`}
          className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full bg-white border border-[#E2BAC1] text-[#7D2435] text-[12px] font-medium"
        >
          <Phone className="w-3.5 h-3.5" />
          <span>Call my doctor</span>
        </a>
      )}
    </div>
  );

  const cycleLengths = useMemo(
    () => computeCycleLengths(trackerData.periods),
    [trackerData.periods]
  );

  return (
    <SheetPortal>
      <div className="absolute inset-0 z-50 bg-[#FAF7FB] flex flex-col animate-page-enter">
        {/* Sticky Full-Screen Top Bar */}
        <header className="shrink-0 bg-white/95 backdrop-blur-sm border-b border-[#EFE7F3] pt-[env(safe-area-inset-top)]">
          <div className="h-[54px] px-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back to trackers"
              className="min-h-[44px] px-2 rounded-full flex items-center gap-1.5 text-[#2D2630] hover:bg-[#F3EDF5] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="flex-1 min-w-0">
              <p className="font-serif text-[18px] leading-tight text-[#2D2630] truncate">
                {title}
              </p>
              <p className="text-[11px] font-medium text-[#6E4378] truncate">
                {config.stageMeta[profile.stage].shortLabel} · Private on device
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

          {showHistoryTab && (
            <div className="px-4 pb-2.5">
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#F2ECF5] rounded-xl">
                <button
                  type="button"
                  onClick={() => setMode('log')}
                  className={`min-h-[38px] rounded-lg text-[13px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    mode === 'log' ? 'bg-white text-[#2D2630]' : 'text-[#6B5F72]'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Log</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('history')}
                  className={`min-h-[38px] rounded-lg text-[13px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    mode === 'history' ? 'bg-white text-[#2D2630]' : 'text-[#6B5F72]'
                  }`}
                >
                  <BarChart2 className="w-3.5 h-3.5" />
                  <span>History & chart</span>
                </button>
              </div>
            </div>
          )}

          {savedNotice && (
            <div className="px-4 pb-2 animate-fade-in">
              <p className="text-[12px] font-medium text-[#446B5C] flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" />
                <span>{savedNotice}</span>
              </p>
            </div>
          )}
        </header>

        {/* Scrollable Full-Screen Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 pb-8 space-y-5 animate-tab-enter">
          <div className="space-y-5">
            {/* SUPPLEMENTS & MEDICINES */}
            {trackerId === 'supplements' && (
              <SupplementsTrackerView
                profile={profile}
                platform={platform}
                trackerData={trackerData}
                onUpdateTrackerData={onUpdateTrackerData}
                onFlash={flashSaved}
              />
            )}

            {/* APPOINTMENTS & LAB NOTES */}
            {trackerId === 'appointments' && (
              mode === 'log' ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!apptTitle.trim()) return;
                    onUpdateTrackerData((prev) => ({
                      ...prev,
                      appointments: [
                        {
                          id: `appt-${Date.now()}`,
                          dateKey: apptDate,
                          title: apptTitle.trim(),
                          clinic: apptClinic.trim(),
                          notes: apptNotes.trim(),
                        },
                        ...prev.appointments,
                      ].sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
                    }));
                    setApptTitle('');
                    setApptClinic('');
                    setApptNotes('');
                    flashSaved('Visit saved');
                  }}
                  className="space-y-3.5"
                >
                  <div>
                    <label className="block text-[12.5px] font-medium text-[#6B5F72] mb-1">
                      Visit / test date
                    </label>
                    <input
                      type="date"
                      value={apptDate}
                      onChange={(e) => setApptDate(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF7FB] border border-[#E5DAE9] text-[13.5px] focus:outline-none"
                    />
                  </div>
                  <input
                    type="text"
                    required
                    value={apptTitle}
                    onChange={(e) => setApptTitle(e.target.value)}
                    placeholder="e.g., NT scan, Blood test, OB-GYN visit"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF7FB] border border-[#E5DAE9] text-[13.5px] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={apptClinic}
                    onChange={(e) => setApptClinic(e.target.value)}
                    placeholder="Doctor / clinic (optional)"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF7FB] border border-[#E5DAE9] text-[13.5px] focus:outline-none"
                  />
                  <textarea
                    rows={3}
                    value={apptNotes}
                    onChange={(e) => setApptNotes(e.target.value)}
                    placeholder="Notes, instructions, or lab follow-up…"
                    className="w-full p-3.5 rounded-xl bg-[#FAF7FB] border border-[#E5DAE9] text-[13.5px] focus:outline-none resize-none"
                  />
                  <button
                    type="submit"
                    className={`w-full min-h-[48px] bg-[#6E4378] text-white text-[14.5px] font-medium cursor-pointer ${btnRadius}`}
                  >
                    Save visit note
                  </button>
                </form>
              ) : (
                <div className="space-y-3">
                  {trackerData.appointments.length === 0 ? (
                    <p className="text-[13px] text-[#7D7184] bg-[#FAF7FB] rounded-2xl p-4">
                      No clinic visits or scan notes logged yet.
                    </p>
                  ) : (
                    trackerData.appointments.map((a) => (
                      <div key={a.id} className="bg-[#FAF7FB] rounded-2xl p-3.5 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-[11.5px] font-medium text-[#6E4378]">
                              {formatShortDate(a.dateKey)}
                              {a.clinic ? ` · ${a.clinic}` : ''}
                            </p>
                            <p className="text-[14px] font-semibold text-[#2D2630]">
                              {a.title}
                            </p>
                          </div>
                          <button
                            type="button"
                            aria-label="Delete visit"
                            onClick={() =>
                              onUpdateTrackerData((prev) => ({
                                ...prev,
                                appointments: prev.appointments.filter((x) => x.id !== a.id),
                              }))
                            }
                            className="p-1.5 text-[#8C8093] hover:text-[#9E3A4B] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        {a.notes && (
                          <p className="text-[12.5px] text-[#554A5C]">{a.notes}</p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )
            )}

            {/* TTC: PERIOD & CYCLE LENGTH */}
            {trackerId === 'periods' && (
              mode === 'log' ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onUpdateTrackerData((prev) => ({
                      ...prev,
                      periods: [
                        {
                          id: `per-${Date.now()}`,
                          startDate: periodStart,
                          endDate: periodEnd || undefined,
                          flow: periodFlow,
                        },
                        ...prev.periods,
                      ].sort((a, b) => b.startDate.localeCompare(a.startDate)),
                    }));
                    flashSaved('Period entry saved');
                  }}
                  className="space-y-4"
                >
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] text-[#6B5F72] mb-1">
                        Start date
                      </label>
                      <input
                        type="date"
                        value={periodStart}
                        onChange={(e) => setPeriodStart(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF7FB] border border-[#E5DAE9] text-[13px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] text-[#6B5F72] mb-1">
                        End (optional)
                      </label>
                      <input
                        type="date"
                        value={periodEnd}
                        onChange={(e) => setPeriodEnd(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF7FB] border border-[#E5DAE9] text-[13px]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {(['light', 'medium', 'heavy'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setPeriodFlow(f)}
                        className={`min-h-[44px] rounded-xl text-[13px] font-medium capitalize border cursor-pointer ${
                          periodFlow === f
                            ? 'bg-[#915270] border-[#915270] text-white'
                            : 'bg-[#FAF2F5] border-[#EAD6DF] text-[#6E4057]'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                  {periodFlow === 'heavy' && (
                    <div className="rounded-2xl bg-[#FDF1F3] border border-[#EBC6CC] p-3.5 text-[12px] text-[#7D2435] space-y-2">
                      <p>
                        If you soak a pad per hour or pass large clots, seek prompt medical review.
                      </p>
                      {renderSafetyCalls(true)}
                    </div>
                  )}
                  <button
                    type="submit"
                    className={`w-full min-h-[48px] bg-[#915270] text-white text-[14.5px] font-medium cursor-pointer ${btnRadius}`}
                  >
                    Save cycle start
                  </button>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-[#FAF2F5] rounded-2xl p-3.5">
                      <p className="text-[12px] text-[#7D586A]">Cycles logged</p>
                      <p className="font-serif text-[25px] text-[#2D2630] tabular-nums">
                        {trackerData.periods.length}
                      </p>
                    </div>
                    <div className="bg-[#FAF2F5] rounded-2xl p-3.5">
                      <p className="text-[12px] text-[#7D586A]">Avg length</p>
                      <p className="font-serif text-[25px] text-[#2D2630] tabular-nums">
                        {cycleLengths.length
                          ? `${Math.round(cycleLengths.reduce((a, b) => a + b, 0) / cycleLengths.length)}d`
                          : '–'}
                      </p>
                    </div>
                  </div>
                  {cycleLengths.length >= 1 && (
                    <div className="bg-[#FAF7FB] rounded-2xl p-3.5">
                      <p className="text-[12px] font-medium text-[#4F4554] mb-1">
                        Actual cycle lengths (days)
                      </p>
                      <BarTrendChart
                        data={cycleLengths.slice(-6).map((len, i) => ({
                          label: `C${i + 1}`,
                          value: len,
                        }))}
                        maxValue={45}
                        unit="days"
                        color="#915270"
                      />
                    </div>
                  )}
                  {trackerData.periods.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between bg-[#FAF7FB] rounded-xl px-3.5 py-2.5 text-[13px]"
                    >
                      <span className="font-medium text-[#2D2630]">
                        {formatShortDate(p.startDate)}
                        {p.endDate ? ` – ${formatShortDate(p.endDate)}` : ''}
                      </span>
                      <span className="flex items-center gap-2 text-[#6B5F72] capitalize">
                        <span>{p.flow}</span>
                        <button
                          type="button"
                          aria-label="Delete period entry"
                          onClick={() =>
                            onUpdateTrackerData((prev) => ({
                              ...prev,
                              periods: prev.periods.filter((x) => x.id !== p.id),
                            }))
                          }
                          className="text-[#8C8093] hover:text-[#9E3A4B] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </span>
                    </div>
                  ))}
                </div>
              )
            )}

            {/* TTC: BASAL BODY TEMPERATURE */}
            {trackerId === 'bbt' && (
              mode === 'log' ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const num = Number(bbtVal);
                    if (Number.isNaN(num) || num <= 0) return;
                    onUpdateTrackerData((prev) => ({
                      ...prev,
                      bbtLogs: [
                        ...prev.bbtLogs.filter((b) => b.dateKey !== todayKey),
                        { dateKey: todayKey, temp: num, unit: bbtUnit, flagged: bbtFlagged },
                      ].sort((a, b) => a.dateKey.localeCompare(b.dateKey)),
                    }));
                    flashSaved('BBT saved');
                  }}
                  className="space-y-4"
                >
                  <div className="flex items-center gap-2">
                    {(['C', 'F'] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => {
                          if (u !== bbtUnit) {
                            const n = Number(bbtVal);
                            if (!Number.isNaN(n)) {
                              setBbtVal(
                                u === 'F'
                                  ? ((n * 9) / 5 + 32).toFixed(1)
                                  : (((n - 32) * 5) / 9).toFixed(2)
                              );
                            }
                            setBbtUnit(u);
                          }
                        }}
                        className={`min-h-[38px] px-4 rounded-full text-[13px] font-medium cursor-pointer ${
                          bbtUnit === u
                            ? 'bg-[#915270] text-white'
                            : 'bg-[#FAF2F5] text-[#6E4057]'
                        }`}
                      >
                        °{u}
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    value={bbtVal}
                    onChange={(e) => setBbtVal(e.target.value)}
                    placeholder={bbtUnit === 'C' ? '36.50' : '97.7'}
                    className="w-full min-h-[54px] px-4 rounded-2xl bg-[#FAF7FB] border border-[#E5DAE9] font-serif text-[28px] text-center text-[#2D2630] tabular-nums focus:outline-none"
                  />
                  <label className="flex items-center gap-2.5 text-[13px] text-[#554A5C] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bbtFlagged}
                      onChange={(e) => setBbtFlagged(e.target.checked)}
                      className="w-4 h-4 accent-[#915270]"
                    />
                    <span>Flag reading (broken sleep, fever, or late wake)</span>
                  </label>
                  <button
                    type="submit"
                    className={`w-full min-h-[48px] bg-[#915270] text-white text-[14.5px] font-medium cursor-pointer ${btnRadius}`}
                  >
                    Save morning temp
                  </button>
                </form>
              ) : (
                <div className="space-y-4">
                  {trackerData.bbtLogs.length === 0 ? (
                    <p className="text-[13px] text-[#7D7184] bg-[#FAF7FB] rounded-2xl p-4">
                      Log a few morning temperatures before getting out of bed to see your curve.
                    </p>
                  ) : (
                    <>
                      <div className="bg-[#FAF7FB] rounded-2xl p-3.5">
                        <p className="text-[12px] font-medium text-[#4F4554] mb-1">
                          Recent morning temps (°{trackerData.bbtLogs[trackerData.bbtLogs.length - 1].unit})
                        </p>
                        <LineTrendChart
                          data={trackerData.bbtLogs.slice(-7).map((b) => ({
                            label: formatShortDate(b.dateKey).split(' ')[1],
                            value: b.temp,
                          }))}
                          minValue={trackerData.bbtLogs[0].unit === 'C' ? 35.8 : 96.4}
                          maxValue={trackerData.bbtLogs[0].unit === 'C' ? 37.5 : 99.4}
                          color="#915270"
                          formatValue={(v) => String(v)}
                        />
                      </div>
                      <p className="text-[12px] text-[#7D7184]">
                        BBT trends are for personal cycle awareness and doctor conversations—never a standalone ovulation guarantee.
                      </p>
                    </>
                  )}
                </div>
              )
            )}

            {/* TTC: MUCUS & OPK */}
            {trackerId === 'opk' && (
              mode === 'log' ? (
                <div className="space-y-4">
                  <div>
                    <p className="text-[12.5px] font-medium text-[#6B5F72] mb-2">
                      Cervical mucus cue
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          ['dry', 'Dry'],
                          ['sticky', 'Sticky'],
                          ['creamy', 'Creamy'],
                          ['egg_white', 'Egg-white'],
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setMucus(id)}
                          className={`min-h-[44px] rounded-xl text-[13px] font-medium border cursor-pointer ${
                            mucus === id
                              ? 'bg-[#915270] border-[#915270] text-white'
                              : 'bg-[#FAF2F5] border-[#EAD6DF] text-[#6E4057]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-[12.5px] font-medium text-[#6B5F72] mb-2">
                      Ovulation strip (OPK)
                    </p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(['none', 'low', 'high', 'peak'] as const).map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setOpkResult(val)}
                          className={`min-h-[42px] rounded-xl text-[12px] font-medium capitalize border cursor-pointer ${
                            opkResult === val
                              ? 'bg-[#6E4378] border-[#6E4378] text-white'
                              : 'bg-white border-[#EAE1EE] text-[#5F5466]'
                          }`}
                        >
                          {val}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateTrackerData((prev) => ({
                        ...prev,
                        opkLogs: [
                          ...prev.opkLogs.filter((o) => o.dateKey !== todayKey),
                          { dateKey: todayKey, mucus, opk: opkResult },
                        ].sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
                      }));
                      flashSaved('Cue saved');
                    }}
                    className={`w-full min-h-[48px] bg-[#915270] text-white text-[14.5px] font-medium cursor-pointer ${btnRadius}`}
                  >
                    Save today’s cues
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {trackerData.opkLogs.length === 0 ? (
                    <p className="text-[13px] text-[#7D7184] bg-[#FAF7FB] rounded-2xl p-4">
                      No mucus or strip entries yet.
                    </p>
                  ) : (
                    trackerData.opkLogs.slice(0, 10).map((o) => (
                      <div
                        key={o.dateKey}
                        className="flex items-center justify-between bg-[#FAF7FB] rounded-xl px-3.5 py-2.5 text-[13px]"
                      >
                        <span className="text-[#7D7184]">{formatShortDate(o.dateKey)}</span>
                        <span className="font-medium text-[#2D2630] capitalize">
                          {o.mucus.replace('_', '-')} · OPK {o.opk}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )
            )}

            {/* TTC: PCOD / PCOS CUES */}
            {trackerId === 'pcod_cues' && (
              mode === 'log' ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    {config.pcodCueOptions.map((cue) => {
                      const active = pcodSelected.includes(cue);
                      return (
                        <button
                          key={cue}
                          type="button"
                          onClick={() =>
                            setPcodSelected((prev) =>
                              prev.includes(cue)
                                ? prev.filter((c) => c !== cue)
                                : [...prev, cue]
                            )
                          }
                          className={`min-h-[40px] px-3.5 rounded-xl text-[12.5px] font-medium border cursor-pointer ${
                            active
                              ? 'bg-[#915270] border-[#915270] text-white'
                              : 'bg-white border-[#EAE1EE] text-[#5F5466]'
                          }`}
                        >
                          {cue}
                        </button>
                      );
                    })}
                  </div>
                  <textarea
                    rows={2}
                    value={pcodNote}
                    onChange={(e) => setPcodNote(e.target.value)}
                    placeholder="Optional note for your gynaecologist…"
                    className="w-full p-3.5 rounded-xl bg-[#FAF7FB] border border-[#E5DAE9] text-[13px] resize-none focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateTrackerData((prev) => ({
                        ...prev,
                        pcodCues: [
                          ...prev.pcodCues.filter((p) => p.dateKey !== todayKey),
                          {
                            dateKey: todayKey,
                            cues: pcodSelected,
                            energyDip: pcodSelected.includes('Afternoon energy dip'),
                            note: pcodNote.trim() || undefined,
                          },
                        ].sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
                      }));
                      flashSaved('PCOD / PCOS cues saved');
                    }}
                    className={`w-full min-h-[48px] bg-[#915270] text-white text-[14.5px] font-medium cursor-pointer ${btnRadius}`}
                  >
                    Save cues
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {(() => {
                    const counts = new Map<string, number>();
                    trackerData.pcodCues.forEach((p) =>
                      p.cues.forEach((c) => counts.set(c, (counts.get(c) || 0) + 1))
                    );
                    const items = Array.from(counts.entries())
                      .map(([label, count]) => ({ label, count }))
                      .sort((a, b) => b.count - a.count);
                    return items.length ? (
                      <div className="bg-[#FAF7FB] rounded-2xl p-4">
                        <FrequencyBarList items={items} color="#915270" />
                      </div>
                    ) : (
                      <p className="text-[13px] text-[#7D7184] bg-[#FAF7FB] rounded-2xl p-4">
                        No PCOD / PCOS cues logged yet.
                      </p>
                    );
                  })()}
                </div>
              )
            )}

            {/* TTC: INTIMACY */}
            {trackerId === 'intimacy' && (
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => {
                    onUpdateTrackerData((prev) => ({
                      ...prev,
                      intimacyLogs: intimacyLoggedToday
                        ? prev.intimacyLogs.filter((i) => i.dateKey !== todayKey)
                        : [
                            ...prev.intimacyLogs.filter((i) => i.dateKey !== todayKey),
                            { dateKey: todayKey, logged: true },
                          ],
                    }));
                    flashSaved(intimacyLoggedToday ? 'Cleared' : 'Logged privately');
                  }}
                  className={`w-full min-h-[56px] rounded-2xl border flex items-center justify-between px-4 text-[14.5px] font-medium cursor-pointer ${
                    intimacyLoggedToday
                      ? 'bg-[#FAF2F5] border-[#915270] text-[#6E4057]'
                      : 'bg-white border-[#EAE1EE] text-[#4F4554]'
                  }`}
                >
                  <span>
                    {intimacyLoggedToday ? 'Logged for today' : 'Mark today privately'}
                  </span>
                  {intimacyLoggedToday && <Check className="w-5 h-5 text-[#915270]" />}
                </button>
                <p className="text-[12px] text-[#7D7184] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#446B5C] shrink-0" />
                  <span>Stored strictly on this device with zero reminders or pressure.</span>
                </p>
              </div>
            )}

            {/* PREGNANT: WEIGHT LOG */}
            {trackerId === 'weight' && (
              mode === 'log' ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const kg = Number(weightKg);
                    if (Number.isNaN(kg) || kg <= 20 || kg > 200) return;
                    onUpdateTrackerData((prev) => ({
                      ...prev,
                      weights: [
                        ...prev.weights.filter((w) => w.dateKey !== todayKey),
                        { dateKey: todayKey, kg },
                      ].sort((a, b) => a.dateKey.localeCompare(b.dateKey)),
                    }));
                    flashSaved('Weight saved');
                  }}
                  className="space-y-4"
                >
                  <p className="text-[12.5px] text-[#6B5F72]">
                    Optional log for clinic follow-ups. No target judgements or weight-loss advice.
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      step="0.1"
                      value={weightKg}
                      onChange={(e) => setWeightKg(e.target.value)}
                      placeholder="e.g. 62.5"
                      className="flex-1 min-h-[54px] px-4 rounded-2xl bg-[#FAF7FB] border border-[#E5DAE9] font-serif text-[28px] text-[#2D2630] tabular-nums focus:outline-none"
                    />
                    <span className="text-[15px] font-medium text-[#6B5F72]">kg</span>
                  </div>
                  <button
                    type="submit"
                    className={`w-full min-h-[48px] bg-[#6E4378] text-white text-[14.5px] font-medium cursor-pointer ${btnRadius}`}
                  >
                    Save reading
                  </button>
                </form>
              ) : (
                <div className="space-y-4">
                  {trackerData.weights.length === 0 ? (
                    <p className="text-[13px] text-[#7D7184] bg-[#FAF7FB] rounded-2xl p-4">
                      No clinic or home weight readings logged yet.
                    </p>
                  ) : (
                    <div className="bg-[#FAF7FB] rounded-2xl p-3.5">
                      <LineTrendChart
                        data={trackerData.weights.slice(-8).map((w) => ({
                          label: formatShortDate(w.dateKey).split(' ')[1],
                          value: w.kg,
                        }))}
                        minValue={Math.max(30, Math.floor(Math.min(...trackerData.weights.map((w) => w.kg)) - 2))}
                        maxValue={Math.ceil(Math.max(...trackerData.weights.map((w) => w.kg)) + 2)}
                        color="#6E4378"
                        formatValue={(v) => `${v}kg`}
                      />
                    </div>
                  )}
                </div>
              )
            )}

            {/* PREGNANT: BP & BLOOD SUGAR */}
            {trackerId === 'vitals' && (
              mode === 'log' ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const sys = systolic ? Number(systolic) : undefined;
                    const dia = diastolic ? Number(diastolic) : undefined;
                    const sugar = bloodSugar ? Number(bloodSugar) : undefined;
                    if (!sys && !dia && !sugar) return;
                    onUpdateTrackerData((prev) => ({
                      ...prev,
                      vitals: [
                        {
                          id: `vit-${Date.now()}`,
                          dateKey: todayKey,
                          timeLabel: new Date().toLocaleTimeString([], {
                            hour: 'numeric',
                            minute: '2-digit',
                          }),
                          systolic: sys,
                          diastolic: dia,
                          bloodSugar: sugar,
                          sugarContext: sugar ? sugarContext : undefined,
                        },
                        ...prev.vitals,
                      ],
                    }));
                    setSystolic('');
                    setDiastolic('');
                    setBloodSugar('');
                    flashSaved('Reading saved');
                  }}
                  className="space-y-4"
                >
                  <div className="space-y-2">
                    <p className="text-[12.5px] font-medium text-[#6B5F72]">
                      Blood pressure (mmHg, optional)
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        type="number"
                        inputMode="numeric"
                        value={systolic}
                        onChange={(e) => setSystolic(e.target.value)}
                        placeholder="Top (e.g. 118)"
                        className="min-h-[46px] px-3.5 rounded-xl bg-[#FAF7FB] border border-[#E5DAE9] text-[14px] tabular-nums focus:outline-none"
                      />
                      <input
                        type="number"
                        inputMode="numeric"
                        value={diastolic}
                        onChange={(e) => setDiastolic(e.target.value)}
                        placeholder="Bottom (e.g. 76)"
                        className="min-h-[46px] px-3.5 rounded-xl bg-[#FAF7FB] border border-[#E5DAE9] text-[14px] tabular-nums focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <p className="text-[12.5px] font-medium text-[#6B5F72]">
                      Blood sugar (mg/dL, optional)
                    </p>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        inputMode="numeric"
                        value={bloodSugar}
                        onChange={(e) => setBloodSugar(e.target.value)}
                        placeholder="e.g. 90"
                        className="flex-1 min-h-[46px] px-3.5 rounded-xl bg-[#FAF7FB] border border-[#E5DAE9] text-[14px] tabular-nums focus:outline-none"
                      />
                      <select
                        value={sugarContext}
                        onChange={(e) =>
                          setSugarContext(e.target.value as 'fasting' | 'post_meal')
                        }
                        className="min-h-[46px] px-3 rounded-xl bg-[#FAF7FB] border border-[#E5DAE9] text-[13px] focus:outline-none"
                      >
                        <option value="fasting">Fasting</option>
                        <option value="post_meal">Post-meal</option>
                      </select>
                    </div>
                  </div>

                  {latestVitalsCue && (
                    <div className="rounded-2xl bg-[#FDF1F3] border border-[#EBC6CC] p-3.5 text-[12.5px] text-[#7D2435] space-y-2">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B44C5E]" />
                        <p>{latestVitalsCue.message}</p>
                      </div>
                      {renderSafetyCalls(latestVitalsCue.level === 'emergency')}
                    </div>
                  )}

                  <button
                    type="submit"
                    className={`w-full min-h-[48px] bg-[#6E4378] text-white text-[14.5px] font-medium cursor-pointer ${btnRadius}`}
                  >
                    Save reading
                  </button>
                </form>
              ) : (
                <div className="space-y-2.5">
                  {trackerData.vitals.length === 0 ? (
                    <p className="text-[13px] text-[#7D7184] bg-[#FAF7FB] rounded-2xl p-4">
                      No BP or sugar readings logged yet.
                    </p>
                  ) : (
                    trackerData.vitals.slice(0, 10).map((v) => {
                      const cue = evaluateVitalsSafetyCue(v, config.vitalsThresholds);
                      return (
                        <div
                          key={v.id}
                          className={`rounded-xl px-3.5 py-2.5 text-[13px] flex items-center justify-between gap-2 ${
                            cue ? 'bg-[#FDF1F3] border border-[#EBC6CC]' : 'bg-[#FAF7FB]'
                          }`}
                        >
                          <div>
                            <p className="font-medium text-[#2D2630] tabular-nums">
                              {v.systolic && v.diastolic ? `BP ${v.systolic}/${v.diastolic}` : ''}
                              {v.systolic && v.bloodSugar ? ' · ' : ''}
                              {v.bloodSugar
                                ? `Sugar ${v.bloodSugar} (${v.sugarContext === 'post_meal' ? 'post' : 'fasting'})`
                                : ''}
                            </p>
                            <p className="text-[11.5px] text-[#7D7184]">
                              {formatShortDate(v.dateKey)} · {v.timeLabel}
                            </p>
                          </div>
                          {cue && (
                            <AlertTriangle className="w-4 h-4 text-[#B44C5E] shrink-0" />
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )
            )}

            {/* PREGNANT: FOOD & ACIDITY TRIGGERS */}
            {trackerId === 'triggers' && (
              mode === 'log' ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!triggerItem.trim()) return;
                    onUpdateTrackerData((prev) => ({
                      ...prev,
                      triggers: [
                        {
                          id: `trg-${Date.now()}`,
                          dateKey: todayKey,
                          kind: triggerKind,
                          item: triggerItem.trim(),
                          symptom: triggerSymptom,
                        },
                        ...prev.triggers,
                      ],
                    }));
                    setTriggerItem('');
                    flashSaved('Food note saved');
                  }}
                  className="space-y-4"
                >
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTriggerKind('triggered')}
                      className={`min-h-[44px] rounded-xl text-[13px] font-medium border cursor-pointer ${
                        triggerKind === 'triggered'
                          ? 'bg-[#8C4261] border-[#8C4261] text-white'
                          : 'bg-white border-[#EAE1EE] text-[#5F5466]'
                      }`}
                    >
                      Triggered discomfort
                    </button>
                    <button
                      type="button"
                      onClick={() => setTriggerKind('eased')}
                      className={`min-h-[44px] rounded-xl text-[13px] font-medium border cursor-pointer ${
                        triggerKind === 'eased'
                          ? 'bg-[#446B5C] border-[#446B5C] text-white'
                          : 'bg-white border-[#EAE1EE] text-[#5F5466]'
                      }`}
                    >
                      Felt soothing
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={triggerItem}
                    onChange={(e) => setTriggerItem(e.target.value)}
                    placeholder="e.g., Late spicy dinner, warm moong khichdi…"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF7FB] border border-[#E5DAE9] text-[13.5px] focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {config.triggerSymptomOptions.map((sym) => (
                      <button
                        key={sym}
                        type="button"
                        onClick={() => setTriggerSymptom(sym)}
                        className={`min-h-[36px] px-3 rounded-xl text-[12px] font-medium cursor-pointer ${
                          triggerSymptom === sym
                            ? 'bg-[#6E4378] text-white'
                            : 'bg-[#F3EDF5] text-[#4A2B52]'
                        }`}
                      >
                        {sym}
                      </button>
                    ))}
                  </div>
                  <button
                    type="submit"
                    className={`w-full min-h-[48px] bg-[#6E4378] text-white text-[14.5px] font-medium cursor-pointer ${btnRadius}`}
                  >
                    Save food cue
                  </button>
                </form>
              ) : (
                <div className="space-y-2.5">
                  {trackerData.triggers.length === 0 ? (
                    <p className="text-[13px] text-[#7D7184] bg-[#FAF7FB] rounded-2xl p-4">
                      No food or acidity cues logged yet.
                    </p>
                  ) : (
                    trackerData.triggers.slice(0, 12).map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between gap-2 bg-[#FAF7FB] rounded-xl px-3.5 py-2.5 text-[13px]"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-[#2D2630] truncate">{t.item}</p>
                          <p className="text-[11.5px] text-[#7D7184]">
                            {t.symptom} · {formatShortDate(t.dateKey)}
                          </p>
                        </div>
                        <span
                          className={`text-[11px] font-medium px-2.5 py-1 rounded-full shrink-0 ${
                            t.kind === 'eased'
                              ? 'bg-[#F1F6F3] text-[#2B493E]'
                              : 'bg-[#FAF2F5] text-[#8C4261]'
                          }`}
                        >
                          {t.kind === 'eased' ? 'Soothing' : 'Trigger'}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )
            )}

            {/* PELVIC FLOOR & POSTURE PAUSES (Prenatal & Postpartum) */}
            {isPelvic && (
              mode === 'log' ? (
                <div className="py-4 flex flex-col items-center gap-5">
                  <div className="flex items-center gap-6">
                    <button
                      type="button"
                      aria-label="Remove pause"
                      onClick={() =>
                        onUpdateTrackerData((prev) => ({
                          ...prev,
                          [pelvicKey]: [
                            ...prev[pelvicKey].filter((p) => p.dateKey !== todayKey),
                            { dateKey: todayKey, sessions: Math.max(0, pelvicToday - 1) },
                          ],
                        }))
                      }
                      className="min-h-[54px] min-w-[54px] rounded-full bg-[#F6F2F7] border border-[#E5DAE9] flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-5 h-5" />
                    </button>
                    <div className="text-center min-w-[100px]">
                      <p className="font-serif text-[48px] leading-none text-[#446B5C] tabular-nums">
                        {pelvicToday}
                      </p>
                      <p className="text-[13px] text-[#6B5F72] mt-1">
                        gentle sets today
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Log pause"
                      onClick={() =>
                        onUpdateTrackerData((prev) => ({
                          ...prev,
                          [pelvicKey]: [
                            ...prev[pelvicKey].filter((p) => p.dateKey !== todayKey),
                            { dateKey: todayKey, sessions: pelvicToday + 1 },
                          ],
                        }))
                      }
                      className="min-h-[54px] min-w-[54px] rounded-full bg-[#446B5C] text-white flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>
                  <p className="text-[12.5px] leading-[1.55] text-[#6B5F72] text-center max-w-[300px]">
                    Inhale wide into your ribs, exhale with a soft gentle lift. Stop if you feel pain, heaviness, or strain, and follow your doctor’s clearance timeline.
                  </p>
                </div>
              ) : (
                <div className="bg-[#FAF7FB] rounded-2xl p-4 space-y-2">
                  <p className="text-[12.5px] font-medium text-[#4F4554]">
                    Last 7 days
                  </p>
                  <ConsistencyDots
                    days={week.map((w) => {
                      const entry = trackerData[pelvicKey].find((p) => p.dateKey === w.key);
                      return {
                        label: w.label === 'Today' ? 'Now' : w.label,
                        done: Boolean(entry && entry.sessions > 0),
                        logged: Boolean(entry),
                      };
                    })}
                  />
                </div>
              )
            )}

            {/* PREGNANT Wk 28+: HOSPITAL BAG CHECKLIST */}
            {trackerId === 'hospital_bag' && (
              <div className="space-y-4">
                {(['Documents', 'Mom', 'Baby'] as const).map((group) => {
                  const groupItems = trackerData.hospitalBag.filter((i) => i.group === group);
                  return (
                    <div key={group} className="space-y-1.5">
                      <p className="text-[12px] font-semibold text-[#6E4378]">{group}</p>
                      <div className="bg-[#FAF7FB] rounded-2xl divide-y divide-[#EFE7F3]">
                        {groupItems.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() =>
                              onUpdateTrackerData((prev) => ({
                                ...prev,
                                hospitalBag: prev.hospitalBag.map((x) =>
                                  x.id === item.id ? { ...x, packed: !x.packed } : x
                                ),
                              }))
                            }
                            className="w-full px-3.5 py-3 flex items-center gap-3 text-left cursor-pointer"
                          >
                            <span
                              className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 ${
                                item.packed
                                  ? 'bg-[#446B5C] border-[#446B5C] text-white'
                                  : 'bg-white border-[#CFC1D6]'
                              }`}
                            >
                              {item.packed && <Check className="w-3.5 h-3.5" />}
                            </span>
                            <span
                              className={`text-[13.5px] ${
                                item.packed
                                  ? 'text-[#7D7184] line-through'
                                  : 'text-[#2D2630]'
                              }`}
                            >
                              {item.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!bagInput.trim()) return;
                    onUpdateTrackerData((prev) => ({
                      ...prev,
                      hospitalBag: [
                        ...prev.hospitalBag,
                        {
                          id: `bag-${Date.now()}`,
                          label: bagInput.trim(),
                          group: bagGroup,
                          packed: false,
                        },
                      ],
                    }));
                    setBagInput('');
                    flashSaved('Added to list');
                  }}
                  className="flex gap-2 pt-1"
                >
                  <select
                    value={bagGroup}
                    onChange={(e) =>
                      setBagGroup(e.target.value as 'Mom' | 'Baby' | 'Documents')
                    }
                    className="min-h-[42px] px-2.5 rounded-xl bg-[#FAF7FB] border border-[#E5DAE9] text-[12px]"
                  >
                    <option>Mom</option>
                    <option>Baby</option>
                    <option>Documents</option>
                  </select>
                  <input
                    type="text"
                    value={bagInput}
                    onChange={(e) => setBagInput(e.target.value)}
                    placeholder="Add item…"
                    className="flex-1 min-h-[42px] px-3 rounded-xl bg-[#FAF7FB] border border-[#E5DAE9] text-[13px] focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Add bag item"
                    className="min-h-[42px] min-w-[42px] rounded-xl bg-[#6E4378] text-white flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </form>
              </div>
            )}

            {/* POSTPARTUM: FEEDING LOG */}
            {trackerId === 'feedings' && (
              mode === 'log' ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['left', 'Left'],
                        ['right', 'Right'],
                        ['both', 'Both'],
                        ['pump', 'Pumped'],
                        ['formula', 'Formula'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setFeedType(id)}
                        className={`min-h-[44px] rounded-xl text-[13px] font-medium border cursor-pointer ${
                          feedType === id
                            ? 'bg-[#446B5C] border-[#446B5C] text-white'
                            : 'bg-[#F1F6F3] border-[#D3E2DA] text-[#2B493E]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[12px] text-[#6B5F72] mb-1">
                        Minutes
                      </label>
                      <input
                        type="number"
                        value={feedDuration}
                        onChange={(e) => setFeedDuration(e.target.value)}
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF7FB] border border-[#E5DAE9] text-[14px] tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] text-[#6B5F72] mb-1">
                        Amount (mL, opt)
                      </label>
                      <input
                        type="number"
                        value={feedMl}
                        onChange={(e) => setFeedMl(e.target.value)}
                        placeholder="e.g. 60"
                        className="w-full min-h-[44px] px-3 rounded-xl bg-[#FAF7FB] border border-[#E5DAE9] text-[14px] tabular-nums"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateTrackerData((prev) => ({
                        ...prev,
                        feedings: [
                          {
                            id: `feed-${Date.now()}`,
                            dateKey: todayKey,
                            timeIso: new Date().toISOString(),
                            type: feedType,
                            durationMin: feedDuration ? Number(feedDuration) : undefined,
                            amountMl: feedMl ? Number(feedMl) : undefined,
                          },
                          ...prev.feedings,
                        ],
                      }));
                      setFeedMl('');
                      flashSaved('Feed logged');
                    }}
                    className={`w-full min-h-[48px] bg-[#446B5C] text-white text-[14.5px] font-medium cursor-pointer ${btnRadius}`}
                  >
                    Save feeding
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="bg-[#FAF7FB] rounded-2xl p-3.5">
                    <p className="text-[12px] font-medium text-[#4F4554] mb-1">
                      Feeds per day (last 7 days)
                    </p>
                    <BarTrendChart
                      data={week.map((w) => ({
                        label: w.label,
                        value: trackerData.feedings.filter((f) => f.dateKey === w.key).length,
                      }))}
                      maxValue={10}
                      unit="feeds"
                      color="#446B5C"
                    />
                  </div>
                  {trackerData.feedings.slice(0, 8).map((f) => (
                    <div
                      key={f.id}
                      className="flex items-center justify-between bg-[#FAF7FB] rounded-xl px-3.5 py-2.5 text-[12.5px]"
                    >
                      <span className="font-medium text-[#2D2630] capitalize">
                        {f.type}
                        {f.durationMin ? ` · ${f.durationMin}m` : ''}
                        {f.amountMl ? ` · ${f.amountMl}mL` : ''}
                      </span>
                      <span className="text-[#7D7184]">
                        {new Date(f.timeIso).toLocaleTimeString([], {
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  ))}
                </div>
              )
            )}

            {/* POSTPARTUM: DIAPER TALLY */}
            {trackerId === 'diapers' && (
              mode === 'log' ? (
                <div className="space-y-3">
                  <p className="text-[12.5px] text-[#6B5F72]">
                    Tap once to log a diaper change—helpful during newborn paediatric check-ins.
                  </p>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(
                      [
                        ['wet', 'Wet'],
                        ['dirty', 'Dirty'],
                        ['both', 'Both'],
                      ] as const
                    ).map(([kind, label]) => (
                      <button
                        key={kind}
                        type="button"
                        onClick={() => {
                          onUpdateTrackerData((prev) => ({
                            ...prev,
                            diapers: [
                              {
                                id: `dip-${Date.now()}`,
                                dateKey: todayKey,
                                timeIso: new Date().toISOString(),
                                kind: kind as DiaperEntry['kind'],
                              },
                              ...prev.diapers,
                            ],
                          }));
                          flashSaved(`${label} diaper logged`);
                        }}
                        className="min-h-[64px] rounded-2xl bg-[#F1F6F3] hover:bg-[#E2EFE8] border border-[#D3E2DA] text-[#2B493E] text-[14px] font-semibold cursor-pointer"
                      >
                        + {label}
                      </button>
                    ))}
                  </div>
                  <p className="text-[13px] text-center text-[#554A5C] pt-1 tabular-nums">
                    Today:{' '}
                    {trackerData.diapers.filter((d) => d.dateKey === todayKey && d.kind !== 'dirty').length}{' '}
                    wet ·{' '}
                    {trackerData.diapers.filter((d) => d.dateKey === todayKey && d.kind !== 'wet').length}{' '}
                    dirty
                  </p>
                </div>
              ) : (
                <div className="bg-[#FAF7FB] rounded-2xl p-3.5">
                  <p className="text-[12px] font-medium text-[#4F4554] mb-1">
                    Total changes (last 7 days)
                  </p>
                  <BarTrendChart
                    data={week.map((w) => ({
                      label: w.label,
                      value: trackerData.diapers.filter((d) => d.dateKey === w.key).length,
                    }))}
                    maxValue={10}
                    unit="changes"
                    color="#446B5C"
                  />
                </div>
              )
            )}

            {/* POSTPARTUM: BABY SLEEP */}
            {trackerId === 'baby_sleep' && (
              mode === 'log' ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-center gap-6 py-2">
                    <button
                      type="button"
                      onClick={() => setNapMin((v) => Math.max(15, v - 15))}
                      className="min-h-[52px] min-w-[52px] rounded-full bg-[#F6F2F7] border border-[#E5DAE9] flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-5 h-5" />
                    </button>
                    <div className="text-center min-w-[110px]">
                      <p className="font-serif text-[42px] leading-none text-[#446B5C] tabular-nums">
                        {napMin}
                      </p>
                      <p className="text-[12.5px] text-[#6B5F72] mt-1">minutes</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNapMin((v) => Math.min(360, v + 15))}
                      className="min-h-[52px] min-w-[52px] rounded-full bg-[#F6F2F7] border border-[#E5DAE9] flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="flex justify-center gap-2">
                    {[30, 45, 60, 90, 120].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setNapMin(m)}
                        className={`min-h-[38px] px-3 rounded-xl text-[12px] font-medium tabular-nums cursor-pointer ${
                          napMin === m
                            ? 'bg-[#446B5C] text-white'
                            : 'bg-[#F1F6F3] text-[#2B493E]'
                        }`}
                      >
                        {m}m
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateTrackerData((prev) => ({
                        ...prev,
                        babySleeps: [
                          {
                            id: `nap-${Date.now()}`,
                            dateKey: todayKey,
                            timeIso: new Date().toISOString(),
                            durationMin: napMin,
                          },
                          ...prev.babySleeps,
                        ],
                      }));
                      flashSaved('Nap logged');
                    }}
                    className={`w-full min-h-[48px] bg-[#446B5C] text-white text-[14.5px] font-medium cursor-pointer ${btnRadius}`}
                  >
                    Save sleep stretch
                  </button>
                </div>
              ) : (
                <div className="bg-[#FAF7FB] rounded-2xl p-3.5">
                  <p className="text-[12px] font-medium text-[#4F4554] mb-1">
                    Logged baby sleep hours (last 7 days)
                  </p>
                  <BarTrendChart
                    data={week.map((w) => {
                      const mins = trackerData.babySleeps
                        .filter((s) => s.dateKey === w.key)
                        .reduce((a, b) => a + b.durationMin, 0);
                      return {
                        label: w.label,
                        value: mins ? Number((mins / 60).toFixed(1)) : 0,
                      };
                    })}
                    maxValue={14}
                    unit="hours"
                    color="#446B5C"
                  />
                </div>
              )
            )}

            {/* POSTPARTUM: LOCHIA / RECOVERY BLEEDING */}
            {trackerId === 'lochia' && (
              mode === 'log' ? (
                <div className="space-y-4">
                  <div>
                    <p className="text-[12.5px] font-medium text-[#6B5F72] mb-2">
                      Flow today
                    </p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(['none', 'light', 'moderate', 'heavy'] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setLochiaFlow(f)}
                          className={`min-h-[42px] rounded-xl text-[12px] font-medium capitalize border cursor-pointer ${
                            lochiaFlow === f
                              ? f === 'heavy'
                                ? 'bg-[#8E2A3C] border-[#8E2A3C] text-white'
                                : 'bg-[#446B5C] border-[#446B5C] text-white'
                              : 'bg-white border-[#EAE1EE] text-[#5F5466]'
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-[12.5px] font-medium text-[#6B5F72] mb-2">
                      Colour
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          ['bright_red', 'Bright red'],
                          ['pink_brown', 'Pink / brown'],
                          ['yellow_white', 'Yellow / white'],
                          ['none', 'None'],
                        ] as const
                      ).map(([c, label]) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setLochiaColor(c)}
                          className={`min-h-[40px] rounded-xl text-[12.5px] font-medium border cursor-pointer ${
                            lochiaColor === c
                              ? 'bg-[#6E4378] border-[#6E4378] text-white'
                              : 'bg-[#FAF7FB] border-[#EAE1EE] text-[#5F5466]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {lochiaCue && (
                    <div className="rounded-2xl bg-[#FDF1F3] border border-[#EBC6CC] p-3.5 text-[12.5px] text-[#7D2435] space-y-2">
                      <p className="font-medium">{lochiaCue.message}</p>
                      {renderSafetyCalls(true)}
                    </div>
                  )}
                  <textarea
                    rows={2}
                    value={lochiaNote}
                    onChange={(e) => setLochiaNote(e.target.value)}
                    placeholder="Incision, soreness, or comfort note…"
                    className="w-full p-3.5 rounded-xl bg-[#FAF7FB] border border-[#E5DAE9] text-[13px] resize-none focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateTrackerData((prev) => ({
                        ...prev,
                        lochiaLogs: [
                          ...prev.lochiaLogs.filter((l) => l.dateKey !== todayKey),
                          {
                            dateKey: todayKey,
                            flow: lochiaFlow,
                            color: lochiaColor,
                            comfortNote: lochiaNote.trim(),
                          },
                        ].sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
                      }));
                      flashSaved('Recovery log saved');
                    }}
                    className={`w-full min-h-[48px] bg-[#446B5C] text-white text-[14.5px] font-medium cursor-pointer ${btnRadius}`}
                  >
                    Save recovery check
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {trackerData.lochiaLogs.length === 0 ? (
                    <p className="text-[13px] text-[#7D7184] bg-[#FAF7FB] rounded-2xl p-4">
                      No recovery bleeding logs yet.
                    </p>
                  ) : (
                    trackerData.lochiaLogs.slice(0, 10).map((l) => (
                      <div
                        key={l.dateKey}
                        className="bg-[#FAF7FB] rounded-xl px-3.5 py-2.5 text-[13px] space-y-0.5"
                      >
                        <div className="flex justify-between">
                          <span className="font-medium text-[#2D2630] capitalize">
                            {l.flow} · {l.color.replace('_', ' ')}
                          </span>
                          <span className="text-[#7D7184]">
                            {formatShortDate(l.dateKey)}
                          </span>
                        </div>
                        {l.comfortNote && (
                          <p className="text-[12px] text-[#6B5F72]">{l.comfortNote}</p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )
            )}

            {/* POSTPARTUM: WEEKLY EMOTIONAL WELLBEING (non-diagnostic, warm support) */}
            {trackerId === 'wellbeing' && (
              mode === 'log' ? (
                <div className="space-y-4">
                  <p className="text-[13px] leading-[1.55] text-[#554A5C]">
                    Over the past week, how steady and supported have you felt emotionally? This is a gentle reflection—never a score or diagnosis.
                  </p>
                  <div className="space-y-2">
                    {(
                      [
                        ['steady', 'Mostly steady & supported'],
                        ['mostly_okay', 'Up and down, managing okay'],
                        ['tired_heavy', 'Often overwhelmed or tearful'],
                        ['struggling', 'Feeling very low or unsafe'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setWellFeeling(id)}
                        className={`w-full min-h-[48px] px-4 rounded-xl border text-left text-[13.5px] font-medium flex items-center justify-between cursor-pointer ${
                          wellFeeling === id
                            ? id === 'struggling'
                              ? 'bg-[#FDF1F3] border-[#B44C5E] text-[#7D2435]'
                              : 'bg-[#F1F6F3] border-[#446B5C] text-[#2B493E]'
                            : 'bg-white border-[#EAE1EE] text-[#4F4554]'
                        }`}
                      >
                        <span>{label}</span>
                        {wellFeeling === id && <Check className="w-4 h-4" />}
                      </button>
                    ))}
                  </div>

                  {(wellFeeling === 'tired_heavy' || wellFeeling === 'struggling') && (
                    <div className="rounded-2xl bg-[#FDF1F3] border border-[#EBC6CC] p-3.5 text-[12.5px] leading-[1.5] text-[#7D2435] space-y-2">
                      <p>
                        You do not have to carry heavy weeks alone. Speaking with a loved one, your OB-GYN, or a perinatal counsellor helps—and Tele-MANAS (14416) offers free, confidential support anytime.
                      </p>
                      {renderSafetyCalls(false, true)}
                      <button
                        type="button"
                        onClick={() => {
                          onAddDoctorQuestion(
                            'I have felt emotionally heavy over the past week—who could I speak with for postpartum support?'
                          );
                          flashSaved('Added to doctor list');
                        }}
                        className="text-[12px] font-semibold text-[#6E4378] underline cursor-pointer"
                      >
                        Add this to my doctor visit list
                      </button>
                    </div>
                  )}

                  <textarea
                    rows={2}
                    value={wellNote}
                    onChange={(e) => setWellNote(e.target.value)}
                    placeholder="Private reflection note (stays on device)…"
                    className="w-full p-3.5 rounded-xl bg-[#FAF7FB] border border-[#E5DAE9] text-[13px] resize-none focus:outline-none"
                  />

                  <button
                    type="button"
                    onClick={() => {
                      onUpdateTrackerData((prev) => ({
                        ...prev,
                        wellbeingLogs: [
                          ...prev.wellbeingLogs.filter((w) => w.dateKey !== todayKey),
                          {
                            dateKey: todayKey,
                            feeling: wellFeeling,
                            supportNote: wellNote.trim(),
                          },
                        ].sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
                      }));
                      flashSaved('Reflection saved privately');
                    }}
                    className={`w-full min-h-[48px] bg-[#446B5C] text-white text-[14.5px] font-medium cursor-pointer ${btnRadius}`}
                  >
                    Save reflection
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {trackerData.wellbeingLogs.length === 0 ? (
                    <p className="text-[13px] text-[#7D7184] bg-[#FAF7FB] rounded-2xl p-4">
                      No emotional reflections logged yet.
                    </p>
                  ) : (
                    trackerData.wellbeingLogs.slice(0, 8).map((w) => (
                      <div key={w.dateKey} className="bg-[#FAF7FB] rounded-xl p-3 space-y-0.5 text-[13px]">
                        <div className="flex justify-between">
                          <span className="font-medium text-[#2D2630]">
                            {w.feeling === 'steady'
                              ? 'Mostly steady'
                              : w.feeling === 'mostly_okay'
                                ? 'Up and down'
                                : w.feeling === 'tired_heavy'
                                  ? 'Overwhelmed / tearful'
                                  : 'Feeling very low'}
                          </span>
                          <span className="text-[#7D7184]">{formatShortDate(w.dateKey)}</span>
                        </div>
                        {w.supportNote && (
                          <p className="text-[12px] text-[#6B5F72]">{w.supportNote}</p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </SheetPortal>
  );
}
