import type {
  BagChecklistItem,
  LochiaEntry,
  Stage,
  TrackerData,
  VitalsEntry,
} from '../types';

export type TrackerId =
  // Core check-in rows (open existing LoggerModal)
  | 'mood'
  | 'hydration'
  | 'sleep'
  | 'movement'
  // Core new trackers
  | 'supplements'
  | 'appointments'
  // Stage check-in signals (open existing LoggerModal)
  | 'signals'
  // TTC
  | 'periods'
  | 'bbt'
  | 'opk'
  | 'pcod_cues'
  | 'intimacy'
  // Pregnant
  | 'weight'
  | 'vitals'
  | 'triggers'
  | 'pelvic_prenatal'
  | 'kick_counter'
  | 'hospital_bag'
  // Postpartum
  | 'feedings'
  | 'diapers'
  | 'baby_sleep'
  | 'lochia'
  | 'pelvic_postpartum'
  | 'wellbeing';

export interface TrackerDefinition {
  id: TrackerId;
  title: string;
  subtitle: string;
  section: 'core' | 'stage';
  stages: Stage[];
  minWeek?: number;
  optional?: boolean;
  sheetKind: 'logger_modal' | 'kick_counter' | 'tracker_sheet';
}

export const TRACKER_DEFINITIONS: TrackerDefinition[] = [
  // Core daily trackers (all stages)
  {
    id: 'mood',
    title: 'Mood & energy',
    subtitle: 'Emotions & private journal',
    section: 'core',
    stages: ['ttc', 'pregnant', 'postpartum'],
    sheetKind: 'logger_modal',
  },
  {
    id: 'hydration',
    title: 'Hydration',
    subtitle: 'Glasses of water & fluids',
    section: 'core',
    stages: ['ttc', 'pregnant', 'postpartum'],
    sheetKind: 'logger_modal',
  },
  {
    id: 'sleep',
    title: 'Rest & sleep',
    subtitle: 'Hours rested last night',
    section: 'core',
    stages: ['ttc', 'pregnant', 'postpartum'],
    sheetKind: 'logger_modal',
  },
  {
    id: 'movement',
    title: 'Gentle movement',
    subtitle: 'Walk, stretch, or rest day',
    section: 'core',
    stages: ['ttc', 'pregnant', 'postpartum'],
    sheetKind: 'logger_modal',
  },
  {
    id: 'supplements',
    title: 'Supplements & meds',
    subtitle: 'Reminders & taken check-ins',
    section: 'core',
    stages: ['ttc', 'pregnant', 'postpartum'],
    optional: true,
    sheetKind: 'tracker_sheet',
  },
  {
    id: 'appointments',
    title: 'Appointments & labs',
    subtitle: 'Clinic visits, scans & notes',
    section: 'core',
    stages: ['ttc', 'pregnant', 'postpartum'],
    optional: true,
    sheetKind: 'tracker_sheet',
  },

  // Trying to conceive (Fertility)
  {
    id: 'signals',
    title: 'Cycle phase & signals',
    subtitle: 'Phase cues & urgent signs',
    section: 'stage',
    stages: ['ttc'],
    sheetKind: 'logger_modal',
  },
  {
    id: 'periods',
    title: 'Period & cycle length',
    subtitle: 'Actual lengths, no 28-day guess',
    section: 'stage',
    stages: ['ttc'],
    sheetKind: 'tracker_sheet',
  },
  {
    id: 'bbt',
    title: 'Basal body temp (BBT)',
    subtitle: 'Morning reading & trend curve',
    section: 'stage',
    stages: ['ttc'],
    optional: true,
    sheetKind: 'tracker_sheet',
  },
  {
    id: 'opk',
    title: 'Mucus & ovulation strip',
    subtitle: 'Cervical cues & OPK result',
    section: 'stage',
    stages: ['ttc'],
    optional: true,
    sheetKind: 'tracker_sheet',
  },
  {
    id: 'pcod_cues',
    title: 'PCOD / PCOS cues',
    subtitle: 'Cravings, skin & energy dips',
    section: 'stage',
    stages: ['ttc'],
    optional: true,
    sheetKind: 'tracker_sheet',
  },
  {
    id: 'intimacy',
    title: 'Intimacy log',
    subtitle: 'Private, low-pressure checkmark',
    section: 'stage',
    stages: ['ttc'],
    optional: true,
    sheetKind: 'tracker_sheet',
  },

  // Pregnant (Prenatal)
  {
    id: 'signals',
    title: 'Body signals & red flags',
    subtitle: 'Comfort & doctor-reviewed checks',
    section: 'stage',
    stages: ['pregnant'],
    sheetKind: 'logger_modal',
  },
  {
    id: 'weight',
    title: 'Weight log',
    subtitle: 'Clinic-guided gentle trend',
    section: 'stage',
    stages: ['pregnant'],
    optional: true,
    sheetKind: 'tracker_sheet',
  },
  {
    id: 'vitals',
    title: 'BP & blood sugar',
    subtitle: 'Home or clinic readings',
    section: 'stage',
    stages: ['pregnant'],
    optional: true,
    sheetKind: 'tracker_sheet',
  },
  {
    id: 'triggers',
    title: 'Food & acidity triggers',
    subtitle: 'What eased vs triggered cues',
    section: 'stage',
    stages: ['pregnant'],
    optional: true,
    sheetKind: 'tracker_sheet',
  },
  {
    id: 'pelvic_prenatal',
    title: 'Pelvic floor & posture',
    subtitle: 'Gentle seated pause counter',
    section: 'stage',
    stages: ['pregnant'],
    optional: true,
    sheetKind: 'tracker_sheet',
  },
  {
    id: 'kick_counter',
    title: 'Movement session counter',
    subtitle: 'Log baby’s usual pattern (Wk 28+)',
    section: 'stage',
    stages: ['pregnant'],
    minWeek: 28,
    sheetKind: 'kick_counter',
  },
  {
    id: 'hospital_bag',
    title: 'Hospital bag checklist',
    subtitle: 'Mom, baby & visit records (Wk 28+)',
    section: 'stage',
    stages: ['pregnant'],
    minWeek: 28,
    optional: true,
    sheetKind: 'tracker_sheet',
  },

  // Postpartum (New mom)
  {
    id: 'signals',
    title: 'Recovery signals',
    subtitle: 'Daily comfort & urgent signs',
    section: 'stage',
    stages: ['postpartum'],
    sheetKind: 'logger_modal',
  },
  {
    id: 'feedings',
    title: 'Feeding log',
    subtitle: 'Breast, pumped & formula feeds',
    section: 'stage',
    stages: ['postpartum'],
    sheetKind: 'tracker_sheet',
  },
  {
    id: 'diapers',
    title: 'Diaper tally',
    subtitle: 'Quick wet & dirty counts',
    section: 'stage',
    stages: ['postpartum'],
    sheetKind: 'tracker_sheet',
  },
  {
    id: 'baby_sleep',
    title: 'Baby sleep & naps',
    subtitle: 'Duration & daily rest total',
    section: 'stage',
    stages: ['postpartum'],
    optional: true,
    sheetKind: 'tracker_sheet',
  },
  {
    id: 'lochia',
    title: 'Recovery & bleeding',
    subtitle: 'Flow, colour & comfort check',
    section: 'stage',
    stages: ['postpartum'],
    sheetKind: 'tracker_sheet',
  },
  {
    id: 'pelvic_postpartum',
    title: 'Pelvic floor reconnect',
    subtitle: 'Gentle breath & lift counter',
    section: 'stage',
    stages: ['postpartum'],
    optional: true,
    sheetKind: 'tracker_sheet',
  },
  {
    id: 'wellbeing',
    title: 'Emotional wellbeing',
    subtitle: 'Weekly gentle reflection',
    section: 'stage',
    stages: ['postpartum'],
    sheetKind: 'tracker_sheet',
  },
];

