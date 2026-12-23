import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ARTICLES,
  GST_RATE,
  PROGRAMS,
  RECIPES,
  STAGE_META,
  VIDEO_REELS,
  WEEK_MILESTONES,
} from './content';
import {
  DEFAULT_HOSPITAL_BAG,
  PCOD_CUE_OPTIONS,
  SUPPLEMENT_SUGGESTIONS,
  TRACKER_DEFINITIONS,
  TRIGGER_SYMPTOM_OPTIONS,
  type TrackerDefinition,
  type TrackerId,
} from './trackers';
import { BATCH_SLOTS, URGENT_RED_FLAGS } from '../utils/schedule';
import type {
  ArticleItem,
  BagChecklistItem,
  ProgramItem,
  RecipeItem,
  RedFlagRule,
  Stage,
  VideoReelItem,
} from '../types';

export type ContentStatus = 'published' | 'draft';

export interface AdminProgramItem extends ProgramItem {
  status: 'active' | 'paused';
  guideRole: string;
}

export interface AdminRecipeItem extends RecipeItem {
  status: ContentStatus;
  reviewedAt?: string;
}

export interface AdminArticleItem extends ArticleItem {
  status: ContentStatus;
  reviewedAt?: string;
}

export interface AdminReelItem extends VideoReelItem {
  status: ContentStatus;
  reviewedAt?: string;
}

export interface AdminTrackerConfig extends TrackerDefinition {
  enabled: boolean;
}

export interface AdminBatchSlot {
  id: string;
  label: string;
  hour24: number;
  minute: number;
  display: string;
}

export interface AdminStageMeta {
  label: string;
  shortLabel: string;
  description: string;
  accentHex: string;
  tintHex: string;
  focusOptions: string[];
  signals: string[];
  movementLabel: string;
}

export interface AdminWeekMilestone {
  min: number;
  max: number;
  fruit: string;
  trimester: string;
  note: string;
}

