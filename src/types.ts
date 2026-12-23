export type Stage = 'ttc' | 'pregnant' | 'postpartum';

export type PlatformStyle = 'android' | 'ios';

export type AppPhase = 'intro' | 'login' | 'onboarding' | 'app';

export type MainTab = 'today' | 'trackers' | 'explore' | 'programs' | 'you';

export type ExploreFilter = 'all' | 'recipes' | 'articles' | 'videos';

export interface UserProfile {
  name: string;
  phone: string;
  stage: Stage;
  // TTC
  partnerName?: string;
  tryingDuration?: string;
  // Pregnant
  pregnancyWeek?: number;
  // Postpartum
  babyName?: string;
  babyAge?: string;
  // Shared
  focuses: string[];
  onboardingDoneAt: string;
}

export interface DailyCheckIn {
  dateKey: string; // YYYY-MM-DD
  stage: Stage;
  mood: 'calm' | 'hopeful' | 'tired' | 'tender' | 'unsteady';
  energy: 1 | 2 | 3 | 4 | 5;
  hydrationGlasses: number;
  sleepHours: number;
  signals: string[];
  cyclePhase?: string;
  movementDone: boolean;
  note: string;
  journalTags?: string[];
  completedItems?: Array<'mood' | 'hydration' | 'sleep' | 'signals' | 'movement'>;
  isSample?: boolean;
  savedAt: string;
}

export interface KickSession {
  id: string;
  startedAt: string;
  endedAt: string;
  count: number;
  durationSec: number;
}

export interface SupplementDoseSlot {
  id: string;
  label: string; // e.g. 'Morning', 'Afternoon', 'Night'
  time24: string; // HH:MM (24-hour)
  reminderEnabled: boolean;
  alarmSoundEnabled: boolean;
}

export type DoseStatus = 'taken' | 'skipped';

export interface SupplementItem {
  id: string;
  name: string;
  timeHint: string; // e.g. 'Morning', 'After lunch', 'Bedtime'
  dosageNote?: string; // e.g. '1 tablet · after food'
  frequencyPerDay?: 1 | 2 | 3;
  doses?: SupplementDoseSlot[];
  doseLogs?: Record<string, Record<string, DoseStatus>>; // YYYY-MM-DD -> doseId -> status
  reminderEnabled?: boolean;
  takenDates: string[]; // YYYY-MM-DD (kept in sync for backwards compatibility)
}

export interface AppointmentEntry {
  id: string;
  dateKey: string; // YYYY-MM-DD
  title: string;
  clinic: string;
  notes: string;
}

export interface PeriodEntry {
  id: string;
  startDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  flow: 'light' | 'medium' | 'heavy';
  notes?: string;
}

export interface BbtEntry {
  dateKey: string;
  temp: number;
  unit: 'C' | 'F';
  flagged?: boolean; // Poor sleep / fever / late wake
}

export interface OpkEntry {
  dateKey: string;
  mucus: 'dry' | 'sticky' | 'creamy' | 'egg_white';
  opk: 'none' | 'low' | 'high' | 'peak';
}

export interface PcodCueEntry {
  dateKey: string;
  cues: string[];
  energyDip: boolean;
  note?: string;
}

export interface IntimacyEntry {
  dateKey: string;
  logged: boolean;
}

export interface WeightEntry {
  dateKey: string;
  kg: number;
}

export interface VitalsEntry {
  id: string;
  dateKey: string;
  timeLabel: string;
  systolic?: number;
  diastolic?: number;
  bloodSugar?: number;
  sugarContext?: 'fasting' | 'post_meal';
}

export interface TriggerEntry {
  id: string;
  dateKey: string;
  kind: 'triggered' | 'eased';
  item: string;
  symptom: string;
}

export interface PelvicPauseEntry {
  dateKey: string;
  sessions: number;
}

export interface BagChecklistItem {
  id: string;
  label: string;
  group: 'Mom' | 'Baby' | 'Documents';
  packed: boolean;
}

export interface FeedingEntry {
  id: string;
  dateKey: string;
  timeIso: string;
  type: 'left' | 'right' | 'both' | 'pump' | 'formula';
  amountMl?: number;
  durationMin?: number;
}

export interface DiaperEntry {
  id: string;
  dateKey: string;
  timeIso: string;
  kind: 'wet' | 'dirty' | 'both';
}

export interface BabySleepEntry {
  id: string;
  dateKey: string;
  timeIso: string;
  durationMin: number;
}

export interface LochiaEntry {
  dateKey: string;
  flow: 'none' | 'light' | 'moderate' | 'heavy';
  color: 'bright_red' | 'pink_brown' | 'yellow_white' | 'none';
  comfortNote: string;
}

export interface WellbeingEntry {
  dateKey: string;
  feeling: 'steady' | 'mostly_okay' | 'tired_heavy' | 'struggling';
  supportNote: string;
}