export const DEFAULT_HOSPITAL_BAG: BagChecklistItem[] = [
  { id: 'doc-file', label: 'Scan reports, lab file & doctor prescription', group: 'Documents', packed: false },
  { id: 'doc-id', label: 'ID proofs & insurance card / pre-auth copy', group: 'Documents', packed: false },
  { id: 'mom-gown', label: 'Comfortable front-open cotton nightwear', group: 'Mom', packed: false },
  { id: 'mom-pads', label: 'Postpartum maternity pads & lip balm', group: 'Mom', packed: false },
  { id: 'mom-charger', label: 'Long phone charger & refillable water bottle', group: 'Mom', packed: false },
  { id: 'baby-clothes', label: 'Soft cotton jablas, mittens & caps', group: 'Baby', packed: false },
  { id: 'baby-diapers', label: 'Newborn diapers, wipes & swaddle cloth', group: 'Baby', packed: false },
];

export const SUPPLEMENT_SUGGESTIONS: Record<Stage, string[]> = {
  ttc: ['Folic acid', 'Vitamin D', 'Inositol', 'Thyroid medicine', 'Iron'],
  pregnant: ['Prenatal / Folic acid', 'Iron', 'Calcium', 'Vitamin D', 'Thyroid medicine'],
  postpartum: ['Iron', 'Calcium', 'Vitamin D', 'Postnatal multivitamin', 'Thyroid medicine'],
};

