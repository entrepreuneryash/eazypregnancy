import { PROGRAMS } from '../data/content';
import type { DailyCheckIn, ProgramEnrollment, ProgramItem, RedFlagRule, Stage } from '../types';

export interface UpcomingSession {
  programId: string;
  programTitle: string;
  shortTitle: string;
  sessionTitle: string;
  dayLabel: string; // 'Today' | 'Tomorrow' | 'Wed', etc.
  timeLabel: string; // '5:30 PM IST'
  durationLabel: string;
  guideRole: string;
  isToday: boolean;
  prepItems: string[];
}

export const BATCH_SLOTS = [
  { id: 'morning', label: 'Morning · 7:30 AM', hour24: 7, minute: 30, display: '7:30 AM' },
  { id: 'afternoon', label: 'Afternoon · 12:30 PM', hour24: 12, minute: 30, display: '12:30 PM' },
  { id: 'evening', label: 'Evening · 5:30 PM', hour24: 17, minute: 30, display: '5:30 PM' },
] as const;

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Strips spaces/dashes so tel: links always dial cleanly on mobile devices.
 */
export function sanitizeTelHref(phone: string): string {
  return phone.replace(/[^+\d]/g, '');
}

/**
 * True only for programs whose schedule uses recurring weekday sessions.
 */
export function isRecurringProgram(program: { weeklyRhythm: Array<{ day: string }> }): boolean {
  return program.weeklyRhythm.some((r) =>
    DAY_NAMES.some((d) => r.day.startsWith(d))
  );
}

export interface ScheduleBatchSlot {
  id: string;
  label: string;
  hour24: number;
  minute: number;
  display: string;
}

function parseSlotTime(
  slotLabel: string,
  slots: ReadonlyArray<ScheduleBatchSlot> = BATCH_SLOTS
): ScheduleBatchSlot {
  const exact = slots.find((s) => s.label === slotLabel);
  if (exact) return exact;
  // Handle renamed labels like "Evening · 6:15 PM"
  const match = slotLabel.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (match) {
    let hour = Number(match[1]);
    const minute = Number(match[2]);
    const meridiem = match[3].toUpperCase();
    if (meridiem === 'PM' && hour < 12) hour += 12;
    if (meridiem === 'AM' && hour === 12) hour = 0;
    return {
      id: 'custom',
      label: slotLabel,
      hour24: hour,
      minute,
      display: `${match[1]}:${match[2]} ${meridiem}`,
    };
  }
  return slots[2] || slots[0] || BATCH_SLOTS[2];
}

function getGuideRole(programId: string): string {
  switch (programId) {
    case 'prog-fertility':
      return 'Fertility Wellness Guide';
    case 'prog-prenatal':
      return 'Prenatal Care Team';
    case 'prog-postpartum':
      return 'Postnatal Coach';
    case 'prog-diet':
      return 'Indian Nutrition Guide';
    case 'prog-yoga':
      return 'Prenatal Yoga Guide';
    case 'prog-pcos':
      return 'Lifestyle Care Coach';
    case 'prog-garbh':
    default:
      return 'Mindfulness Guide';
  }
}

function getPrepItems(programId: string): string[] {
  if (programId === 'prog-yoga' || programId === 'prog-postpartum') {
    return [
      'Keep a mat or firm cushion nearby',
      'Have a glass of water within reach',
      'Wear comfortable, breathable clothing',
    ];
  }
  if (programId === 'prog-diet' || programId === 'prog-pcos') {
    return [
      'Keep notes on foods that felt heavy or comforting',
      'Have your usual meal timings handy',
      'Bring any doctor-advised dietary limits',
    ];
  }
  return [
    'Find a quiet chair or corner for 15–30 minutes',
    'Jot down 1–2 questions from your daily check-ins',
    'Keep a warm drink or water glass nearby',
  ];
}

/**
 * Computes the single earliest upcoming class or consultation across all
 * enrolled programs so Home can display it prominently.
 */
