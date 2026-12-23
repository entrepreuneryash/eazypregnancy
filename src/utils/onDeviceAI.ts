import {
  ARTICLES,
  PROGRAMS,
  RECIPES,
  VIDEO_REELS,
} from '../data/content';
import type {
  ArticleItem,
  DailyCheckIn,
  DriftAlert,
  OnDeviceRecommendation,
  ProgramItem,
  RecipeItem,
  RedFlagRule,
  ReminderBanditState,
  Stage,
  UnifiedFeedItem,
  UserProfile,
  VideoReelItem,
  WellnessClassId,
  WellnessClassScore,
} from '../types';

/**
 * Pure client-side On-Device ML Inference Engine (zero network calls).
 *
 * Architecture mirrors the companion Compose Multiplatform module
 * (`kmp/shared/commonMain/OnDeviceWellnessEngine.kt`) which runs identically
 * via TensorFlow Lite (Android) and Core ML (iOS):
 *
 *  1. Feature Extraction: Maps stage, onboarding focuses, mood, energy,
 *     hydration, sleep, cycle/week context, and active signals into a fixed
 *     12-dimensional normalized numeric vector `x`.
 *  2. Linear Head + Softmax Classifier: Computes `softmax(W · x + b)` across
 *     5 general-wellness support classes (never medical diagnoses!).
 *  3. Cosine Similarity Ranker: Computes dot-product similarity between the
 *     user context embedding and each Recipe, Article, Video Reel, and Program
 *     vector so both Daily Picks and the infinite mixed Reels feed personalise
 *     strictly on device.
 */

// 12-dim latent maternal wellness embedding space:
// [0: ttc, 1: pregnant, 2: postpartum, 3: nausea/acidity, 4: fatigue/lowSleep,
//  5: stress/unsteady, 6: hydrationNeed, 7: movement/pain, 8: nutritionFocus,
//  9: garbh/mindfulness, 10: recovery/feeding, 11: steadyBaseline]
type Vec12 = readonly [
  number, number, number, number,
  number, number, number, number,
  number, number, number, number
];

const FEATURE_LABELS: readonly string[] = [
  'TTC stage',
  'Prenatal stage',
  'Postpartum stage',
  'digestive comfort',
  'low rest / fatigue',
  'emotional calm',
  'hydration balance',
  'body ease / posture',
  'nutrition focus',
  'mindful pause',
  'recovery focus',
  'steady baseline',
];

const CLASS_META: Record<
  WellnessClassId,
  {
    label: string;
    weights: Vec12;
    bias: number;
    headline: string;
    guidance: string;
    action: string;
  }
> = {
  rest_recovery: {
    label: 'Rest & recovery',
    weights: [0.1, 0.2, 0.55, 0.1, 2.35, 0.45, 0.2, 0.65, 0.1, 0.2, 0.9, -0.4],
    bias: -0.2,
    headline: 'Treat today as a gentle recovery day.',
    guidance:
      'Lower rest or tiredness showed up strongly in your check-in. Energy dips are completely natural—favour warm home food and a short seated break over pushing harder.',
    action: 'Aim for an earlier dim-light wind-down tonight and pause non-urgent tasks.',
  },
  digestive_ease: {
    label: 'Digestive comfort',
    weights: [0.05, 0.35, 0.05, 2.85, 0.15, 0.1, 0.45, 0.05, 0.55, 0.0, 0.0, -0.35],
    bias: -0.35,
    headline: 'Small, warm, mildly spiced meals suit today.',
    guidance:
      'Digestive signals like acidity or nausea stood out. Gentle portions, softer tempering, and staying upright after dinner often feel noticeably kinder.',
    action: 'Keep room-temperature sips nearby and avoid heavy late-night meals.',
  },
  calm_grounding: {
    label: 'Calm & grounding',
    weights: [0.35, 0.15, 0.3, 0.0, 0.3, 2.6, 0.05, 0.1, 0.0, 0.9, 0.25, -0.3],
    bias: -0.25,
    headline: 'Shrink today’s list to just the calm essentials.',
    guidance:
      'Your mood and signals point toward a fuller mental load. Three minutes of long exhales away from advice feeds can quiet the pace of your day.',
    action: 'Open the calming exhale reel below whenever you have a chair to sit comfortably.',
  },
  hydration_nudge: {
    label: 'Hydration support',
    weights: [0.1, 0.25, 0.25, 0.3, 0.2, 0.0, 2.55, 0.25, 0.15, 0.0, 0.2, -0.35],
    bias: -0.3,
    headline: 'A small hydration nudge for the afternoon.',
    guidance:
      'Water intake sits below your typical comfortable pace today. Pairing one glass of plain or coconut water with every meal or snack makes catching up effortless.',
    action: 'Sip slowly before moving into your next hour.',
  },
  steady_rhythm: {
    label: 'Steady rhythm',
    weights: [0.25, 0.25, 0.2, -0.6, -0.7, -0.6, -0.5, 0.1, 0.55, 0.4, 0.2, 2.1],
    bias: 0.45,
    headline: 'Steady, gentle pacing suits today.',
    guidance:
      'Your check-in signals look balanced overall. Keep meals regular, stay comfortably hydrated, and protect one quiet break away from screens.',
    action: 'Enjoy one short movement or breathing reel to carry this rhythm into the evening.',
  },
};