export interface TrackerData {
  // Core (all stages)
  supplements: SupplementItem[];
  appointments: AppointmentEntry[];
  // TTC
  periods: PeriodEntry[];
  bbtLogs: BbtEntry[];
  opkLogs: OpkEntry[];
  pcodCues: PcodCueEntry[];
  intimacyLogs: IntimacyEntry[];
  // Pregnant
  weights: WeightEntry[];
  vitals: VitalsEntry[];
  triggers: TriggerEntry[];
  pelvicPrenatal: PelvicPauseEntry[];
  hospitalBag: BagChecklistItem[];
  // Postpartum
  feedings: FeedingEntry[];
  diapers: DiaperEntry[];
  babySleeps: BabySleepEntry[];
  lochiaLogs: LochiaEntry[];
  pelvicPostpartum: PelvicPauseEntry[];
  wellbeingLogs: WellbeingEntry[];
}

export interface RecipeItem {
  id: string;
  title: string;
  stages: Stage[];
  prepTime: string;
  serving: string;
  mealType: string;
  summary: string;
  whyItHelps: string;
  nutrition: string[];
  ingredients: string[];
  steps: string[];
  safetyNote: string;
  palette: 'plum' | 'sage' | 'rose' | 'ochre';
  artKind: 'ladoo' | 'khichdi' | 'roti' | 'broth' | 'panjiri' | 'coconut';
  tags: string[];
}

export interface ArticleItem {
  id: string;
  title: string;
  stages: Stage[];
  category: string;
  readTime: string;
  authorLabel: string;
  summary: string;
  takeaways: string[];
  paragraphs: string[];
  safetyNote: string;
  palette: 'plum' | 'sage' | 'rose' | 'ochre';
  artKind: 'scan' | 'plate' | 'breath' | 'tea' | 'couple' | 'moon';
  tags: string[];
}

export interface VideoReelItem {
  id: string;
  title: string;
  stages: Stage[];
  category: string;
  durationSec: number;
  guideName: string;
  guideRole: string;
  description: string;
  cueSteps: string[];
  relatedProgramId: string;
  palette: 'plum' | 'sage' | 'rose' | 'midnight';
  sceneKind: 'breath' | 'stretch' | 'kitchen' | 'pelvic' | 'garbh' | 'sleep';
  toneFreqHz: number;
  tags: string[];
}

export interface ProgramTimelineStep {
  id: string;
  dayLabel: string;
  phase?: string;
  title: string;
  description: string;
}

export interface ProgramItem {
  id: string;
  title: string;
  shortTitle: string;
  stages: Stage[];
  billingLabel: 'per month' | 'one-time';
  basePriceInr: number;
  durationText: string;
  audience: string;
  summary: string;
  includes: string[];
  weeklyRhythm: Array<{ day: string; focus: string }>;
  timeline?: ProgramTimelineStep[];
  safetyLine: string;
  palette: 'plum' | 'sage' | 'rose';
  tags: string[];
}

export type WellnessClassId =
  | 'rest_recovery'
  | 'digestive_ease'
  | 'calm_grounding'
  | 'hydration_nudge'
  | 'steady_rhythm';

export interface WellnessClassScore {
  id: WellnessClassId;
  label: string;
  probability: number; // 0..1 softmax probability
}

export interface OnDeviceRecommendation {
  primaryClass: WellnessClassId;
  primaryLabel: string;
  confidencePct: number;
  inferenceMs: number;
  classScores: WellnessClassScore[];
  signalDrivers: string[];
  headline: string;
  guidance: string;
  gentleAction: string;
  trendNote: string;
  matchedRecipeId: string;
  matchedArticleId: string;
  matchedReelId: string;
  matchedProgramId: string;
}

export interface RedFlagRule {
  id: string;
  label: string;
  severity: 'emergency' | 'same_day';
  guidance: string;
  hotline?: 'emergency' | 'mental_health' | 'doctor';
}

export interface DriftAlert {
  id: string;
  metric: 'hydration' | 'sleep' | 'energy' | 'mood';
  observation: string;
  expectation: string;
  nextStep: string;
  doctorQuestion: string;
  baselineText: string;
}

export interface ReminderBanditArm {
  slot: string; // '8:30 AM' | '12:30 PM' | '8:00 PM'
  completes: number;
  ignores: number;
}

export interface ReminderBanditState {
  arms: Record<string, ReminderBanditArm>;
  consecutiveIgnores: number;
  pausedByFatigue: boolean;
}

export type ReelFeedItemType = 'video' | 'recipe' | 'article';

export type UnifiedFeedItem =
  | {
      kind: 'video';
      id: string;
      similarityScore: number;
      data: VideoReelItem;
    }
  | {
      kind: 'recipe';
      id: string;
      similarityScore: number;
      data: RecipeItem;
    }
  | {
      kind: 'article';
      id: string;
      similarityScore: number;
      data: ArticleItem;
    };

export interface ProgramEnrollment {
  programId: string;
  slotLabel: string; // e.g. 'Evening · 5:30 PM'
  enrolledAt: string;
  completedStepIds?: string[];
}

export interface AppState {
  phase: AppPhase;
  platform: PlatformStyle;
  profile: UserProfile | null;
  checkIns: Record<string, DailyCheckIn>;
  savedIds: string[];
  likedReelIds: string[];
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
}