export interface VitalsThresholds {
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

export interface SupportInfo {
  email: string;
  responseWindow: string;
  location: string;
  emergencyNumber: string;
  mentalHealthNumber: string;
  disclaimerText: string;
}

export interface AdminChangeLogEntry {
  id: string;
  timestamp: string;
  section: string;
  summary: string;
}

export interface AdminConfig {
  schemaVersion: number;
  updatedAt: string;
  gstRate: number;
  batchSlots: AdminBatchSlot[];
  programs: AdminProgramItem[];
  recipes: AdminRecipeItem[];
  articles: AdminArticleItem[];
  reels: AdminReelItem[];
  trackers: AdminTrackerConfig[];
  hospitalBagDefaults: BagChecklistItem[];
  supplementSuggestions: Record<Stage, string[]>;
  pcodCueOptions: string[];
  triggerSymptomOptions: string[];
  stageMeta: Record<Stage, AdminStageMeta>;
  weekMilestones: AdminWeekMilestone[];
  redFlags: Record<Stage, RedFlagRule[]>;
  vitalsThresholds: VitalsThresholds;
  supportInfo: SupportInfo;
  changeLog: AdminChangeLogEntry[];
}

export const ADMIN_CONFIG_STORAGE_KEY = 'eazypregnancy_admin_config_v1';

const DEFAULT_GUIDE_ROLES: Record<string, string> = {
  'prog-fertility': 'Fertility Wellness Guide',
  'prog-prenatal': 'Prenatal Care Team',
  'prog-postpartum': 'Postnatal Coach',
  'prog-diet': 'Indian Nutrition Guide',
  'prog-yoga': 'Prenatal Yoga Guide',
  'prog-pcos': 'Lifestyle Care Coach',
  'prog-garbh': 'Mindfulness Guide',
};

export function createDefaultAdminConfig(): AdminConfig {
  return {
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
    gstRate: GST_RATE,
    batchSlots: BATCH_SLOTS.map((s) => ({ ...s })),
    programs: PROGRAMS.map((p) => ({
      ...p,
      includes: [...p.includes],
      weeklyRhythm: p.weeklyRhythm.map((w) => ({ ...w })),
      timeline: (p.timeline || []).map((t) => ({ ...t })),
      stages: [...p.stages],
      tags: [...p.tags],
      status: 'active',
      guideRole: DEFAULT_GUIDE_ROLES[p.id] || 'Wellness Guide',
    })),
    recipes: RECIPES.map((r) => ({
      ...r,
      stages: [...r.stages],
      nutrition: [...r.nutrition],
      ingredients: [...r.ingredients],
      steps: [...r.steps],
      tags: [...r.tags],
      status: 'published',
    })),
    articles: ARTICLES.map((a) => ({
      ...a,
      stages: [...a.stages],
      takeaways: [...a.takeaways],
      paragraphs: [...a.paragraphs],
      tags: [...a.tags],
      status: 'published',
    })),
    reels: VIDEO_REELS.map((v) => ({
      ...v,
      stages: [...v.stages],
      cueSteps: [...v.cueSteps],
      tags: [...v.tags],
      status: 'published',
    })),
    trackers: TRACKER_DEFINITIONS.map((t) => ({
      ...t,
      stages: [...t.stages],
      enabled: true,
    })),
    hospitalBagDefaults: DEFAULT_HOSPITAL_BAG.map((i) => ({ ...i })),
    supplementSuggestions: {
      ttc: [...SUPPLEMENT_SUGGESTIONS.ttc],
      pregnant: [...SUPPLEMENT_SUGGESTIONS.pregnant],
      postpartum: [...SUPPLEMENT_SUGGESTIONS.postpartum],
    },
    pcodCueOptions: [...PCOD_CUE_OPTIONS],
    triggerSymptomOptions: [...TRIGGER_SYMPTOM_OPTIONS],
    stageMeta: {
      ttc: {
        ...STAGE_META.ttc,
        focusOptions: [...STAGE_META.ttc.focusOptions],
        signals: [...STAGE_META.ttc.signals],
      },
      pregnant: {
        ...STAGE_META.pregnant,
        focusOptions: [...STAGE_META.pregnant.focusOptions],
        signals: [...STAGE_META.pregnant.signals],
      },
      postpartum: {
        ...STAGE_META.postpartum,
        focusOptions: [...STAGE_META.postpartum.focusOptions],
        signals: [...STAGE_META.postpartum.signals],
      },
    },
    weekMilestones: WEEK_MILESTONES.map((w) => ({ ...w })),
    redFlags: {
      ttc: URGENT_RED_FLAGS.ttc.map((r) => ({ ...r })),
      pregnant: URGENT_RED_FLAGS.pregnant.map((r) => ({ ...r })),
      postpartum: URGENT_RED_FLAGS.postpartum.map((r) => ({ ...r })),
    },
    vitalsThresholds: {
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
    },
    supportInfo: {
      email: 'contact@eazypregnancy.com',
      responseWindow: 'Within 24 hours (Mon–Sat)',
      location: 'Vatika Business Park, Gurugram, Haryana, India',
      emergencyNumber: '108',
      mentalHealthNumber: '14416',
      disclaimerText:
        'eazyPregnancy supports daily wellness habits, journaling, and reading alongside your qualified OB-GYN or paediatrician. It does not diagnose medical conditions, guarantee outcomes, or replace emergency hospital care.',
    },
    changeLog: [],
  };
}

export function normalizeAdminConfig(raw: Partial<AdminConfig> | null | undefined): AdminConfig {
  const base = createDefaultAdminConfig();
  if (!raw || typeof raw !== 'object') return base;
  return {
    schemaVersion: typeof raw.schemaVersion === 'number' ? raw.schemaVersion : base.schemaVersion,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : base.updatedAt,
    gstRate:
      typeof raw.gstRate === 'number' && raw.gstRate >= 0 && raw.gstRate <= 0.5
        ? raw.gstRate
        : base.gstRate,
    batchSlots:
      Array.isArray(raw.batchSlots) && raw.batchSlots.length > 0
        ? raw.batchSlots
        : base.batchSlots,
    programs:
      Array.isArray(raw.programs) && raw.programs.length > 0
        ? raw.programs.map((p) => {
            if (Array.isArray(p.timeline)) return p;
            const fallback = base.programs.find((bp) => bp.id === p.id);
            return {
              ...p,
              timeline: fallback?.timeline
                ? fallback.timeline.map((t) => ({ ...t }))
                : [],
            };
          })
        : base.programs,
    recipes: Array.isArray(raw.recipes) ? raw.recipes : base.recipes,
    articles: Array.isArray(raw.articles) ? raw.articles : base.articles,
    reels: Array.isArray(raw.reels) ? raw.reels : base.reels,
    trackers: Array.isArray(raw.trackers) && raw.trackers.length > 0 ? raw.trackers : base.trackers,
    hospitalBagDefaults:
      Array.isArray(raw.hospitalBagDefaults) && raw.hospitalBagDefaults.length > 0
        ? raw.hospitalBagDefaults
        : base.hospitalBagDefaults,
    supplementSuggestions: raw.supplementSuggestions
      ? {
          ttc: Array.isArray(raw.supplementSuggestions.ttc)
            ? raw.supplementSuggestions.ttc
            : base.supplementSuggestions.ttc,
          pregnant: Array.isArray(raw.supplementSuggestions.pregnant)
            ? raw.supplementSuggestions.pregnant
            : base.supplementSuggestions.pregnant,
          postpartum: Array.isArray(raw.supplementSuggestions.postpartum)
            ? raw.supplementSuggestions.postpartum
            : base.supplementSuggestions.postpartum,
        }
      : base.supplementSuggestions,
    pcodCueOptions:
      Array.isArray(raw.pcodCueOptions) && raw.pcodCueOptions.length > 0
        ? raw.pcodCueOptions
        : base.pcodCueOptions,
    triggerSymptomOptions:
      Array.isArray(raw.triggerSymptomOptions) && raw.triggerSymptomOptions.length > 0
        ? raw.triggerSymptomOptions
        : base.triggerSymptomOptions,
    stageMeta: raw.stageMeta
      ? {
          ttc: { ...base.stageMeta.ttc, ...raw.stageMeta.ttc },
          pregnant: { ...base.stageMeta.pregnant, ...raw.stageMeta.pregnant },
          postpartum: { ...base.stageMeta.postpartum, ...raw.stageMeta.postpartum },
        }
      : base.stageMeta,
    weekMilestones:
      Array.isArray(raw.weekMilestones) && raw.weekMilestones.length > 0
        ? raw.weekMilestones
        : base.weekMilestones,
    redFlags: raw.redFlags
      ? {
          ttc: Array.isArray(raw.redFlags.ttc) ? raw.redFlags.ttc : base.redFlags.ttc,
          pregnant: Array.isArray(raw.redFlags.pregnant)
            ? raw.redFlags.pregnant
            : base.redFlags.pregnant,
          postpartum: Array.isArray(raw.redFlags.postpartum)
            ? raw.redFlags.postpartum
            : base.redFlags.postpartum,
        }
      : base.redFlags,
    vitalsThresholds: raw.vitalsThresholds
      ? { ...base.vitalsThresholds, ...raw.vitalsThresholds }
      : base.vitalsThresholds,
    supportInfo: raw.supportInfo ? { ...base.supportInfo, ...raw.supportInfo } : base.supportInfo,
    changeLog: Array.isArray(raw.changeLog) ? raw.changeLog.slice(0, 50) : [],
  };
}

export function loadAdminConfigFromStorage(): AdminConfig {
  try {
    const raw = window.localStorage.getItem(ADMIN_CONFIG_STORAGE_KEY);
    if (!raw) return createDefaultAdminConfig();
    return normalizeAdminConfig(JSON.parse(raw) as Partial<AdminConfig>);
  } catch {
    return createDefaultAdminConfig();
  }
}

export function saveAdminConfigToStorage(config: AdminConfig) {
  try {
    window.localStorage.setItem(ADMIN_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota issues
  }
}

export function getGstQuoteWithRate(basePrice: number, rate: number) {
  const gst = Math.round(basePrice * rate);
  return { base: basePrice, gst, total: basePrice + gst };
}

export function getWeekInfoFromMilestones(
  week: number,
  milestones: AdminWeekMilestone[]
) {
  const clamped = Math.max(4, Math.min(41, Math.round(week)));
  const found =
    milestones.find((m) => clamped >= m.min && clamped <= m.max) ||
    milestones[milestones.length - 1];
  return { week: clamped, ...found };
}

/**
 * Finds a tracker definition by id + stage using admin overrides when present.
 */
export function resolveTrackerEnabled(
  config: AdminConfig,
  id: TrackerId,
  stage: Stage
): boolean {
  const match = config.trackers.find(
    (t) => t.id === id && t.stages.includes(stage)
  );
  return match ? match.enabled : false;
}

interface AdminConfigContextValue {
  config: AdminConfig;
  updateConfig: (
    section: string,
    summary: string,
    updater: (prev: AdminConfig) => AdminConfig
  ) => void;
  resetConfig: () => void;
  importConfigJson: (jsonText: string) => { ok: boolean; error?: string };
  exportConfigJson: () => string;
  activePrograms: AdminProgramItem[];
  publishedRecipes: AdminRecipeItem[];
  publishedArticles: AdminArticleItem[];
  publishedReels: AdminReelItem[];
}

const AdminConfigContext = createContext<AdminConfigContextValue | null>(null);

export function AdminConfigProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<AdminConfig>(() => loadAdminConfigFromStorage());

  useEffect(() => {
    saveAdminConfigToStorage(config);
  }, [config]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === ADMIN_CONFIG_STORAGE_KEY && e.newValue) {
        try {
          setConfig(normalizeAdminConfig(JSON.parse(e.newValue) as Partial<AdminConfig>));
        } catch {
          // Ignore malformed external updates
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const updateConfig = useCallback(
    (
      section: string,
      summary: string,
      updater: (prev: AdminConfig) => AdminConfig
    ) => {
      setConfig((prev) => {
        const next = updater(prev);
        const now = new Date().toISOString();
        const entry: AdminChangeLogEntry = {
          id: `chg-${Date.now()}`,
          timestamp: now,
          section,
          summary,
        };
        return {
          ...next,
          updatedAt: now,
          changeLog: [entry, ...(prev.changeLog || [])].slice(0, 50),
        };
      });
    },
    []
  );

  const resetConfig = useCallback(() => {
    const fresh = createDefaultAdminConfig();
    fresh.changeLog = [
      {
        id: `chg-${Date.now()}`,
        timestamp: new Date().toISOString(),
        section: 'System',
        summary: 'Restored default catalog and safety rules',
      },
    ];
    setConfig(fresh);
  }, []);

  const importConfigJson = useCallback((jsonText: string) => {
    try {
      const parsed = JSON.parse(jsonText) as Partial<AdminConfig>;
      if (!parsed || typeof parsed !== 'object') {
        return { ok: false, error: 'JSON must be a configuration object.' };
      }
      const normalized = normalizeAdminConfig(parsed);
      normalized.updatedAt = new Date().toISOString();
      normalized.changeLog = [
        {
          id: `chg-${Date.now()}`,
          timestamp: normalized.updatedAt,
          section: 'Import',
          summary: 'Imported admin configuration JSON',
        },
        ...(normalized.changeLog || []),
      ].slice(0, 50);
      setConfig(normalized);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Invalid JSON file.',
      };
    }
  }, []);

  const exportConfigJson = useCallback(() => JSON.stringify(config, null, 2), [config]);

  const value = useMemo<AdminConfigContextValue>(
    () => ({
      config,
      updateConfig,
      resetConfig,
      importConfigJson,
      exportConfigJson,
      activePrograms: config.programs.filter((p) => p.status === 'active'),
      publishedRecipes: config.recipes.filter((r) => r.status === 'published'),
      publishedArticles: config.articles.filter((a) => a.status === 'published'),
      publishedReels: config.reels.filter((v) => v.status === 'published'),
    }),
    [config, updateConfig, resetConfig, importConfigJson, exportConfigJson]
  );

  return React.createElement(
    AdminConfigContext.Provider,
    { value },
    children
  );
}

export function useAdminConfig() {
  const ctx = useContext(AdminConfigContext);
  if (!ctx) {
    const fallback = createDefaultAdminConfig();
    return {
      config: fallback,
      updateConfig: () => {},
      resetConfig: () => {},
      importConfigJson: () => ({ ok: false, error: 'Provider missing' }),
      exportConfigJson: () => JSON.stringify(fallback, null, 2),
      activePrograms: fallback.programs,
      publishedRecipes: fallback.recipes,
      publishedArticles: fallback.articles,
      publishedReels: fallback.reels,
    };
  }
  return ctx;
}