export function isCheckInItemLogged(
  entry: DailyCheckIn | null | undefined,
  key: 'mood' | 'hydration' | 'sleep' | 'signals' | 'movement'
): boolean {
  if (!entry) return false;
  if (!entry.completedItems || entry.completedItems.length === 0) return true;
  return entry.completedItems.includes(key);
}

function encodeUserContext(
  profile: UserProfile | null,
  checkIn: DailyCheckIn | null
): Vec12 {
  const focuses = (profile?.focuses || []).map((f) => f.toLowerCase());
  const signalsLogged = isCheckInItemLogged(checkIn, 'signals');
  const moodLogged = isCheckInItemLogged(checkIn, 'mood');
  const sleepLogged = isCheckInItemLogged(checkIn, 'sleep');
  const waterLogged = isCheckInItemLogged(checkIn, 'hydration');

  const signals = [
    ...(signalsLogged ? checkIn?.signals || [] : []),
    ...(moodLogged ? checkIn?.journalTags || [] : []),
  ].map((s) => s.toLowerCase());

  const hasSignal = (terms: string[]) =>
    signals.some((s) => terms.some((t) => s.includes(t)));
  const hasFocus = (terms: string[]) =>
    focuses.some((f) => terms.some((t) => f.includes(t)));

  const ttc = profile?.stage === 'ttc' ? 1 : 0;
  const pregnant = profile?.stage === 'pregnant' ? 1 : 0;
  const postpartum = profile?.stage === 'postpartum' ? 1 : 0;

  const digestive = hasSignal([
    'nausea',
    'acidity',
    'bloating',
    'discomfort',
    'heaviness',
    'dinner',
  ])
    ? 1
    : 0;

  const lowSleepScore =
    sleepLogged && checkIn
      ? Math.max(0, Math.min(1, (7.0 - checkIn.sleepHours) / 3.0))
      : 0;
  const fatigue = Math.max(
    lowSleepScore,
    moodLogged && checkIn?.mood === 'tired' ? 0.9 : 0,
    hasSignal(['tired', 'fatigue', 'broken sleep', 'restless']) ? 0.85 : 0
  );

  const stress = Math.max(
    moodLogged && checkIn?.mood === 'unsteady' ? 0.95 : 0,
    moodLogged && checkIn?.mood === 'tender' ? 0.55 : 0,
    hasSignal(['anxious', 'overwhelmed', 'worry', 'scan', 'heaviness', 'waiting'])
      ? 0.9
      : 0,
    hasFocus(['calm', 'stress', 'emotional']) ? 0.35 : 0
  );

  const hydrationNeed =
    waterLogged && checkIn
      ? Math.max(0, Math.min(1, (7 - checkIn.hydrationGlasses) / 5))
      : 0.2;

  const movementPain = Math.max(
    hasSignal(['backache', 'soreness', 'cramp', 'swelling', 'posture']) ? 0.85 : 0,
    hasFocus(['yoga', 'core', 'recovery']) ? 0.55 : 0
  );

  const nutritionFocus = Math.max(
    hasFocus(['diet', 'nutrition', 'pcos', 'pcod']) ? 0.85 : 0,
    digestive * 0.4
  );

  const mindfulness = Math.max(
    hasFocus(['garbh', 'calm', 'stress']) ? 0.85 : 0,
    stress * 0.4
  );

  const recoveryFeeding = Math.max(
    postpartum * 0.7,
    hasFocus(['feeding', 'core', 'recovery']) ? 0.8 : 0,
    hasSignal(['feeding']) ? 0.8 : 0
  );

  const steadyBaseline = Math.max(
    0.15,
    1 - Math.min(1, (digestive + fatigue + stress + hydrationNeed) * 0.45)
  );

  return [
    ttc,
    pregnant,
    postpartum,
    digestive,
    fatigue,
    stress,
    hydrationNeed,
    movementPain,
    nutritionFocus,
    mindfulness,
    recoveryFeeding,
    steadyBaseline,
  ];
}