export const PCOD_CUE_OPTIONS = [
  'Sugar / carb cravings',
  'Afternoon energy dip',
  'Acne flare-up',
  'Hair fall noticed',
  'Irregular spotting',
  'Feeling steady',
];

export const TRIGGER_SYMPTOM_OPTIONS = [
  'Acidity / heartburn',
  'Nausea',
  'Bloating / heaviness',
  'General comfort',
];

export function createDefaultTrackerData(): TrackerData {
  return {
    supplements: [],
    appointments: [],
    periods: [],
    bbtLogs: [],
    opkLogs: [],
    pcodCues: [],
    intimacyLogs: [],
    weights: [],
    vitals: [],
    triggers: [],
    pelvicPrenatal: [],
    hospitalBag: DEFAULT_HOSPITAL_BAG.map((i) => ({ ...i })),
    feedings: [],
    diapers: [],
    babySleeps: [],
    lochiaLogs: [],
    pelvicPostpartum: [],
    wellbeingLogs: [],
  };
}

export function normalizeTrackerData(raw?: Partial<TrackerData> | null): TrackerData {
  const base = createDefaultTrackerData();
  if (!raw) return base;
  return {
    supplements: Array.isArray(raw.supplements) ? raw.supplements : [],
    appointments: Array.isArray(raw.appointments) ? raw.appointments : [],
    periods: Array.isArray(raw.periods) ? raw.periods : [],
    bbtLogs: Array.isArray(raw.bbtLogs) ? raw.bbtLogs : [],
    opkLogs: Array.isArray(raw.opkLogs) ? raw.opkLogs : [],
    pcodCues: Array.isArray(raw.pcodCues) ? raw.pcodCues : [],
    intimacyLogs: Array.isArray(raw.intimacyLogs) ? raw.intimacyLogs : [],
    weights: Array.isArray(raw.weights) ? raw.weights : [],
    vitals: Array.isArray(raw.vitals) ? raw.vitals : [],
    triggers: Array.isArray(raw.triggers) ? raw.triggers : [],
    pelvicPrenatal: Array.isArray(raw.pelvicPrenatal) ? raw.pelvicPrenatal : [],
    hospitalBag:
      Array.isArray(raw.hospitalBag) && raw.hospitalBag.length > 0
        ? raw.hospitalBag
        : base.hospitalBag,
    feedings: Array.isArray(raw.feedings) ? raw.feedings : [],
    diapers: Array.isArray(raw.diapers) ? raw.diapers : [],
    babySleeps: Array.isArray(raw.babySleeps) ? raw.babySleeps : [],
    lochiaLogs: Array.isArray(raw.lochiaLogs) ? raw.lochiaLogs : [],
    pelvicPostpartum: Array.isArray(raw.pelvicPostpartum) ? raw.pelvicPostpartum : [],
    wellbeingLogs: Array.isArray(raw.wellbeingLogs) ? raw.wellbeingLogs : [],
  };
}