export function getNextScheduledSession(
  enrolledIds: string[],
  enrollments: Record<string, ProgramEnrollment>,
  currentStage?: Stage,
  sourcePrograms?: ReadonlyArray<ProgramItem & { guideRole?: string }>,
  sourceBatchSlots?: ReadonlyArray<ScheduleBatchSlot>
): UpcomingSession | null {
  if (enrolledIds.length === 0) return null;

  const programPool: ReadonlyArray<ProgramItem & { guideRole?: string }> =
    sourcePrograms ?? PROGRAMS;
  const slotPool = sourceBatchSlots ?? BATCH_SLOTS;

  const now = new Date();
  let best: { timestamp: number; session: UpcomingSession } | null = null;

  for (const id of enrolledIds) {
    const program = programPool.find((p) => p.id === id);
    if (!program) continue;
    if (currentStage && !program.stages.includes(currentStage)) continue;
    // Skip one-time milestone plans (e.g. Day 1 / Day 3 / Day 14) so Home never invents a daily live class
    if (!isRecurringProgram(program)) continue;

    const enrollment = enrollments[id];
    const slot = parseSlotTime(
      enrollment?.slotLabel || (slotPool[2] || slotPool[0] || BATCH_SLOTS[2]).label,
      slotPool
    );

    // Search the next 7 days starting today
    for (let offset = 0; offset <= 7; offset++) {
      const candidate = new Date(now);
      candidate.setDate(now.getDate() + offset);
      candidate.setHours(slot.hour24, slot.minute, 0, 0);

      if (candidate.getTime() <= now.getTime()) continue;

      const dayShort = DAY_NAMES[candidate.getDay()];
      const rhythmMatch =
        program.weeklyRhythm.find((r) => r.day.startsWith(dayShort)) ||
        program.weeklyRhythm[offset % program.weeklyRhythm.length];

      // Always prefer a real scheduled rhythm day; otherwise fallback on first future slot
      const isExactDay = program.weeklyRhythm.some((r) => r.day.startsWith(dayShort));
      if (!isExactDay && offset < 6 && program.weeklyRhythm.some((r) => DAY_NAMES.includes(r.day))) {
        continue;
      }

      const dayLabel =
        offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : dayShort;

      const session: UpcomingSession = {
        programId: program.id,
        programTitle: program.title,
        shortTitle: program.shortTitle,
        sessionTitle: rhythmMatch?.focus || 'Guided check-in & Q&A',
        dayLabel,
        timeLabel: `${slot.display} IST`,
        durationLabel: program.id === 'prog-diet' ? '25 min' : '40 min',
        guideRole: program.guideRole || getGuideRole(program.id),
        isToday: offset === 0,
        prepItems: getPrepItems(program.id),
      };

      if (!best || candidate.getTime() < best.timestamp) {
        best = { timestamp: candidate.getTime(), session };
      }
      break;
    }
  }

  return best?.session || null;
}

/**
 * Layer 1 — Deterministic, Doctor-Reviewed Red-Flag Rules (NEVER probabilistic ML).
 * Separated explicitly into immediate emergency vs. same-day clinician review.
 */