function encodeItemVector(stages: string[], tags: string[]): Vec12 {
  const lower = tags.map((t) => t.toLowerCase());
  const hit = (terms: string[]) =>
    lower.some((t) => terms.some((term) => t.includes(term))) ? 1 : 0;

  return [
    stages.includes('ttc') ? 1 : 0,
    stages.includes('pregnant') ? 1 : 0,
    stages.includes('postpartum') ? 1 : 0,
    hit(['nausea', 'acidity', 'bloating']),
    hit(['tired', 'fatigue', 'sleep', 'rest']),
    hit(['anxious', 'overwhelmed', 'calm', 'stress']),
    hit(['hydration', 'water', 'coconut']),
    hit(['yoga', 'backache', 'soreness', 'core', 'recovery']),
    hit(['diet', 'nutrition', 'pcos', 'pcod', 'cycle', 'fertility']),
    hit(['garbh', 'calm', 'mindful']),
    hit(['feeding', 'core', 'recovery', 'postpartum']),
    0.45,
  ];
}

function dot(a: Vec12, b: Vec12): number {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += a[i] * b[i];
  return sum;
}

function cosineSimilarity(a: Vec12, b: Vec12): number {
  let ab = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < 12; i++) {
    ab += a[i] * b[i];
    aa += a[i] * a[i];
    bb += b[i] * b[i];
  }
  const denom = Math.sqrt(aa) * Math.sqrt(bb);
  return denom === 0 ? 0 : ab / denom;
}

function softmax(logits: Array<{ id: WellnessClassId; val: number }>): WellnessClassScore[] {
  const maxLogit = Math.max(...logits.map((l) => l.val));
  const exps = logits.map((l) => ({
    id: l.id,
    exp: Math.exp(l.val - maxLogit),
  }));
  const sumExp = exps.reduce((s, e) => s + e.exp, 0) || 1;
  return exps
    .map((e) => ({
      id: e.id,
      label: CLASS_META[e.id].label,
      probability: e.exp / sumExp,
    }))
    .sort((a, b) => b.probability - a.probability);
}

export function rankRecipes(
  profile: UserProfile | null,
  checkIn: DailyCheckIn | null,
  sourceRecipes: RecipeItem[] = RECIPES
): RecipeItem[] {
  const u = encodeUserContext(profile, checkIn);
  return [...sourceRecipes].sort(
    (a, b) =>
      cosineSimilarity(u, encodeItemVector(b.stages, b.tags)) -
      cosineSimilarity(u, encodeItemVector(a.stages, a.tags))
  );
}

export function rankArticles(
  profile: UserProfile | null,
  checkIn: DailyCheckIn | null,
  sourceArticles: ArticleItem[] = ARTICLES
): ArticleItem[] {
  const u = encodeUserContext(profile, checkIn);
  return [...sourceArticles].sort(
    (a, b) =>
      cosineSimilarity(u, encodeItemVector(b.stages, b.tags)) -
      cosineSimilarity(u, encodeItemVector(a.stages, a.tags))
  );
}

export function rankReels(
  profile: UserProfile | null,
  checkIn: DailyCheckIn | null,
  sourceReels: VideoReelItem[] = VIDEO_REELS
): VideoReelItem[] {
  const u = encodeUserContext(profile, checkIn);
  return [...sourceReels].sort(
    (a, b) =>
      cosineSimilarity(u, encodeItemVector(b.stages, b.tags)) -
      cosineSimilarity(u, encodeItemVector(a.stages, a.tags))
  );
}

export function rankPrograms(
  profile: UserProfile | null,
  checkIn: DailyCheckIn | null,
  sourcePrograms: ProgramItem[] = PROGRAMS
): ProgramItem[] {
  const u = encodeUserContext(profile, checkIn);
  return [...sourcePrograms].sort(
    (a, b) =>
      cosineSimilarity(u, encodeItemVector(b.stages, b.tags)) -
      cosineSimilarity(u, encodeItemVector(a.stages, a.tags))
  );
}

