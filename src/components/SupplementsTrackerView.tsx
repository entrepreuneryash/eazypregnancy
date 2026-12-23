import React, { useMemo, useState } from 'react';
import {
  AlarmClock,
  Bell,
  BellOff,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Pill,
  Plus,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { toLocalDateKey } from '../data/trackers';
import { useAdminConfig } from '../data/adminConfig';
import {
  buildDefaultDoses,
  formatTime24To12,
  getBrowserNotificationPermission,
  getDailyDoseSummary,
  getPeriodBucket,
  getSupplementDoses,
  playGentleAlarmChime,
  setDoseStatusOnItem,
} from '../utils/supplements';
import type {
  DoseStatus,
  PlatformStyle,
  SupplementDoseSlot,
  SupplementItem,
  TrackerData,
  UserProfile,
} from '../types';

interface SupplementsTrackerViewProps {
  profile: UserProfile;
  platform: PlatformStyle;
  trackerData: TrackerData;
  onUpdateTrackerData: (updater: (prev: TrackerData) => TrackerData) => void;
  onFlash: (msg: string) => void;
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const d = new Date(`${dateKey}T00:00:00`);
  d.setDate(d.getDate() + deltaDays);
  return toLocalDateKey(d);
}

function formatDateHeading(dateKey: string, todayKey: string): string {
  if (dateKey === todayKey) return 'Today';
  const yesterday = shiftDateKey(todayKey, -1);
  if (dateKey === yesterday) return 'Yesterday';
  const d = new Date(`${dateKey}T00:00:00`);
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

function summarizeFrequency(doses: SupplementDoseSlot[]): string {
  if (doses.length === 1) return `Once daily · ${formatTime24To12(doses[0].time24)}`;
  if (doses.length === 2) {
    return `Twice daily · ${formatTime24To12(doses[0].time24)}, ${formatTime24To12(doses[1].time24)}`;
  }
  return `3 times daily · ${doses.map((d) => formatTime24To12(d.time24)).join(', ')}`;
}

const DOSE_LABELS_BY_INDEX = ['Morning', 'Afternoon', 'Night'];

const DOSE_PERIOD_OPTIONS: Array<{ label: string; defaultTime: string }> = [
  { label: 'Morning', defaultTime: '08:00' },
  { label: 'Afternoon', defaultTime: '14:00' },
  { label: 'Evening', defaultTime: '18:00' },
  { label: 'Night', defaultTime: '21:00' },
];

export function SupplementsTrackerView({
  profile,
  platform,
  trackerData,
  onUpdateTrackerData,
  onFlash,
}: SupplementsTrackerViewProps) {
  const { config } = useAdminConfig();
  const todayKey = useMemo(() => toLocalDateKey(), []);
  const btnRadius = platform === 'ios' ? 'rounded-2xl' : 'rounded-full';

  const [view, setView] = useState<'schedule' | 'manage'>(() =>
    trackerData.supplements.length === 0 ? 'manage' : 'schedule'
  );
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserNotificationPermission()
  );
  const [recentlyPoppedKey, setRecentlyPoppedKey] = useState<string | null>(null);

  // Add / edit form state
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftDosage, setDraftDosage] = useState('');
  const [draftFreq, setDraftFreq] = useState<1 | 2 | 3>(1);
  const [draftDoses, setDraftDoses] = useState<SupplementDoseSlot[]>(() =>
    buildDefaultDoses(1, true, true)
  );

  const summary = useMemo(
    () => getDailyDoseSummary(trackerData.supplements, selectedDate, todayKey),
    [trackerData.supplements, selectedDate, todayKey]
  );

  const groupedEntries = useMemo(() => {
    const groups: Array<{
      bucket: 'Morning' | 'Afternoon' | 'Evening & Night';
      items: typeof summary.entries;
    }> = [
      { bucket: 'Morning', items: [] },
      { bucket: 'Afternoon', items: [] },
      { bucket: 'Evening & Night', items: [] },
    ];
    for (const entry of summary.entries) {
      const bucket = getPeriodBucket(entry.dose.time24);
      const found = groups.find((g) => g.bucket === bucket);
      found?.items.push(entry);
    }
    return groups.filter((g) => g.items.length > 0);
  }, [summary.entries]);

  const handleRequestNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifPerm('unsupported');
      onFlash('In-app reminders stay active');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setNotifPerm(perm);
      if (perm === 'granted') {
        onFlash('Medicine alerts enabled');
        playGentleAlarmChime();
      } else {
        onFlash('In-app alerts will still show');
      }
    } catch {
      onFlash('In-app alerts remain active');
    }
  };

  const handleSetDoseStatus = (
    item: SupplementItem,
    doseId: string,
    target: DoseStatus | null
  ) => {
    if (target === 'taken') {
      const key = `${item.id}-${doseId}-${selectedDate}`;
      setRecentlyPoppedKey(key);
      window.setTimeout(() => {
        setRecentlyPoppedKey((prev) => (prev === key ? null : prev));
      }, 300);
    }
    onUpdateTrackerData((prev) => ({
      ...prev,
      supplements: prev.supplements.map((s) =>
        s.id === item.id ? setDoseStatusOnItem(s, selectedDate, doseId, target) : s
      ),
    }));
    if (target === 'taken') onFlash(`${item.name} marked taken`);
    else if (target === 'skipped') onFlash(`${item.name} marked not taken`);
  };

  const openNewForm = (prefillName = '') => {
    setEditingId(null);
    setDraftName(prefillName);
    setDraftDosage('');
    setDraftFreq(1);
    setDraftDoses(buildDefaultDoses(1, true, true));
    setFormOpen(true);
  };

  const openEditForm = (item: SupplementItem) => {
    const existing = getSupplementDoses(item);
    const freq = (existing.length <= 1 ? 1 : existing.length === 2 ? 2 : 3) as 1 | 2 | 3;
    setEditingId(item.id);
    setDraftName(item.name);
    setDraftDosage(item.dosageNote || '');
    setDraftFreq(freq);
    setDraftDoses(existing.map((d) => ({ ...d })));
    setFormOpen(true);
  };

  const handleFreqChange = (freq: 1 | 2 | 3) => {
    setDraftFreq(freq);
    setDraftDoses((prev) => buildDefaultDoses(freq, true, true, prev));
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = draftName.trim();
    if (!cleanName) return;
    const normalizedDoses = draftDoses.slice(0, draftFreq).map((d, idx) => ({
      ...d,
      label: d.label.trim() || DOSE_LABELS_BY_INDEX[idx] || `Dose ${idx + 1}`,
      time24: d.time24 || '08:00',
    }));
    const timeSummary = summarizeFrequency(normalizedDoses);
    const anyReminder = normalizedDoses.some((d) => d.reminderEnabled);

    if (editingId) {
      onUpdateTrackerData((prev) => ({
        ...prev,
        supplements: prev.supplements.map((s) =>
          s.id === editingId
            ? {
                ...s,
                name: cleanName,
                dosageNote: draftDosage.trim() || undefined,
                frequencyPerDay: draftFreq,
                doses: normalizedDoses,
                timeHint: timeSummary,
                reminderEnabled: anyReminder,
              }
            : s
        ),
      }));
      onFlash(`${cleanName} updated`);
    } else {
      const next: SupplementItem = {
        id: `supp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        dosageNote: draftDosage.trim() || undefined,
        frequencyPerDay: draftFreq,
        doses: normalizedDoses,
        timeHint: timeSummary,
        reminderEnabled: anyReminder,
        doseLogs: {},
        takenDates: [],
      };
      onUpdateTrackerData((prev) => ({
        ...prev,
        supplements: [...prev.supplements, next],
      }));
      onFlash(`${cleanName} scheduled`);
    }
    setFormOpen(false);
    setEditingId(null);
    setView('schedule');
  };

  return (
    <div className="space-y-4">
      {/* Segmented switcher: Daily Check-in vs Set Up Meds */}
      <div className="grid grid-cols-2 gap-1 p-1 bg-[#EFE8F3] rounded-xl">
        <button
          type="button"
          onClick={() => {
            setFormOpen(false);
            setView('schedule');
          }}
          className={`min-h-[38px] rounded-lg text-[13px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            view === 'schedule' ? 'bg-white text-[#2D2630]' : 'text-[#6B5F72]'
          }`}
        >
          <AlarmClock className="w-3.5 h-3.5" />
          <span>Daily doses</span>
        </button>
        <button
          type="button"
          onClick={() => setView('manage')}
          className={`min-h-[38px] rounded-lg text-[13px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            view === 'manage' ? 'bg-white text-[#2D2630]' : 'text-[#6B5F72]'
          }`}
        >
          <Pill className="w-3.5 h-3.5" />
          <span>My medicines ({trackerData.supplements.length})</span>
        </button>
      </div>

      {/* ==================== DAILY TAKEN / NOT TAKEN SCHEDULE ==================== */}
      {view === 'schedule' && (
        <div className="space-y-4 animate-tab-enter">
          {/* Date switcher + Progress Card */}
          <div className="bg-white border border-[#E6DCEB] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSelectedDate((d) => shiftDateKey(d, -1))}
                  aria-label="Previous day"
                  className="w-9 h-9 rounded-full hover:bg-[#F3EDF5] flex items-center justify-center text-[#5F5466] cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-[14.5px] font-semibold text-[#2D2630] min-w-[84px] text-center">
                  {formatDateHeading(selectedDate, todayKey)}
                </span>
                <button
                  type="button"
                  disabled={selectedDate >= todayKey}
                  onClick={() => setSelectedDate((d) => shiftDateKey(d, 1))}
                  aria-label="Next day"
                  className="w-9 h-9 rounded-full hover:bg-[#F3EDF5] flex items-center justify-center text-[#5F5466] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <span className="text-[15px] font-semibold text-[#446B5C] tabular-nums">
                {summary.takenDoses}/{summary.totalDoses} taken
              </span>
            </div>

            {summary.totalDoses > 0 && (
              <>
                <div
                  className="h-2.5 w-full rounded-full bg-[#EDF3F0] overflow-hidden"
                  role="progressbar"
                  aria-valuenow={summary.progressPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full rounded-full bg-[#446B5C] transition-all duration-300"
                    style={{ width: `${summary.progressPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[12px] text-[#6B5F72] tabular-nums">
                  <span>{summary.pendingDoses} left</span>
                  <span>
                    {summary.skippedDoses > 0
                      ? `${summary.skippedDoses} not taken`
                      : summary.nextUpcoming && selectedDate === todayKey
                        ? `Next: ${formatTime24To12(summary.nextUpcoming.dose.time24)}`
                        : 'All set for now'}
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Notification & gentle alarm chime bar */}
          <div className="bg-[#F3EDF5] rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Bell className="w-4 h-4 text-[#6E4378] shrink-0" />
              <p className="text-[12px] text-[#4F4554] leading-[1.35] truncate">
                {notifPerm === 'granted'
                  ? 'Alerts & in-app chime active'
                  : notifPerm === 'denied'
                    ? 'In-app alerts active (browser blocked)'
                    : 'Turn on gentle reminders'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  playGentleAlarmChime();
                  onFlash('Playing gentle chime');
                }}
                aria-label="Test gentle alarm chime"
                className="min-h-[32px] px-2.5 rounded-full bg-white border border-[#DED2E4] text-[#4A2B52] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Chime</span>
              </button>
              {notifPerm !== 'granted' && notifPerm !== 'unsupported' && (
                <button
                  type="button"
                  onClick={handleRequestNotifications}
                  className="min-h-[32px] px-3 rounded-full bg-[#6E4378] text-white text-[11.5px] font-medium cursor-pointer"
                >
                  Allow
                </button>
              )}
            </div>
          </div>

          {/* Empty state */}
          {summary.totalDoses === 0 ? (
            <div className="bg-white border border-dashed border-[#D8CAE0] rounded-2xl p-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#F3EDF5] text-[#6E4378] flex items-center justify-center mx-auto">
                <Pill className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="font-serif text-[19px] text-[#2D2630]">
                  Set up your daily medicines
                </h3>
                <p className="text-[13px] leading-[1.5] text-[#6B5F72] max-w-[260px] mx-auto">
                  Add prescribed iron, folic acid, or medicines (once, twice, or 3 times daily) with gentle alarms.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setView('manage');
                  openNewForm();
                }}
                className={`min-h-[44px] px-5 bg-[#6E4378] text-white text-[13.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer ${btnRadius}`}
              >
                <Plus className="w-4 h-4" />
                <span>Add medicine</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {groupedEntries.map((group) => (
                <section key={group.bucket} className="space-y-2">
                  <h3 className="text-[12.5px] font-semibold text-[#6E4378] px-0.5">
                    {group.bucket}
                  </h3>
                  <div className="space-y-2">
                    {group.items.map(({ supplement, dose, status, timing }) => {
                      const popKey = `${supplement.id}-${dose.id}-${selectedDate}`;
                      const isPopping = recentlyPoppedKey === popKey;
                      const isTaken = status === 'taken';
                      const isSkipped = status === 'skipped';
                      const isDue = timing === 'due';
                      const isMissed = timing === 'missed';

                      return (
                        <div
                          key={`${supplement.id}-${dose.id}`}
                          className={`bg-white border rounded-2xl p-3.5 space-y-2.5 transition-colors ${
                            isTaken
                              ? 'border-[#C7DDD2] bg-[#F8FBF9]'
                              : isDue
                                ? 'border-[#6E4378] bg-[#FCF9FE]'
                                : isMissed
                                  ? 'border-[#E6C9CE]'
                                  : 'border-[#EAE1EE]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-1.5 text-[11.5px] font-medium flex-wrap">
                                <span className="inline-flex items-center gap-1 text-[#4F4554] tabular-nums">
                                  <Clock className="w-3 h-3" />
                                  {formatTime24To12(dose.time24)}
                                </span>
                                <span className="text-[#C7BCCE]">·</span>
                                <span
                                  className={`inline-flex items-center gap-1 ${
                                    isTaken
                                      ? 'text-[#446B5C]'
                                      : isSkipped
                                        ? 'text-[#7D7184]'
                                        : isDue
                                          ? 'text-[#6E4378]'
                                          : isMissed
                                            ? 'text-[#8E2A3C]'
                                            : 'text-[#7D7184]'
                                  }`}
                                >
                                  {isDue && (
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#6E4378] animate-soft-pulse" />
                                  )}
                                  {isTaken
                                    ? 'Taken'
                                    : isSkipped
                                      ? 'Not taken'
                                      : isDue
                                        ? 'Due now'
                                        : isMissed
                                          ? 'Missed earlier'
                                          : 'Upcoming'}
                                </span>
                              </div>
                              <p
                                className={`text-[15px] font-medium leading-tight ${
                                  isTaken
                                    ? 'text-[#2D4D40] line-through decoration-[#446B5C]/45'
                                    : isSkipped
                                      ? 'text-[#7D7184]'
                                      : 'text-[#2D2630]'
                                }`}
                              >
                                {supplement.name}
                              </p>
                              <p className="text-[12px] text-[#7D7184] flex items-center gap-2 flex-wrap">
                                <span>
                                  {dose.label}
                                  {supplement.dosageNote ? ` · ${supplement.dosageNote}` : ''}
                                </span>
                                {dose.reminderEnabled && (
                                  <span className="inline-flex items-center gap-0.5 text-[#6E4378]">
                                    <Bell className="w-3 h-3" />
                                    {dose.alarmSoundEnabled && <Volume2 className="w-3 h-3" />}
                                  </span>
                                )}
                              </p>
                            </div>
                          </div>

                          {/* Crisp Taken / Not taken action buttons */}
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                handleSetDoseStatus(
                                  supplement,
                                  dose.id,
                                  isTaken ? null : 'taken'
                                )
                              }
                              aria-pressed={isTaken}
                              className={`min-h-[42px] rounded-xl text-[13px] font-medium inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.97] cursor-pointer ${
                                isPopping ? 'animate-check-pop' : ''
                              } ${
                                isTaken
                                  ? 'bg-[#446B5C] text-white'
                                  : 'bg-[#F1F6F3] border border-[#CFE0D7] text-[#2F5244] hover:bg-[#E6F0EA]'
                              }`}
                            >
                              <Check className="w-4 h-4" />
                              <span>{isTaken ? 'Taken' : 'Mark taken'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                handleSetDoseStatus(
                                  supplement,
                                  dose.id,
                                  isSkipped ? null : 'skipped'
                                )
                              }
                              aria-pressed={isSkipped}
                              className={`min-h-[42px] rounded-xl text-[13px] font-medium inline-flex items-center justify-center gap-1.5 transition-all active:scale-[0.97] cursor-pointer ${
                                isSkipped
                                  ? 'bg-[#6B5F72] text-white'
                                  : 'bg-[#FAF7FB] border border-[#E5DAE9] text-[#5F5466] hover:bg-[#F2ECF5]'
                              }`}
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>{isSkipped ? 'Not taken' : 'Skip / Not taken'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}

          <p className="text-[11.5px] leading-[1.5] text-[#7D7184] px-1">
            Add only supplements or medicines prescribed by your doctor. No dosage advice is provided here.
          </p>
        </div>
      )}

      {/* ==================== MANAGE & SETUP MEDICINES (1x / 2x / 3x DAILY + ALARMS) ==================== */}
      {view === 'manage' && (
        <div className="space-y-4 animate-tab-enter">
          {!formOpen ? (
            <>
              <button
                type="button"
                onClick={() => openNewForm()}
                className={`w-full min-h-[46px] bg-[#6E4378] hover:bg-[#5A3563] text-white text-[14px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${btnRadius}`}
              >
                <Plus className="w-4 h-4" />
                <span>Add prescribed medicine or supplement</span>
              </button>

              {/* Quick add prescribed suggestions from Admin Config */}
              <div className="space-y-2">
                <p className="text-[12px] font-medium text-[#6B5F72] px-0.5">
                  Quick add (doctor-prescribed)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {config.supplementSuggestions[profile.stage].map((name) => {
                    const exists = trackerData.supplements.some(
                      (s) => s.name.toLowerCase() === name.toLowerCase()
                    );
                    return (
                      <button
                        key={name}
                        type="button"
                        disabled={exists}
                        onClick={() => openNewForm(name)}
                        className={`min-h-[36px] px-3 rounded-xl text-[12px] font-medium border cursor-pointer transition-colors ${
                          exists
                            ? 'bg-[#F1F6F3] border-[#446B5C]/30 text-[#446B5C] cursor-default'
                            : 'bg-white border-[#EAE1EE] text-[#4F4554] hover:bg-[#F3EDF5]'
                        }`}
                      >
                        {exists ? `✓ ${name}` : `+ ${name}`}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Saved medicines list */}
              {trackerData.supplements.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[12px] font-medium text-[#6B5F72] px-0.5">
                    Your scheduled list
                  </p>
                  <div className="space-y-2">
                    {trackerData.supplements.map((item) => {
                      const doses = getSupplementDoses(item);
                      const hasReminder = doses.some((d) => d.reminderEnabled);
                      const hasAlarm = doses.some((d) => d.alarmSoundEnabled);
                      return (
                        <div
                          key={item.id}
                          className="bg-white border border-[#EAE1EE] rounded-2xl p-3.5 flex items-start justify-between gap-2.5"
                        >
                          <div className="min-w-0 space-y-1">
                            <p className="text-[15px] font-medium text-[#2D2630] truncate">
                              {item.name}
                            </p>
                            {item.dosageNote && (
                              <p className="text-[12px] text-[#5F5466]">
                                {item.dosageNote}
                              </p>
                            )}
                            <p className="text-[12px] text-[#7D7184] tabular-nums">
                              {summarizeFrequency(doses)}
                            </p>
                            <div className="flex items-center gap-2.5 text-[11.5px] font-medium pt-0.5">
                              <span
                                className={`inline-flex items-center gap-1 ${
                                  hasReminder ? 'text-[#6E4378]' : 'text-[#9A8FA1]'
                                }`}
                              >
                                {hasReminder ? (
                                  <Bell className="w-3 h-3" />
                                ) : (
                                  <BellOff className="w-3 h-3" />
                                )}
                                {hasReminder ? 'Reminder on' : 'Reminder off'}
                              </span>
                              {hasAlarm && (
                                <span className="inline-flex items-center gap-1 text-[#446B5C]">
                                  <Volume2 className="w-3 h-3" />
                                  Chime on
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditForm(item)}
                              aria-label={`Edit ${item.name}`}
                              className="w-9 h-9 rounded-xl bg-[#FAF7FB] border border-[#EAE1EE] text-[#4F4554] hover:text-[#6E4378] flex items-center justify-center cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateTrackerData((prev) => ({
                                  ...prev,
                                  supplements: prev.supplements.filter((s) => s.id !== item.id),
                                }));
                                onFlash(`${item.name} removed`);
                              }}
                              aria-label={`Remove ${item.name}`}
                              className="w-9 h-9 rounded-xl bg-[#FAF7FB] border border-[#EAE1EE] text-[#8C8093] hover:text-[#8E2A3C] flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <p className="text-[11.5px] leading-[1.5] text-[#7D7184] px-1">
                Reminders chime softly while the app is open and show browser alerts when allowed. Keep your prescribed schedule handy for your doctor visits.
              </p>
            </>
          ) : (
            <form
              onSubmit={handleSaveForm}
              className="bg-white border border-[#E2D6E8] rounded-2xl p-4 space-y-4 animate-tab-enter"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-[19px] text-[#2D2630]">
                  {editingId ? 'Edit medicine' : 'Set up medicine'}
                </h3>
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  aria-label="Cancel"
                  className="w-9 h-9 rounded-full bg-[#FAF7FB] flex items-center justify-center text-[#5F5466] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <label className="block space-y-1">
                <span className="text-[12.5px] font-medium text-[#4F4554]">
                  Medicine or supplement name
                </span>
                <input
                  type="text"
                  required
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="e.g., Iron tablet, Folic acid"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF7FB] border border-[#E5DAE9] focus:border-[#6E4378] text-[14px] focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[12.5px] font-medium text-[#4F4554]">
                  Dosage / meal note (optional)
                </span>
                <input
                  type="text"
                  value={draftDosage}
                  onChange={(e) => setDraftDosage(e.target.value)}
                  placeholder="e.g., 1 tablet · after food"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF7FB] border border-[#E5DAE9] focus:border-[#6E4378] text-[13.5px] focus:outline-none"
                />
              </label>

              {/* Frequency: 1x, 2x, 3x daily */}
              <div className="space-y-1.5">
                <span className="text-[12.5px] font-medium text-[#4F4554]">
                  How many times a day?
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {([1, 2, 3] as const).map((freq) => {
                    const active = draftFreq === freq;
                    return (
                      <button
                        key={freq}
                        type="button"
                        onClick={() => handleFreqChange(freq)}
                        className={`min-h-[44px] rounded-xl border text-[13px] font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#6E4378] border-[#6E4378] text-white'
                            : 'bg-[#FAF7FB] border-[#E5DAE9] text-[#4F4554]'
                        }`}
                      >
                        {freq}× daily
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Per-dose time + notification + chime alarm */}
              <div className="space-y-2.5">
                <span className="text-[12.5px] font-medium text-[#4F4554]">
                  Dose times &amp; alarms
                </span>
                {draftDoses.slice(0, draftFreq).map((dose, idx) => {
                  const updateDose = (patch: Partial<SupplementDoseSlot>) => {
                    setDraftDoses((prev) =>
                      prev.map((d, i) => (i === idx ? { ...d, ...patch } : d))
                    );
                  };
                  return (
                    <div
                      key={dose.id}
                      className="rounded-xl bg-[#FAF7FB] border border-[#EAE1EE] p-3 space-y-2.5"
                    >
                      <div className="grid grid-cols-2 gap-2">
                        <div className="relative">
                          <select
                            value={
                              dose.label ||
                              DOSE_LABELS_BY_INDEX[idx] ||
                              'Morning'
                            }
                            onChange={(e) => {
                              const nextLabel = e.target.value;
                              const preset = DOSE_PERIOD_OPTIONS.find(
                                (opt) => opt.label === nextLabel
                              );
                              updateDose(
                                preset
                                  ? {
                                      label: preset.label,
                                      time24: preset.defaultTime,
                                    }
                                  : { label: nextLabel }
                              );
                            }}
                            aria-label={`Dose ${idx + 1} time of day`}
                            className="w-full min-h-[40px] pl-3 pr-8 rounded-lg bg-white border border-[#E5DAE9] text-[13px] font-medium text-[#2D2630] appearance-none cursor-pointer focus:outline-none focus:border-[#6E4378]"
                          >
                            {dose.label &&
                              !DOSE_PERIOD_OPTIONS.some(
                                (opt) => opt.label === dose.label
                              ) && (
                                <option value={dose.label}>{dose.label}</option>
                              )}
                            {DOSE_PERIOD_OPTIONS.map((opt) => (
                              <option key={opt.label} value={opt.label}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="w-4 h-4 text-[#7D7184] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                        </div>
                        <input
                          type="time"
                          value={dose.time24}
                          onChange={(e) => updateDose({ time24: e.target.value })}
                          aria-label={`Dose ${idx + 1} time`}
                          className="min-h-[40px] px-3 rounded-lg bg-white border border-[#E5DAE9] text-[13px] tabular-nums text-[#2D2630]"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateDose({ reminderEnabled: !dose.reminderEnabled })
                          }
                          aria-pressed={dose.reminderEnabled}
                          className={`min-h-[38px] px-2.5 rounded-lg border text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                            dose.reminderEnabled
                              ? 'bg-[#F3EDF5] border-[#6E4378]/50 text-[#4A2B52]'
                              : 'bg-white border-[#E5DAE9] text-[#7D7184]'
                          }`}
                        >
                          {dose.reminderEnabled ? (
                            <Bell className="w-3.5 h-3.5" />
                          ) : (
                            <BellOff className="w-3.5 h-3.5" />
                          )}
                          <span>{dose.reminderEnabled ? 'Alert on' : 'Alert off'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next = !dose.alarmSoundEnabled;
                            updateDose({ alarmSoundEnabled: next });
                            if (next) playGentleAlarmChime();
                          }}
                          aria-pressed={dose.alarmSoundEnabled}
                          className={`min-h-[38px] px-2.5 rounded-lg border text-[12px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                            dose.alarmSoundEnabled
                              ? 'bg-[#F1F6F3] border-[#446B5C]/45 text-[#2F5244]'
                              : 'bg-white border-[#E5DAE9] text-[#7D7184]'
                          }`}
                        >
                          {dose.alarmSoundEnabled ? (
                            <Volume2 className="w-3.5 h-3.5" />
                          ) : (
                            <VolumeX className="w-3.5 h-3.5" />
                          )}
                          <span>{dose.alarmSoundEnabled ? 'Chime on' : 'Silent'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className={`flex-1 min-h-[46px] bg-white border border-[#E5DAE9] text-[#4F4554] text-[13.5px] font-medium cursor-pointer ${btnRadius}`}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`flex-1 min-h-[46px] bg-[#6E4378] hover:bg-[#5A3563] text-white text-[14px] font-medium cursor-pointer ${btnRadius}`}
                >
                  {editingId ? 'Save changes' : 'Save schedule'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