export const URGENT_RED_FLAGS: Record<Stage, RedFlagRule[]> = {
  ttc: [
    {
      id: 'ttc-bleeding',
      label: 'Heavy bleeding',
      severity: 'emergency',
      guidance: 'Soaking a pad per hour or passing large clots requires prompt emergency assessment.',
      hotline: 'emergency',
    },
    {
      id: 'ttc-pain',
      label: 'Severe pelvic / abdominal pain',
      severity: 'emergency',
      guidance: 'Sudden, sharp, or one-sided severe pain should be evaluated right away in person.',
      hotline: 'emergency',
    },
    {
      id: 'ttc-fever',
      label: 'High fever',
      severity: 'same_day',
      guidance: 'Contact your gynaecologist today for guidance, especially with pelvic pain or chills.',
      hotline: 'doctor',
    },
    {
      id: 'ttc-fluids',
      label: 'Unable to keep fluids down',
      severity: 'same_day',
      guidance: 'Persistent vomiting or inability to drink fluids merits same-day medical advice.',
      hotline: 'doctor',
    },
    {
      id: 'ttc-distress',
      label: 'Thoughts of self-harm',
      severity: 'emergency',
      guidance: 'You do not have to carry this alone. Please speak with a caring professional right now.',
      hotline: 'mental_health',
    },
  ],
  pregnant: [
    {
      id: 'preg-bleeding',
      label: 'Vaginal bleeding / spotting',
      severity: 'emergency',
      guidance: 'Any bright red bleeding or heavy spotting during pregnancy should be assessed promptly.',
      hotline: 'emergency',
    },
    {
      id: 'preg-headache',
      label: 'Severe headache or blurred vision',
      severity: 'emergency',
      guidance: 'A severe headache that does not settle, or vision changes, needs urgent blood-pressure review.',
      hotline: 'emergency',
    },
    {
      id: 'preg-swelling',
      label: 'Sudden face or hand swelling',
      severity: 'emergency',
      guidance: 'Rapid swelling in the face or hands warrants urgent same-day hospital/clinic checks.',
      hotline: 'emergency',
    },
    {
      id: 'preg-movement',
      label: 'Noticeably reduced baby movement',
      severity: 'emergency',
      guidance: 'Later in pregnancy, trust your instinct—do not wait overnight. Call your maternity unit now.',
      hotline: 'emergency',
    },
    {
      id: 'preg-chest',
      label: 'Severe abdominal or chest pain',
      severity: 'emergency',
      guidance: 'Persistent sharp belly pain, chest tightness, or breathlessness requires emergency review.',
      hotline: 'emergency',
    },
    {
      id: 'preg-fever',
      label: 'Fever or chills',
      severity: 'same_day',
      guidance: 'Call your doctor the same day so they can guide safe care for you.',
      hotline: 'doctor',
    },
    {
      id: 'preg-fluids',
      label: 'Unable to keep fluids down',
      severity: 'same_day',
      guidance: 'Contact your clinic today if nausea/vomiting prevents holding down water for several hours.',
      hotline: 'doctor',
    },
    {
      id: 'preg-distress',
      label: 'Thoughts of self-harm',
      severity: 'emergency',
      guidance: 'You deserve warm, immediate support. Please reach out to someone trusted or a helpline now.',
      hotline: 'mental_health',
    },
  ],
  postpartum: [
    {
      id: 'pp-bleeding',
      label: 'Heavy bleeding',
      severity: 'emergency',
      guidance: 'Heavy bleeding that soaks through a pad quickly or large clots needs immediate care.',
      hotline: 'emergency',
    },
    {
      id: 'pp-chest',
      label: 'Chest pain or breathlessness',
      severity: 'emergency',
      guidance: 'Please seek emergency medical evaluation immediately—do not wait for an app update.',
      hotline: 'emergency',
    },
    {
      id: 'pp-headache',
      label: 'Severe headache or blurred vision',
      severity: 'emergency',
      guidance: 'High blood pressure can occur after delivery too. Call your hospital or clinic right away.',
      hotline: 'emergency',
    },
    {
      id: 'pp-fever',
      label: 'High fever or chills',
      severity: 'same_day',
      guidance: 'Reach out to your doctor today to check recovery, incision healing, or breast comfort.',
      hotline: 'doctor',
    },
    {
      id: 'pp-fluids',
      label: 'Unable to keep fluids down',
      severity: 'same_day',
      guidance: 'Persistent nausea or inability to drink fluids merits same-day clinician review.',
      hotline: 'doctor',
    },
    {
      id: 'pp-distress',
      label: 'Thoughts of self-harm / feeling unsafe',
      severity: 'emergency',
      guidance: 'Postpartum distress is real and treatable. Please speak with a loved one or helpline right now.',
      hotline: 'mental_health',
    },
  ],
};

/**
 * Generates an optional 6-day sample check-in log when explicitly requested by
 * the user so they can preview baseline drift detection, journal tags, charts,
 * and the 14-day Doctor Visit Summary.
 */