export interface OnDeviceCatalog {
  recipes?: RecipeItem[];
  articles?: ArticleItem[];
  reels?: VideoReelItem[];
  programs?: ProgramItem[];
}

/**
 * Produces an interleaved, cosine-similarity-ranked unified feed combining
 * Video Reels, Indian Kitchen Recipes, and Editorial Articles for the
 * full-screen vertical Reels player.
 */
export function buildUnifiedReelsFeed(
  profile: UserProfile | null,
  checkIn: DailyCheckIn | null,
  catalog?: OnDeviceCatalog
): UnifiedFeedItem[] {
  const u = encodeUserContext(profile, checkIn);
  const videoPool = catalog?.reels ?? VIDEO_REELS;
  const recipePool = catalog?.recipes ?? RECIPES;
  const articlePool = catalog?.articles ?? ARTICLES;

  const videos: UnifiedFeedItem[] = videoPool.map((data): UnifiedFeedItem => ({
    kind: 'video',
    id: data.id,
    similarityScore: cosineSimilarity(u, encodeItemVector(data.stages, data.tags)),
    data,
  })).sort((a, b) => b.similarityScore - a.similarityScore);

  const recipes: UnifiedFeedItem[] = recipePool.map((data): UnifiedFeedItem => ({
    kind: 'recipe',
    id: data.id,
    similarityScore: cosineSimilarity(u, encodeItemVector(data.stages, data.tags)),
    data,
  })).sort((a, b) => b.similarityScore - a.similarityScore);

  const articles: UnifiedFeedItem[] = articlePool.map((data): UnifiedFeedItem => ({
    kind: 'article',
    id: data.id,
    similarityScore: cosineSimilarity(u, encodeItemVector(data.stages, data.tags)),
    data,
  })).sort((a, b) => b.similarityScore - a.similarityScore);

  // Interleave smoothly: Video -> Recipe -> Article -> Video -> ...
  const maxLen = Math.max(videos.length, recipes.length, articles.length);
  const mixed: UnifiedFeedItem[] = [];
  for (let i = 0; i < maxLen; i++) {
    if (videos[i]) mixed.push(videos[i]);
    if (recipes[i]) mixed.push(recipes[i]);
    if (articles[i]) mixed.push(articles[i]);
  }
  return mixed;
}