export function toLocalDateKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function computeCycleLengths(periods: { startDate: string }[]): number[] {
  if (periods.length < 2) return [];
  const sorted = [...periods].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const lengths: number[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const d1 = new Date(`${sorted[i - 1].startDate}T00:00:00`).getTime();
    const d2 = new Date(`${sorted[i].startDate}T00:00:00`).getTime();
    const days = Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
    if (days >= 14 && days <= 120) lengths.push(days);
  }
  return lengths;
}

export interface VitalsSafetyThresholds {
  bpEmergencySys: number;
  bpEmergencyDia: number;
  bpReviewSys: number;
  bpReviewDia: number;
  bpLowSys: number;
  bpLowDia: number;
  sugarLow: number;
  sugarFastingReview: number;
  sugarPostMealReview: number;
  sugarHighEmergency: number;
}

export const DEFAULT_VITALS_THRESHOLDS: VitalsSafetyThresholds = {
  bpEmergencySys: 160,
  bpEmergencyDia: 110,
  bpReviewSys: 140,
  bpReviewDia: 90,
  bpLowSys: 85,
  bpLowDia: 55,
  sugarLow: 70,
  sugarFastingReview: 95,
  sugarPostMealReview: 140,
  sugarHighEmergency: 200,
};

/**
 * Deterministic Layer-1 safety cue for BP / blood sugar readings (never diagnoses).
 */
export function evaluateVitalsSafetyCue(
  entry: Partial<VitalsEntry>,
  thresholds: VitalsSafetyThresholds = DEFAULT_VITALS_THRESHOLDS
): {
  level: 'emergency' | 'same_day';
  message: string;
} | null {
  if (entry.systolic && entry.diastolic) {
    if (
      entry.systolic >= thresholds.bpEmergencySys ||
      entry.diastolic >= thresholds.bpEmergencyDia
    ) {
      return {
        level: 'emergency',
        message:
          'This blood pressure reading is very high. Please re-check once after resting 5 minutes and contact your doctor or hospital emergency unit right away.',
      };
    }
    if (
      entry.systolic >= thresholds.bpReviewSys ||
      entry.diastolic >= thresholds.bpReviewDia
    ) {
      return {
        level: 'same_day',
        message:
          'This blood pressure reading is above typical clinic thresholds. Please share it with your doctor today—especially if you notice a headache, blurred vision, or swelling.',
      };
    }
    if (
      entry.systolic < thresholds.bpLowSys ||
      entry.diastolic < thresholds.bpLowDia
    ) {
      return {
        level: 'same_day',
        message:
          'This blood pressure reading looks quite low. Sit or lie comfortably and check with your doctor today, especially if you feel dizzy.',
      };
    }
  }
  if (entry.bloodSugar !== undefined && entry.bloodSugar > 0) {
    if (entry.bloodSugar < thresholds.sugarLow) {
      return {
        level: 'emergency',
        message: `A blood sugar reading under ${thresholds.sugarLow} mg/dL is low. Follow your doctor’s low-sugar plan promptly and contact your clinic if symptoms continue.`,
      };
    }
    if (
      (entry.sugarContext === 'fasting' &&
        entry.bloodSugar >= thresholds.sugarFastingReview) ||
      (entry.sugarContext === 'post_meal' &&
        entry.bloodSugar >= thresholds.sugarPostMealReview) ||
      entry.bloodSugar >= thresholds.sugarHighEmergency
    ) {
      return {
        level: 'same_day',
        message:
          'This sugar reading sits above common pregnancy review ranges. Share it with your doctor or dietitian rather than adjusting food or medicines alone.',
      };
    }
  }
  return null;
}

export function evaluateLochiaSafetyCue(entry: Pick<LochiaEntry, 'flow' | 'color'>): {
  level: 'emergency' | 'same_day';
  message: string;
} | null {
  if (entry.flow === 'heavy') {
    return {
      level: 'emergency',
      message:
        'Heavy postpartum bleeding (soaking a pad quickly or passing large clots) requires prompt hospital or OB-GYN evaluation.',
    };
  }
  return null;
}
