import type {
  DoseStatus,
  SupplementDoseSlot,
  SupplementItem,
} from '../types';

export function formatTime24To12(time24: string): string {
  const [rawH, rawM] = time24.split(':');
  const h = Number(rawH);
  const m = Number(rawM);
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function time24ToMinutes(time24: string): number {
  const [h, m] = time24.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return 8 * 60;
  return h * 60 + m;
}

export function getPeriodBucket(time24: string): 'Morning' | 'Afternoon' | 'Evening & Night' {
  const mins = time24ToMinutes(time24);
  if (mins < 12 * 60) return 'Morning';
  if (mins < 17 * 60) return 'Afternoon';
  return 'Evening & Night';
}

function legacyTimeHintToTime24(timeHint: string): string {
  const lower = timeHint.toLowerCase();
  if (lower.includes('lunch') || lower.includes('afternoon')) return '13:30';
  if (lower.includes('evening')) return '18:00';
  if (lower.includes('bed') || lower.includes('night')) return '21:00';
  return '08:00';
}

export function buildDefaultDoses(
  frequency: 1 | 2 | 3,
  baseReminder = true,
  baseAlarm = true,
  existing?: SupplementDoseSlot[]
): SupplementDoseSlot[] {
  const templates: Record<1 | 2 | 3, Array<{ label: string; time24: string }>> = {
    1: [{ label: 'Morning', time24: '08:00' }],
    2: [
      { label: 'Morning', time24: '08:00' },
      { label: 'Night', time24: '21:00' },
    ],
    3: [
      { label: 'Morning', time24: '08:00' },
      { label: 'Afternoon', time24: '14:00' },
      { label: 'Night', time24: '21:00' },
    ],
  };

  return templates[frequency].map((tpl, idx) => {
    const prev = existing?.[idx];
    return {
      id: prev?.id || `dose-${idx + 1}-${Date.now().toString(36).slice(-4)}`,
      label: prev?.label || tpl.label,
      time24: prev?.time24 || tpl.time24,
      reminderEnabled: prev?.reminderEnabled ?? baseReminder,
      alarmSoundEnabled: prev?.alarmSoundEnabled ?? baseAlarm,
    };
  });
}

export function getSupplementDoses(item: SupplementItem): SupplementDoseSlot[] {
  if (Array.isArray(item.doses) && item.doses.length > 0) {
    return item.doses;
  }
  return [
    {
      id: 'dose-legacy-1',
      label: item.timeHint || 'Morning',
      time24: legacyTimeHintToTime24(item.timeHint || 'Morning'),
      reminderEnabled: item.reminderEnabled ?? false,
      alarmSoundEnabled: false,
    },
  ];
}

export function getDoseStatusForDate(
  item: SupplementItem,
  dateKey: string,
  doseId: string
): DoseStatus | null {
  const explicit = item.doseLogs?.[dateKey]?.[doseId];
  if (explicit === 'taken' || explicit === 'skipped') return explicit;
  // Backwards compatibility for legacy single-dose takenDates
  const doses = getSupplementDoses(item);
  if (doses.length === 1 && doses[0].id === doseId && item.takenDates.includes(dateKey)) {
    return 'taken';
  }
  return null;
}

export function setDoseStatusOnItem(
  item: SupplementItem,
  dateKey: string,
  doseId: string,
  nextStatus: DoseStatus | null
): SupplementItem {
  const doses = getSupplementDoses(item);
  const nextDoseLogs = { ...(item.doseLogs || {}) };
  const dayMap = { ...(nextDoseLogs[dateKey] || {}) };

  if (nextStatus === null) {
    delete dayMap[doseId];
  } else {
    dayMap[doseId] = nextStatus;
  }
  nextDoseLogs[dateKey] = dayMap;

  // Keep legacy takenDates in sync: date counts when every dose for that day is taken
  const allTaken =
    doses.length > 0 && doses.every((d) => dayMap[d.id] === 'taken');
  const nextTakenDates = allTaken
    ? item.takenDates.includes(dateKey)
      ? item.takenDates
      : [...item.takenDates, dateKey]
    : item.takenDates.filter((d) => d !== dateKey);

  return {
    ...item,
    doses,
    frequencyPerDay: (doses.length <= 1 ? 1 : doses.length === 2 ? 2 : 3) as 1 | 2 | 3,
    doseLogs: nextDoseLogs,
    takenDates: nextTakenDates,
  };
}

export type DoseTimingState = 'taken' | 'skipped' | 'due' | 'missed' | 'upcoming';

export function getDoseTimingState(
  time24: string,
  dateKey: string,
  todayKey: string,
  status: DoseStatus | null,
  now: Date = new Date()
): DoseTimingState {
  if (status === 'taken') return 'taken';
  if (status === 'skipped') return 'skipped';
  if (dateKey < todayKey) return 'missed';
  if (dateKey > todayKey) return 'upcoming';

  const nowMins = now.getHours() * 60 + now.getMinutes();
  const doseMins = time24ToMinutes(time24);
  if (nowMins >= doseMins && nowMins <= doseMins + 45) return 'due';
  if (nowMins > doseMins + 45) return 'missed';
  return 'upcoming';
}

export interface DailyDoseEntry {
  supplement: SupplementItem;
  dose: SupplementDoseSlot;
  status: DoseStatus | null;
  timing: DoseTimingState;
}

export function getDailyDoseSummary(
  supplements: SupplementItem[],
  dateKey: string,
  todayKey: string = dateKey
) {
  const now = new Date();
  const entries: DailyDoseEntry[] = [];

  for (const supplement of supplements) {
    const doses = getSupplementDoses(supplement);
    for (const dose of doses) {
      const status = getDoseStatusForDate(supplement, dateKey, dose.id);
      const timing = getDoseTimingState(dose.time24, dateKey, todayKey, status, now);
      entries.push({ supplement, dose, status, timing });
    }
  }

  entries.sort((a, b) => time24ToMinutes(a.dose.time24) - time24ToMinutes(b.dose.time24));

  const totalDoses = entries.length;
  const takenDoses = entries.filter((e) => e.status === 'taken').length;
  const skippedDoses = entries.filter((e) => e.status === 'skipped').length;
  const pendingDoses = totalDoses - takenDoses - skippedDoses;
  const dueOrMissed = entries.filter(
    (e) => e.timing === 'due' || e.timing === 'missed'
  );
  const nextUpcoming =
    entries.find((e) => e.timing === 'due') ||
    entries.find((e) => e.timing === 'upcoming') ||
    null;

  return {
    entries,
    totalDoses,
    takenDoses,
    skippedDoses,
    pendingDoses,
    dueOrMissed,
    nextUpcoming,
    progressPct: totalDoses > 0 ? Math.round((takenDoses / totalDoses) * 100) : 0,
  };
}

/**
 * Plays a gentle, calm two-note bell chime using Web Audio (no external files).
 */
export function playGentleAlarmChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25]; // Calm C5 → E5 chime
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.22;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.11, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.72);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.78);
    });
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1200);
  } catch {
    // Ignore audio context restriction if user hasn't interacted yet
  }
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}