export function buildOnDeviceInsight(
  profile: UserProfile,
  todayCheckIn: DailyCheckIn | null,
  history: Record<string, DailyCheckIn>,
  catalog?: OnDeviceCatalog
): OnDeviceRecommendation {
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;

  const u = encodeUserContext(profile, todayCheckIn);
  const logits = (Object.keys(CLASS_META) as WellnessClassId[]).map((id) => ({
    id,
    val: dot(u, CLASS_META[id].weights) + CLASS_META[id].bias,
  }));
  const classScores = softmax(logits);
  const top = classScores[0];
  const topMeta = CLASS_META[top.id];

  // Extract top 3 human-readable signals contributing to the local inference
  const drivers = u
    .map((val, idx) => ({ label: FEATURE_LABELS[idx], weight: val * topMeta.weights[idx] }))
    .filter((d) => d.weight > 0.2)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 3)
    .map((d) => d.label);

  const recipes = rankRecipes(profile, todayCheckIn, catalog?.recipes);
  const articles = rankArticles(profile, todayCheckIn, catalog?.articles);
  const reels = rankReels(profile, todayCheckIn, catalog?.reels);
  const programs = rankPrograms(profile, todayCheckIn, catalog?.programs);

  const stageRecipe = recipes.find((r) => r.stages.includes(profile.stage)) || recipes[0];
  const stageArticle = articles.find((a) => a.stages.includes(profile.stage)) || articles[0];
  const stageReel = reels.find((v) => v.stages.includes(profile.stage)) || reels[0];
  const stageProgram = programs.find((p) => p.stages.includes(profile.stage)) || programs[0];

  const recentEntries = Object.values(history)
    .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
    .slice(0, 7);

  const recentWaterEntries = recentEntries.filter((e) =>
    isCheckInItemLogged(e, 'hydration')
  );
  const recentSleepEntries = recentEntries.filter((e) =>
    isCheckInItemLogged(e, 'sleep')
  );

  let trendNote =
    'Log a few daily check-ins to surface gentle weekly patterns right on your device.';
  if (recentWaterEntries.length >= 2 || recentSleepEntries.length >= 2) {
    const parts: string[] = [];
    if (recentWaterEntries.length >= 2) {
      const avgWater =
        recentWaterEntries.reduce((sum, e) => sum + e.hydrationGlasses, 0) /
        recentWaterEntries.length;
      parts.push(`${avgWater.toFixed(1)} glasses of water`);
    }
    if (recentSleepEntries.length >= 2) {
      const avgSleep =
        recentSleepEntries.reduce((sum, e) => sum + e.sleepHours, 0) /
        recentSleepEntries.length;
      parts.push(`${avgSleep.toFixed(1)} hours of rest`);
    }
    trendNote = `Across your recent logs, you averaged ${parts.join(' and ')}.`;
  }

  const inferenceMs = Math.max(
    0.1,
    Number(((typeof performance !== 'undefined' ? performance.now() : 0) - t0).toFixed(1))
  );

  if (!todayCheckIn) {
    return {
      primaryClass: top.id,
      primaryLabel: top.label,
      confidencePct: Math.round(top.probability * 100),
      inferenceMs,
      classScores,
      signalDrivers: drivers.length ? drivers : [FEATURE_LABELS[11]],
      headline: `Take one quiet minute for today’s ${
        profile.stage === 'ttc'
          ? 'cycle'
          : profile.stage === 'pregnant'
            ? 'daily'
            : 'recovery'
      } check-in.`,
      guidance:
        'A quick snapshot of energy, hydration, and signals lets our local model tailor your recipes, articles, and reels strictly on your device.',
      gentleAction: 'Start with a glass of warm water and notice how your shoulders feel.',
      trendNote,
      matchedRecipeId: stageRecipe.id,
      matchedArticleId: stageArticle.id,
      matchedReelId: stageReel.id,
      matchedProgramId: stageProgram.id,
    };
  }

  return {
    primaryClass: top.id,
    primaryLabel: top.label,
    confidencePct: Math.round(top.probability * 100),
    inferenceMs,
    classScores,
    signalDrivers: drivers.length ? drivers : [FEATURE_LABELS[11]],
    headline: topMeta.headline,
    guidance: topMeta.guidance,
    gentleAction: topMeta.action,
    trendNote,
    matchedRecipeId: stageRecipe.id,
    matchedArticleId: stageArticle.id,
    matchedReelId: stageReel.id,
    matchedProgramId: stageProgram.id,
  };
}

// ---------------------------------------------------------------------------
// 1. Private Free-Text Journal Tagger (runs locally, zero raw text uploaded)
// ---------------------------------------------------------------------------

const JOURNAL_TAG_LEXICON: Array<{ tag: string; phrases: string[] }> = [
  {
    tag: 'Post-dinner discomfort',
    phrases: ['acidity', 'acid', 'heartburn', 'bloat', 'gas', 'heavy dinner', 'heavy meal', 'heavy stomach', 'dinner', 'nausea', 'vomit'],
  },
  {
    tag: 'Scan worry',
    phrases: ['scan', 'ultrasound', 'report', 'test result', 'nervous about', 'doctor visit'],
  },
  {
    tag: 'Feeding fatigue',
    phrases: ['feed', 'feeding', 'latch', 'pump', 'milk', 'breast', 'night feed'],
  },
  {
    tag: 'Broken sleep',
    phrases: ['sleep', 'woke up', 'awake', 'insomnia', 'restless', '3 am', '4 am', 'exhausted', 'tired'],
  },
  {
    tag: 'Emotional heaviness',
    phrases: ['overwhelmed', 'crying', 'cry', 'lonely', 'anxious', 'anxiety', 'emotionally heavy', 'heart feels heavy', 'heaviness', 'sad', 'scared', 'worried'],
  },
  {
    tag: 'Body comfort / posture',
    phrases: ['back', 'neck', 'shoulder', 'cramp', 'leg', 'swelling', 'sore', 'ache', 'tight'],
  },
  {
    tag: 'Cycle hope & waiting',
    phrases: ['cycle', 'period', 'two week', 'ovulat', 'fertile', 'hopeful', 'waiting', 'result'],
  },
  {
    tag: 'Low hydration',
    phrases: ['thirst', 'dry', 'less water', 'dehydrat', 'forgot water'],
  },
  {
    tag: 'Restful rhythm',
    phrases: ['walk', 'calm', 'good sleep', 'refreshed', 'supported', 'happy', 'better', 'comforting'],
  },
];