export function buildSampleWeekHistory(stage: Stage): Record<string, DailyCheckIn> {
  const out: Record<string, DailyCheckIn> = {};
  const today = new Date();
  const moods: Array<DailyCheckIn['mood']> = [
    'calm',
    'hopeful',
    'tired',
    'tender',
    'tired',
    'unsteady',
  ];
  const energies: Array<DailyCheckIn['energy']> = [4, 4, 2, 3, 2, 2];
  const water = [8, 8, 6, 5, 5, 4];
  const sleep = [7.5, 7.5, 5.5, 5.5, 5, 4.5];
  const sampleSignalsByStage: Record<Stage, string[][]> = {
    ttc: [
      ['Rested'],
      ['Calm & steady'],
      ['Bloating'],
      ['Mild cramps'],
      ['Bloating'],
      ['Anxious'],
    ],
    pregnant: [
      ['Calm & well'],
      ['Acidity'],
      ['Fatigue', 'Nausea'],
      ['Backache', 'Acidity'],
      ['Fatigue'],
      ['Acidity', 'Fatigue'],
    ],
    postpartum: [
      ['Supported'],
      ['Tired'],
      ['Tired', 'Soreness'],
      ['Feeding going well'],
      ['Tired'],
      ['Overwhelmed', 'Tired'],
    ],
  };
  const sampleNotesByStage: Record<Stage, string[]> = {
    ttc: [
      'Morning walk felt refreshing.',
      'Good sleep and calm evening.',
      'Mild bloating after late dinner.',
      'Thinking a lot about the next cycle.',
      'Drank less water during busy afternoon.',
      'Feeling anxious waiting for results.',
    ],
    pregnant: [
      'Slept well after warm haldi milk.',
      'Slight acidity after dinner.',
      'Woke up tired around 3 AM.',
      'Lower back tight after sitting at desk.',
      'Nervous about upcoming scan next week.',
      'Post-dinner heaviness and restless sleep.',
    ],
    postpartum: [
      'Sister helped during the afternoon nap.',
      'Night feeds left me sleepy.',
      'Feeding fatigue during late evening.',
      'Warm khichdi felt comforting.',
      'Broken sleep again, barely four hours.',
      'Feeling overwhelmed and tired today.',
    ],
  };
  const sampleTagsByStage: Record<Stage, string[][]> = {
    ttc: [
      ['Restful rhythm'],
      ['Restful rhythm'],
      ['Post-dinner discomfort'],
      ['Cycle hope & waiting'],
      ['Low hydration'],
      ['Cycle hope & waiting', 'Mental load / worry'],
    ],
    pregnant: [
      ['Restful rhythm'],
      ['Post-dinner discomfort'],
      ['Broken sleep'],
      ['Body comfort / posture'],
      ['Scan worry'],
      ['Post-dinner discomfort', 'Broken sleep'],
    ],
    postpartum: [
      ['Restful rhythm'],
      ['Broken sleep'],
      ['Feeding fatigue'],
      ['Warm nourishment'],
      ['Broken sleep'],
      ['Emotional heaviness', 'Broken sleep'],
    ],
  };
  const movements = [true, true, false, true, false, false];
  const hours = [8, 9, 20, 8, 20, 9];

  // Fill the previous 6 days so today stays ready to test logging!
  for (let offset = 6; offset >= 1; offset--) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    d.setHours(hours[6 - offset], 25, 0, 0);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    const idx = 6 - offset;
    out[key] = {
      dateKey: key,
      stage,
      mood: moods[idx],
      energy: energies[idx],
      hydrationGlasses: water[idx],
      sleepHours: sleep[idx],
      signals: sampleSignalsByStage[stage][idx],
      cyclePhase: stage === 'ttc' ? (idx < 3 ? 'Follicular' : 'Fertile window') : undefined,
      movementDone: movements[idx],
      note: sampleNotesByStage[stage][idx],
      journalTags: sampleTagsByStage[stage][idx],
      completedItems: ['mood', 'hydration', 'sleep', 'signals', 'movement'],
      isSample: true,
      savedAt: d.toISOString(),
    };
  }
  return out;
}