export function tagJournalNoteLocal(rawNote: string): string[] {
  const text = rawNote.toLowerCase().trim();
  if (text.length < 3) return [];
  const scored: Array<{ tag: string; score: number }> = [];
  for (const entry of JOURNAL_TAG_LEXICON) {
    let score = 0;
    for (const p of entry.phrases) {
      if (text.includes(p)) score += p.includes(' ') ? 2 : 1;
    }
    if (score > 0) scored.push({ tag: entry.tag, score });
  }
  // Treat mild bare "headache" as a hydration cue only when no severe/vision phrasing is present
  if (
    text.includes('headache') &&
    !/severe headache|blurred vision|vision spot|flashing light/.test(text) &&
    !scored.some((s) => s.tag === 'Low hydration')
  ) {
    scored.push({ tag: 'Low hydration', score: 1 });
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((s) => s.tag);
}

// ---------------------------------------------------------------------------
// 2. Opt-in Local Phrase Escalation Gate (deterministic — NOT ML guessing)
// ---------------------------------------------------------------------------

const JOURNAL_ESCALATION_PATTERNS: Array<{
  patterns: string[];
  rule: RedFlagRule;
}> = [
  {
    patterns: ['harm myself', 'hurt myself', 'end my life', 'don’t want to be here', "dont want to be here", 'unsafe with myself'],
    rule: {
      id: 'note-mental-health',
      label: 'Emotional distress phrase noticed',
      severity: 'emergency',
      guidance: 'You deserve immediate, warm human support. Please reach out to someone close to you or call Tele-MANAS (14416) anytime.',
      hotline: 'mental_health',
    },
  },
  {
    patterns: ['heavy bleeding', 'bleeding', 'bright red blood', 'passing clots'],
    rule: {
      id: 'note-bleeding',
      label: 'Bleeding mentioned in note',
      severity: 'emergency',
      guidance: 'Bleeding should always be checked promptly by a doctor or hospital rather than tracked alone in an app.',
      hotline: 'emergency',
    },
  },
  {
    patterns: ['blurred vision', 'severe headache', 'vision spot', 'flashing light'],
    rule: {
      id: 'note-bp',
      label: 'Vision or severe headache cue',
      severity: 'emergency',
      guidance: 'Severe headaches or vision changes merit urgent blood-pressure review at your clinic or hospital.',
      hotline: 'emergency',
    },
  },
  {
    patterns: ['baby not moving', 'less movement', 'reduced movement', 'no kicks', 'stopped moving'],
    rule: {
      id: 'note-movement',
      label: 'Reduced movement mentioned',
      severity: 'emergency',
      guidance: 'If baby movement feels lower than usual later in pregnancy, call your maternity unit right away.',
      hotline: 'emergency',
    },
  },
  {
    patterns: ["can't keep water", 'cant keep water', 'keep fluids down', 'constant vomiting'],
    rule: {
      id: 'note-fluids',
      label: 'Fluid intake concern',
      severity: 'same_day',
      guidance: 'If you cannot keep water or fluids down, speak with your doctor today for safe support.',
      hotline: 'doctor',
    },
  },
  {
    patterns: ['chest pain', 'hard to breathe', 'short of breath', 'breathless'],
    rule: {
      id: 'note-chest',
      label: 'Breathing or chest pain cue',
      severity: 'emergency',
      guidance: 'Chest pain or breathlessness needs immediate in-person medical care.',
      hotline: 'emergency',
    },
  },
];

function hasUnnegatedPhrase(text: string, phrase: string): boolean {
  let idx = text.indexOf(phrase);
  while (idx !== -1) {
    const prefix = text.slice(Math.max(0, idx - 18), idx);
    const isNegated = /\b(no|not|without|never|stopped|no longer)\s+$/.test(prefix);
    if (!isNegated) return true;
    idx = text.indexOf(phrase, idx + phrase.length);
  }
  return false;
}

export function checkJournalEscalationLocal(
  rawNote: string,
  stage?: Stage
): RedFlagRule | null {
  const text = rawNote.toLowerCase().trim();
  if (text.length < 4) return null;

  for (const item of JOURNAL_ESCALATION_PATTERNS) {
    const matched = item.patterns.some((p) => {
      if (p === 'no kicks') return text.includes(p);
      return hasUnnegatedPhrase(text, p);
    });
    if (!matched) continue;

    // Avoid false emergency alerts for routine period bleeding in TTC unless heavy/soaking/clots
    if (
      stage === 'ttc' &&
      item.rule.id === 'note-bleeding' &&
      /\b(period|cycle|spotting)\b/.test(text) &&
      !/\b(heavy|soak|clot|severe)\b/.test(text)
    ) {
      continue;
    }

    return item.rule;
  }
  return null;
}

// ---------------------------------------------------------------------------
// 3. Personal Baseline Drift Detection (Layer 2 — Rolling 7–14 day window)
//    Strict 3-part phrasing: Observation -> Expectation -> Actionable next step
// ---------------------------------------------------------------------------

export function detectBaselineDrift(
  profile: UserProfile,
  history: Record<string, DailyCheckIn>
): DriftAlert[] {
  const sorted = Object.values(history).sort((a, b) =>
    b.dateKey.localeCompare(a.dateKey)
  );
  if (sorted.length < 3) return [];

  const window14 = sorted.slice(0, 14);
  const alerts: DriftAlert[] = [];

  const stageLabel =
    profile.stage === 'ttc'
      ? 'while trying to conceive'
      : profile.stage === 'pregnant'
        ? 'during pregnancy'
        : 'in the postpartum stage';

  // A. Rolling sleep drift against her own baseline (ONLY days where sleep was logged)
  const sleepEntries = window14.filter((e) => isCheckInItemLogged(e, 'sleep'));
  const recentSleep = sleepEntries.slice(0, 4);
  const baselineSleepPool = sleepEntries.slice(2, 14);
  if (recentSleep.length >= 3) {
    const recentAvgSleep =
      recentSleep.reduce((sum, e) => sum + e.sleepHours, 0) / recentSleep.length;
    const baselineSleep = baselineSleepPool.length
      ? baselineSleepPool.reduce((sum, e) => sum + e.sleepHours, 0) /
        baselineSleepPool.length
      : 7.2;
    const brokenNights = recentSleep.filter((e) => e.sleepHours < 6).length;

    if (
      brokenNights >= 2 ||
      (baselineSleepPool.length >= 2 && recentAvgSleep <= baselineSleep - 1.1)
    ) {
      alerts.push({
        id: 'drift-sleep',
        metric: 'sleep',
        observation:
          brokenNights >= 2
            ? `You logged under 6 hours of rest on ${brokenNights} of your last ${recentSleep.length} sleep logs (recent avg ${recentAvgSleep.toFixed(1)}h vs your ${baselineSleep.toFixed(1)}h baseline).`
            : `Your recent rest averaged ${recentAvgSleep.toFixed(1)} hrs, down from your own earlier baseline of ${baselineSleep.toFixed(1)} hrs.`,
        expectation: `Interrupted rest is common ${stageLabel}, though several nights in a row can quietly heighten fatigue and tension.`,
        nextStep: 'Add this sleep trend to your next doctor check-up list?',
        doctorQuestion: `My sleep dropped to around ${recentAvgSleep.toFixed(1)} hrs/night over my last ${recentSleep.length} logs—any gentle adjustments you suggest?`,
        baselineText: `${recentAvgSleep.toFixed(1)}h vs ${baselineSleep.toFixed(1)}h`,
      });
    }
  }

  // B. Rolling hydration drift against her own baseline (ONLY days where hydration was logged)
  const waterEntries = window14.filter((e) => isCheckInItemLogged(e, 'hydration'));
  const recentWater = waterEntries.slice(0, 4);
  const baselineWaterPool = waterEntries.slice(2, 14);
  if (recentWater.length >= 3) {
    const recentAvgWater =
      recentWater.reduce((sum, e) => sum + e.hydrationGlasses, 0) /
      recentWater.length;
    const baselineWater = baselineWaterPool.length
      ? baselineWaterPool.reduce((sum, e) => sum + e.hydrationGlasses, 0) /
        baselineWaterPool.length
      : 7.5;
    const lowWaterDays = recentWater.filter((e) => e.hydrationGlasses <= 5).length;

    if (
      lowWaterDays >= 2 ||
      (baselineWaterPool.length >= 2 && recentAvgWater <= baselineWater - 1.5)
    ) {
      alerts.push({
        id: 'drift-hydration',
        metric: 'hydration',
        observation: `Your hydration dipped to ${recentAvgWater.toFixed(1)} glasses/day across your last ${recentWater.length} logs (earlier baseline ${baselineWater.toFixed(1)}).`,
        expectation: `Busy days ${stageLabel} make it easy to slip behind on water, which can amplify sluggishness or acidity.`,
        nextStep: 'Keep a glass beside each meal or add this pattern to your visit summary?',
        doctorQuestion: `My water intake averaged ${recentAvgWater.toFixed(1)} glasses/day recently—what daily range fits me best?`,
        baselineText: `${recentAvgWater.toFixed(1)} vs ${baselineWater.toFixed(1)} glasses`,
      });
    }
  }

  // C. Emotional load / low mood persistence across last 5 mood-logged days
  const last5 = window14
    .filter((e) => isCheckInItemLogged(e, 'mood') || isCheckInItemLogged(e, 'signals'))
    .slice(0, 5);
  if (last5.length >= 3) {
    const heavyMoodDays = last5.filter(
      (e) =>
        (isCheckInItemLogged(e, 'mood') &&
          (e.mood === 'unsteady' || e.mood === 'tired')) ||
        (isCheckInItemLogged(e, 'signals') &&
          e.signals.some((s) => /overwhelmed|anxious/i.test(s)))
    ).length;

    if (heavyMoodDays >= 3) {
      alerts.push({
        id: 'drift-mood',
        metric: 'mood',
        observation: `You noted feeling tired, anxious, or unsteady on ${heavyMoodDays} of your last ${last5.length} check-ins.`,
        expectation: `Emotional ups and downs happen ${stageLabel}, though persistent heaviness deserves warm, real-world support.`,
        nextStep: 'Consider bringing this note to your clinician or a perinatal counsellor.',
        doctorQuestion: `I felt drained or unsteady on ${heavyMoodDays} of the last ${last5.length} days—who could I speak with for extra support?`,
        baselineText: `${heavyMoodDays}/${last5.length} days heavy`,
      });
    }
  }

  return alerts;
}

// ---------------------------------------------------------------------------
// 4. Smart, Low-Fatigue Timing Nudges (Explainable Contextual Bandit)
// ---------------------------------------------------------------------------

export const REMINDER_SLOTS = ['8:30 AM', '12:30 PM', '8:00 PM'] as const;

export function createInitialBanditState(): ReminderBanditState {
  return {
    arms: {
      '8:30 AM': { slot: '8:30 AM', completes: 1, ignores: 0 },
      '12:30 PM': { slot: '12:30 PM', completes: 0, ignores: 0 },
      '8:00 PM': { slot: '8:00 PM', completes: 1, ignores: 0 },
    },
    consecutiveIgnores: 0,
    pausedByFatigue: false,
  };
}

function mapHourToSlot(hour: number): string {
  if (hour < 11) return '8:30 AM';
  if (hour < 17) return '12:30 PM';
  return '8:00 PM';
}

export function recommendReminderSlot(
  bandit: ReminderBanditState,
  history: Record<string, DailyCheckIn>
): {
  recommendedSlot: string;
  reason: string;
  scores: Array<{ slot: string; ratePct: number; completes: number; ignores: number }>;
  pausedByFatigue: boolean;
} {
  // Combine explicit bandit feedback with actual check-in completion hours
  const counts: Record<string, { c: number; i: number }> = {};
  for (const s of REMINDER_SLOTS) {
    const arm = bandit.arms[s] || { completes: 0, ignores: 0 };
    counts[s] = { c: arm.completes, i: arm.ignores };
  }

  for (const entry of Object.values(history)) {
    if (entry.isSample) continue;
    const parsed = new Date(entry.savedAt);
    if (!Number.isNaN(parsed.getTime())) {
      const slot = mapHourToSlot(parsed.getHours());
      counts[slot].c += 1;
    }
  }

  // Smoothed Beta mean (alpha=1, beta=1) for explainable low-variance choice
  const scores = REMINDER_SLOTS.map((slot) => {
    const c = counts[slot].c;
    const i = counts[slot].i;
    const mean = (c + 1) / (c + i + 2);
    return {
      slot,
      ratePct: Math.round(mean * 100),
      completes: c,
      ignores: i,
    };
  }).sort((a, b) => b.ratePct - a.ratePct);

  const best = scores[0];
  const reason = bandit.pausedByFatigue
    ? 'Paused gently after 3 skipped nudges so you are never spammed. Tap below whenever you want reminders back.'
    : `Highest local completion score at ${best.slot} (${best.completes} completed vs ${best.ignores} skipped).`;

  return {
    recommendedSlot: best.slot,
    reason,
    scores,
    pausedByFatigue: bandit.pausedByFatigue,
  };
}
