import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Check,
  ChevronRight,
  ClipboardList,
  Compass,
  Home,
  Package,
  User,
  Wind,
  X,
} from 'lucide-react';
import {
  AdminConfigProvider,
  useAdminConfig,
} from './data/adminConfig';
import {
  createDefaultTrackerData,
  normalizeTrackerData,
} from './data/trackers';
import {
  buildUnifiedReelsFeed,
  createInitialBanditState,
} from './utils/onDeviceAI';
import { buildSampleWeekHistory } from './utils/schedule';
import {
  formatTime24To12,
  getDailyDoseSummary,
  playGentleAlarmChime,
  setDoseStatusOnItem,
} from './utils/supplements';
import { ASSETS_3D, BrandWordmark } from './components/BrandArt';
import { AdminConsole } from './components/AdminConsole';
import { IntroCarousel } from './components/IntroCarousel';
import { PhoneLogin } from './components/PhoneLogin';
import { StageOnboarding } from './components/StageOnboarding';
import { TodayTab } from './components/TodayTab';
import { TrackersTab } from './components/TrackersTab';
import { ExploreTab } from './components/ExploreTab';
import { ProgramsTab } from './components/ProgramsTab';
import { YouTab } from './components/YouTab';
import { InfiniteReelsViewer } from './components/InfiniteReelsViewer';
import { BreathStudioSheet } from './components/BreathStudioSheet';
import { StageGuideSheet } from './components/StageGuideSheet';
import { KickCounterSheet } from './components/KickCounterSheet';
import {
  ArticleReaderSheet,
  RecipeDetailSheet,
} from './components/DetailSheets';
import { SheetPortalProvider } from './components/SheetPortal';
import type {
  AppState,
  DailyCheckIn,
  KickSession,
  MainTab,
  PlatformStyle,
  ReelFeedItemType,
  Stage,
  TrackerData,
  UserProfile,
} from './types';

const STORAGE_KEY = 'eazypregnancy_mvp_state_v1';

const HEADER_EXPANDED_H = 164;
const HEADER_COLLAPSED_H = 56;
const HEADER_COLLAPSE_RANGE = HEADER_EXPANDED_H - HEADER_COLLAPSED_H; // 108px

const TAB_ART_MAP: Record<MainTab, string> = {
  today: ASSETS_3D.checkins,
  trackers: ASSETS_3D.stages,
  programs: ASSETS_3D.calmMeditation,
  explore: ASSETS_3D.recipeBowl,
  you: ASSETS_3D.stages,
};

const DEFAULT_STATE: AppState = {
  phase: 'intro',
  platform: 'android',
  profile: null,
  checkIns: {},
  savedIds: [],
  likedReelIds: [],
  enrolledProgramIds: [],
  enrollments: {},
  kickSessions: [],
  trackerData: createDefaultTrackerData(),
  hiddenTrackerIds: [],
  doctorQuestions: [],
  doctorPhone: '',
  reminderTime: '8:30 AM',
  smartReminderEnabled: true,
  reminderBandit: createInitialBanditState(),
  journalSafetyGateEnabled: true,
  onDevicePersonalization: true,
};

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function loadState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      ...DEFAULT_STATE,
      ...parsed,
      checkIns: parsed.checkIns || {},
      savedIds: Array.isArray(parsed.savedIds) ? parsed.savedIds : [],
      likedReelIds: Array.isArray(parsed.likedReelIds) ? parsed.likedReelIds : [],
      enrolledProgramIds: Array.isArray(parsed.enrolledProgramIds)
        ? parsed.enrolledProgramIds
        : [],
      enrollments: parsed.enrollments || {},
      kickSessions: Array.isArray(parsed.kickSessions) ? parsed.kickSessions : [],
      trackerData: normalizeTrackerData(parsed.trackerData),
      hiddenTrackerIds: Array.isArray(parsed.hiddenTrackerIds)
        ? parsed.hiddenTrackerIds
        : [],
      doctorQuestions: Array.isArray(parsed.doctorQuestions)
        ? parsed.doctorQuestions
        : [],
      doctorPhone: typeof parsed.doctorPhone === 'string' ? parsed.doctorPhone : '',
      reminderTime: parsed.reminderTime || '8:30 AM',
      smartReminderEnabled: parsed.smartReminderEnabled ?? true,
      reminderBandit: parsed.reminderBandit || createInitialBanditState(),
      journalSafetyGateEnabled: parsed.journalSafetyGateEnabled ?? true,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

function isAdminPath(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.pathname === '/admin' ||
    window.location.pathname.startsWith('/admin/') ||
    window.location.search.includes('admin=1')
  );
}

function EazyPregnancyApp() {
  const {
    config,
    publishedRecipes,
    publishedArticles,
    publishedReels,
  } = useAdminConfig();
  const [adminMode, setAdminMode] = useState<boolean>(() => isAdminPath());
  const [state, setState] = useState<AppState>(() => loadState());
  const [activeTab, setActiveTab] = useState<MainTab>('today');
  const [pendingPhone, setPendingPhone] = useState<string>('+91 98765 43210');
  const mainScrollRef = useRef<HTMLElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const backdropSolidRef = useRef<HTMLDivElement | null>(null);
  const heroArtRef = useRef<HTMLDivElement | null>(null);
  const orbLeftRef = useRef<HTMLDivElement | null>(null);
  const orbRightRef = useRef<HTMLDivElement | null>(null);
  const waveRef = useRef<SVGSVGElement | null>(null);
  const brandRef = useRef<HTMLButtonElement | null>(null);
  const heroTitleRef = useRef<HTMLDivElement | null>(null);
  const heroSubtitleRef = useRef<HTMLParagraphElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const [mainScrolled, setMainScrolled] = useState(false);

  const applyParallax = (scrollTop: number, progress: number) => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t = Math.min(1, Math.max(0, scrollTop / HEADER_COLLAPSE_RANGE));
    const p = prefersReduced ? 0 : progress;

    // 1. Collapse the backdrop container smoothly from 164px → 56px
    if (backdropRef.current) {
      backdropRef.current.style.transform = `translate3d(0, ${-t * HEADER_COLLAPSE_RANGE}px, 0)`;
    }
    // 2. Cross-fade lush tinted backdrop into crisp frosted white toolbar
    if (backdropSolidRef.current) {
      backdropSolidRef.current.style.opacity = String(Math.max(0, (t - 0.35) / 0.65));
    }
    // 3. True counter-moving 0.54x parallax on background 3D art
    if (heroArtRef.current) {
      heroArtRef.current.style.transform = prefersReduced
        ? 'translate3d(0, 0, 0)'
        : `translate3d(0, ${t * 58}px, 0) scale(${1.04 + t * 0.14})`;
      heroArtRef.current.style.opacity = String(Math.max(0.05, 0.38 * (1 - t * 0.85)));
    }
    // 4. Opposing aurora orbs
    if (orbLeftRef.current) {
      orbLeftRef.current.style.transform = prefersReduced
        ? 'translate3d(0, 0, 0)'
        : `translate3d(${-t * 26}px, ${t * 42}px, 0) scale(${1 + t * 0.12})`;
    }
    if (orbRightRef.current) {
      orbRightRef.current.style.transform = prefersReduced
        ? 'translate3d(0, 0, 0)'
        : `translate3d(${t * 24}px, ${t * 36}px, 0) scale(${1 + t * 0.1})`;
    }
    // 5. Gliding silk horizon wave
    if (waveRef.current) {
      waveRef.current.style.transform = prefersReduced
        ? 'translate3d(0, 0, 0)'
        : `translate3d(${-p * 42}px, ${t * 22}px, 0)`;
      waveRef.current.style.opacity = String(Math.max(0, 0.65 * (1 - t * 1.15)));
    }
    // 6. Fade compact wordmark out before big serif title arrives in its spot
    if (brandRef.current) {
      const brandAlpha = Math.max(0, 1 - t * 2.1);
      brandRef.current.style.opacity = String(brandAlpha);
      brandRef.current.style.transform = `translate3d(0, ${-t * 10}px, 0)`;
      brandRef.current.style.pointerEvents = brandAlpha < 0.1 ? 'none' : 'auto';
    }
    // 7. Continuous morph: Big 30px hero serif title shrinks & glides into 56px toolbar
    if (heroTitleRef.current) {
      heroTitleRef.current.style.transform = `translate3d(0, ${-t * 78}px, 0) scale(${1 - t * 0.34})`;
    }
    // 8. Hero subtitle fades & lifts early so it never crowds toolbar
    if (heroSubtitleRef.current) {
      heroSubtitleRef.current.style.opacity = String(Math.max(0, 1 - t * 1.9));
      heroSubtitleRef.current.style.transform = `translate3d(0, ${-t * 18}px, 0)`;
    }
    // 9. Reading progress line locked cleanly beneath collapsed 56px toolbar
    if (progressRef.current) {
      progressRef.current.style.transform = `scaleX(${progress})`;
      progressRef.current.style.opacity = t > 0.72 ? String(Math.min(1, (t - 0.72) / 0.28)) : '0';
    }
  };

  const handleMainScroll = (e: React.UIEvent<HTMLElement>) => {
    const el = e.currentTarget;
    const top = el.scrollTop;
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    const progress = maxScroll > 20 ? Math.min(1, top / maxScroll) : 0;
    const nextScrolled = top >= HEADER_COLLAPSE_RANGE - 14;
    setMainScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));
    applyParallax(top, progress);
  };

  const scrollMainToTop = (smooth = true) => {
    mainScrollRef.current?.scrollTo({
      top: 0,
      behavior: smooth ? 'smooth' : 'auto',
    });
  };

  const handleTabPress = (tabId: MainTab) => {
    if (tabId === activeTab) {
      scrollMainToTop(true);
      return;
    }
    setActiveTab(tabId);
    setMainScrolled(false);
    applyParallax(0, 0);
    requestAnimationFrame(() => scrollMainToTop(false));
  };

  useEffect(() => {
    const onPopState = () => setAdminMode(isAdminPath());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateAdmin = (open: boolean) => {
    setAdminMode(open);
    try {
      const nextUrl = open ? '/admin' : '/';
      if (window.location.pathname !== nextUrl) {
        window.history.pushState({}, '', nextUrl);
      }
    } catch {
      // Ignore history restriction in embedded frames
    }
  };

  // Overlay states
  const [activeRecipeId, setActiveRecipeId] = useState<string | null>(null);
  const [activeArticleId, setActiveArticleId] = useState<string | null>(null);
  const [activeReelId, setActiveReelId] = useState<string | null>(null);
  const [activeReelFilter, setActiveReelFilter] = useState<'all' | ReelFeedItemType>('all');
  const [activeReelStageOnly, setActiveReelStageOnly] = useState<boolean>(true);
  const [focusedProgramId, setFocusedProgramId] = useState<string | null>(null);
  const [doctorSummaryOpen, setDoctorSummaryOpen] = useState(false);
  const [breathStudioOpen, setBreathStudioOpen] = useState(false);
  const [stageGuideOpen, setStageGuideOpen] = useState(false);
  const [kickCounterOpen, setKickCounterOpen] = useState(false);
  const [archivePromptStage, setArchivePromptStage] = useState<Stage | null>(null);
  const [sheetHost, setSheetHost] = useState<HTMLDivElement | null>(null);
  const [activeMedReminder, setActiveMedReminder] = useState<{
    supplementId: string;
    doseId: string;
    name: string;
    label: string;
    time24: string;
    dosageNote?: string;
    dateKey: string;
  } | null>(null);
  const firedRemindersRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
    }
  }, [state]);

  // Gentle live watcher for scheduled medicine / supplement alarms while app is open
  useEffect(() => {
    if (state.phase !== 'app' || state.trackerData.supplements.length === 0) return;

    const checkDue = () => {
      const now = new Date();
      const key = todayKey();
      const nowMins = now.getHours() * 60 + now.getMinutes();
      const summary = getDailyDoseSummary(state.trackerData.supplements, key, key);

      for (const entry of summary.entries) {
        if (!entry.dose.reminderEnabled || entry.status !== null) continue;
        const [h, m] = entry.dose.time24.split(':').map(Number);
        if (Number.isNaN(h) || Number.isNaN(m)) continue;
        const doseMins = h * 60 + m;
        // Fire within the scheduled minute window (0..2 min) once per dose per day
        if (nowMins >= doseMins && nowMins <= doseMins + 1) {
          const fireKey = `${key}:${entry.supplement.id}:${entry.dose.id}`;
          if (firedRemindersRef.current.has(fireKey)) continue;
          firedRemindersRef.current.add(fireKey);

          setActiveMedReminder({
            supplementId: entry.supplement.id,
            doseId: entry.dose.id,
            name: entry.supplement.name,
            label: entry.dose.label,
            time24: entry.dose.time24,
            dosageNote: entry.supplement.dosageNote,
            dateKey: key,
          });

          if (entry.dose.alarmSoundEnabled) {
            playGentleAlarmChime();
          }

          if (
            typeof window !== 'undefined' &&
            'Notification' in window &&
            Notification.permission === 'granted'
          ) {
            try {
              new Notification(`Time for ${entry.supplement.name}`, {
                body: `${entry.dose.label}${entry.supplement.dosageNote ? ` · ${entry.supplement.dosageNote}` : ''}`,
              });
            } catch {
              // In-app banner remains visible
            }
          }
          break;
        }
      }
    };

    checkDue();
    const id = window.setInterval(checkDue, 30_000);
    return () => window.clearInterval(id);
  }, [state.phase, state.trackerData.supplements]);

  const currentProfile: UserProfile = state.profile || {
    name: 'Ananya',
    phone: pendingPhone,
    stage: 'pregnant',
    pregnancyWeek: 12,
    focuses: ['Indian diet ideas', 'Prenatal yoga'],
    onboardingDoneAt: new Date().toISOString(),
  };

  const todayEntry = state.checkIns[todayKey()] || null;

  const unifiedFeed = useMemo(
    () =>
      buildUnifiedReelsFeed(
        state.onDevicePersonalization ? currentProfile : null,
        state.onDevicePersonalization ? todayEntry : null,
        {
          recipes: publishedRecipes,
          articles: publishedArticles,
          reels: publishedReels,
        }
      ),
    [
      state.onDevicePersonalization,
      currentProfile,
      todayEntry,
      publishedRecipes,
      publishedArticles,
      publishedReels,
    ]
  );

  const openReelViewer = (
    id: string,
    filter: 'all' | ReelFeedItemType = 'all',
    stageOnly = true
  ) => {
    setActiveReelFilter(filter);
    setActiveReelStageOnly(stageOnly);
    const stagePool = stageOnly
      ? unifiedFeed.filter((it) => it.data.stages.includes(currentProfile.stage))
      : unifiedFeed;
    const nextId = id || stagePool[0]?.id || unifiedFeed[0]?.id || config.reels[0]?.id || '';
    if (nextId) setActiveReelId(nextId);
  };

  const toggleInList = (
    key: 'savedIds' | 'likedReelIds' | 'enrolledProgramIds',
    id: string
  ) => {
    setState((prev) => {
      const list = prev[key];
      const next = list.includes(id)
        ? list.filter((item) => item !== id)
        : [...list, id];
      return { ...prev, [key]: next };
    });
  };

  const handleSaveCheckIn = (entry: DailyCheckIn) => {
    setState((prev) => ({
      ...prev,
      checkIns: {
        ...prev.checkIns,
        [entry.dateKey]: entry,
      },
    }));
  };

  const handleAddDoctorQuestion = (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return;
    setState((prev) => ({
      ...prev,
      doctorQuestions: prev.doctorQuestions.includes(trimmed)
        ? prev.doctorQuestions
        : [...prev.doctorQuestions, trimmed],
    }));
  };

  const handleBanditFeedback = (slot: string, outcome: 'complete' | 'ignore') => {
    setState((prev) => {
      const current = prev.reminderBandit.arms[slot] || {
        slot,
        completes: 0,
        ignores: 0,
      };
      const nextConsecutive =
        outcome === 'ignore' ? prev.reminderBandit.consecutiveIgnores + 1 : 0;
      return {
        ...prev,
        reminderBandit: {
          arms: {
            ...prev.reminderBandit.arms,
            [slot]: {
              slot,
              completes: current.completes + (outcome === 'complete' ? 1 : 0),
              ignores: current.ignores + (outcome === 'ignore' ? 1 : 0),
            },
          },
          consecutiveIgnores: nextConsecutive,
          pausedByFatigue: nextConsecutive >= 3,
        },
      };
    });
  };

  const handleEnrollProgram = (programId: string, slotLabel: string) => {
    setState((prev) => {
      const existing = prev.enrollments[programId];
      return {
        ...prev,
        enrolledProgramIds: prev.enrolledProgramIds.includes(programId)
          ? prev.enrolledProgramIds
          : [...prev.enrolledProgramIds, programId],
        enrollments: {
          ...prev.enrollments,
          [programId]: {
            programId,
            slotLabel,
            enrolledAt: existing?.enrolledAt || new Date().toISOString(),
            completedStepIds: existing?.completedStepIds || [],
          },
        },
      };
    });
  };

  const handleToggleTimelineStep = (programId: string, stepId: string) => {
    setState((prev) => {
      const existing = prev.enrollments[programId];
      if (!existing) return prev;
      const currentDone = existing.completedStepIds || [];
      const nextDone = currentDone.includes(stepId)
        ? currentDone.filter((id) => id !== stepId)
        : [...currentDone, stepId];
      return {
        ...prev,
        enrollments: {
          ...prev.enrollments,
          [programId]: {
            ...existing,
            completedStepIds: nextDone,
          },
        },
      };
    });
  };

  const handleUnenrollProgram = (programId: string) => {
    setState((prev) => {
      const nextEnrollments = { ...prev.enrollments };
      delete nextEnrollments[programId];
      return {
        ...prev,
        enrolledProgramIds: prev.enrolledProgramIds.filter((id) => id !== programId),
        enrollments: nextEnrollments,
      };
    });
  };

  const handleLoadSampleHistory = () => {
    const sample = buildSampleWeekHistory(currentProfile.stage);
    setState((prev) => ({
      ...prev,
      checkIns: {
        ...sample,
        ...prev.checkIns,
      },
    }));
  };

  const handleRemoveSampleHistory = () => {
    setState((prev) => {
      const cleaned: Record<string, DailyCheckIn> = {};
      for (const [key, entry] of Object.entries(prev.checkIns)) {
        if (!entry.isSample) cleaned[key] = entry;
      }
      return { ...prev, checkIns: cleaned };
    });
  };

  const handleSaveKickSession = (session: KickSession) => {
    setState((prev) => ({
      ...prev,
      kickSessions: [session, ...prev.kickSessions].slice(0, 20),
    }));
  };

  const handleUpdateTrackerData = (updater: (prev: TrackerData) => TrackerData) => {
    setState((prev) => ({
      ...prev,
      trackerData: updater(prev.trackerData),
    }));
  };

  const handleToggleHiddenTracker = (id: string) => {
    setState((prev) => ({
      ...prev,
      hiddenTrackerIds: prev.hiddenTrackerIds.includes(id)
        ? prev.hiddenTrackerIds.filter((item) => item !== id)
        : [...prev.hiddenTrackerIds, id],
    }));
  };

  const handleArchiveOffStagePlans = (targetStage: Stage) => {
    setState((prev) => {
      const keptIds = prev.enrolledProgramIds.filter((id) => {
        const prog = config.programs.find((p) => p.id === id);
        return prog ? prog.stages.includes(targetStage) : false;
      });
      const nextEnrollments: AppState['enrollments'] = {};
      for (const id of keptIds) {
        if (prev.enrollments[id]) nextEnrollments[id] = prev.enrollments[id];
      }
      return {
        ...prev,
        enrolledProgramIds: keptIds,
        enrollments: nextEnrollments,
      };
    });
    setArchivePromptStage(null);
  };

  const closeAllOverlays = () => {
    setActiveRecipeId(null);
    setActiveArticleId(null);
    setActiveReelId(null);
    setFocusedProgramId(null);
    setDoctorSummaryOpen(false);
    setBreathStudioOpen(false);
    setStageGuideOpen(false);
    setKickCounterOpen(false);
    setArchivePromptStage(null);
  };

  const handleResetFlow = () => {
    closeAllOverlays();
    setActiveTab('today');
    setState((prev) => ({
      ...prev,
      phase: 'intro',
    }));
  };

  const jumpTo = (target: 'intro' | 'login' | 'onboarding' | 'checkin' | 'reels') => {
    closeAllOverlays();

    if (target === 'intro' || target === 'login' || target === 'onboarding') {
      setState((prev) => ({ ...prev, phase: target }));
      return;
    }

    // Ensure profile exists when jumping straight into app views
    setState((prev) => ({
      ...prev,
      phase: 'app',
      profile: prev.profile || currentProfile,
    }));

    if (target === 'reels') {
      setActiveTab('explore');
      openReelViewer('', 'all', true);
    } else {
      setActiveTab('today');
    }
  };

  const setPlatform = (platform: PlatformStyle) => {
    setState((prev) => ({ ...prev, platform }));
  };

  const handlePreviewNewUser = () => {
    closeAllOverlays();
    setState((prev) => ({
      ...prev,
      phase: 'app',
      profile: prev.profile || currentProfile,
      enrolledProgramIds: [],
      enrollments: {},
    }));
    setActiveTab('today');
  };

  const activeRecipe = activeRecipeId
    ? config.recipes.find((r) => r.id === activeRecipeId) || null
    : null;
  const activeArticle = activeArticleId
    ? config.articles.find((a) => a.id === activeArticleId) || null
    : null;

  const navItems: Array<{
    id: MainTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'today', label: 'Today', icon: Home },
    { id: 'trackers', label: 'Trackers', icon: ClipboardList },
    { id: 'programs', label: 'Programs', icon: Package },
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'you', label: 'You', icon: User },
  ];

  // Reusable live mobile app content (mounted once for both mobile full-bleed and desktop phone frame)
  const mobileScreen = (
    <SheetPortalProvider value={sheetHost}>
      <div className="relative flex flex-col w-full h-full bg-[#FAF7FB] overflow-hidden">
      {state.phase === 'intro' && (
        <IntroCarousel
          platform={state.platform}
          onFinish={() => setState((prev) => ({ ...prev, phase: 'login' }))}
        />
      )}

      {state.phase === 'login' && (
        <PhoneLogin
          platform={state.platform}
          onBack={() => setState((prev) => ({ ...prev, phase: 'intro' }))}
          onVerified={(phone) => {
            setPendingPhone(phone);
            setState((prev) => ({ ...prev, phase: 'onboarding' }));
          }}
        />
      )}

      {state.phase === 'onboarding' && (
        <StageOnboarding
          platform={state.platform}
          phone={pendingPhone}
          initialProfile={state.profile}
          onBack={() =>
            setState((prev) => ({
              ...prev,
              phase: prev.profile ? 'app' : 'login',
            }))
          }
          onComplete={(profile) => {
            const hasOldStagePlans = state.enrolledProgramIds.some((id) => {
              const p = config.programs.find((prog) => prog.id === id);
              return p ? !p.stages.includes(profile.stage) : false;
            });
            setState((prev) => ({
              ...prev,
              profile,
              phase: 'app',
            }));
            setActiveTab('today');
            if (hasOldStagePlans) {
              setArchivePromptStage(profile.stage);
            }
          }}
        />
      )}

      {state.phase === 'app' && (
        <>
          <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Large Collapsing Parallax App Bar (164px expanded → 56px frosted toolbar) */}
            {(() => {
              const stageMeta = config.stageMeta[currentProfile.stage];
              const heroTitle: React.ReactNode =
                activeTab === 'today' ? (
                  <>
                    Hello, <span className="italic text-[#5A3563]">{currentProfile.name}</span>.
                  </>
                ) : activeTab === 'trackers' ? (
                  <>Trackers</>
                ) : activeTab === 'programs' ? (
                  state.enrolledProgramIds.length > 0 ? (
                    <>
                      My <span className="italic text-[#5A3563]">programs</span>
                    </>
                  ) : (
                    <>
                      {stageMeta.shortLabel} <span className="italic text-[#5A3563]">plans</span>
                    </>
                  )
                ) : activeTab === 'explore' ? (
                  <>
                    Quiet <span className="italic text-[#5A3563]">explore</span>
                  </>
                ) : (
                  <>
                    Your <span className="italic text-[#5A3563]">space</span>
                  </>
                );
              const heroSubtitle =
                activeTab === 'today'
                  ? currentProfile.stage === 'pregnant' && currentProfile.pregnancyWeek
                    ? `Week ${currentProfile.pregnancyWeek} · Calm daily check-in`
                    : `${stageMeta.label} · Calm daily check-in`
                  : activeTab === 'trackers'
                    ? 'Daily logs, vitals & medicine alarms'
                    : activeTab === 'programs'
                      ? state.enrolledProgramIds.length > 0
                        ? 'Your active timelines & live slots'
                        : 'Guided plans matched for your stage'
                      : activeTab === 'explore'
                        ? 'Recipes, reads & vertical reels'
                        : `${currentProfile.name} · Summary & settings`;

              return (
                <header
                  className="pointer-events-none absolute top-0 inset-x-0 z-20"
                  style={{ height: `calc(${HEADER_EXPANDED_H}px + env(safe-area-inset-top))` }}
                >
                  {/* Collapsing GPU backdrop sheet (164px → 56px) */}
                  <div
                    ref={backdropRef}
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-0 inset-x-0 overflow-hidden will-change-transform border-b transition-shadow duration-300 ${
                      mainScrolled
                        ? 'border-[#DFD0E6] shadow-[0_12px_30px_-18px_rgba(74,43,82,0.42)]'
                        : 'border-[#EAE0EE]/80 shadow-none'
                    }`}
                    style={{
                      height: `calc(${HEADER_EXPANDED_H}px + env(safe-area-inset-top))`,
                      background:
                        'linear-gradient(160deg, #F7F1FA 0%, #FBF5F7 52%, #F1F6F3 100%)',
                    }}
                  >
                    {/* True 0.54x counter-parallax 3D artwork wash */}
                    <div
                      ref={heroArtRef}
                      className="absolute right-[-18px] bottom-[-18px] w-48 h-48 rounded-full overflow-hidden will-change-transform"
                      style={{ opacity: 0.38 }}
                    >
                      <img
                        src={TAB_ART_MAP[activeTab]}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                        style={{
                          maskImage:
                            'radial-gradient(circle at 60% 60%, black 22%, transparent 72%)',
                          WebkitMaskImage:
                            'radial-gradient(circle at 60% 60%, black 22%, transparent 72%)',
                        }}
                      />
                    </div>

                    {/* Opposing parallax aurora glows */}
                    <div
                      ref={orbLeftRef}
                      className="absolute -left-12 -top-12 w-56 h-56 rounded-full will-change-transform"
                      style={{
                        background:
                          'radial-gradient(circle, rgba(166,130,178,0.42) 0%, rgba(235,222,242,0.18) 48%, rgba(255,255,255,0) 74%)',
                      }}
                    />
                    <div
                      ref={orbRightRef}
                      className="absolute right-[-20px] top-[-10px] w-52 h-52 rounded-full will-change-transform"
                      style={{
                        background:
                          'radial-gradient(circle, rgba(201,132,163,0.34) 0%, rgba(244,219,231,0.18) 50%, rgba(255,255,255,0) 76%)',
                      }}
                    />

                    {/* Silk horizon wave gliding horizontally with full scroll */}
                    <svg
                      ref={waveRef}
                      viewBox="0 0 520 72"
                      preserveAspectRatio="none"
                      className="absolute inset-x-0 bottom-0 h-14 w-[124%] -left-[6%] will-change-transform"
                      style={{ opacity: 0.65 }}
                    >
                      <path
                        d="M0,44 C95,10 195,66 300,34 C390,8 448,48 520,24 L520,72 L0,72 Z"
                        fill="url(#largeHeaderSilk)"
                      />
                      <path
                        d="M0,44 C95,10 195,66 300,34 C390,8 448,48 520,24"
                        fill="none"
                        stroke="rgba(110,67,120,0.22)"
                        strokeWidth="1.25"
                      />
                      <defs>
                        <linearGradient id="largeHeaderSilk" x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor="rgba(110,67,120,0.1)" />
                          <stop offset="50%" stopColor="rgba(145,82,112,0.08)" />
                          <stop offset="100%" stopColor="rgba(68,107,92,0.1)" />
                        </linearGradient>
                      </defs>
                    </svg>

                    {/* Frosted glass white cross-fade overlay as toolbar locks collapsed */}
                    <div
                      ref={backdropSolidRef}
                      className="absolute inset-0 bg-white/88 backdrop-blur-xl will-change-transform"
                      style={{ opacity: 0 }}
                    />
                  </div>

                  {/* Hero Big Serif Title (morphs continuously into left side of 56px toolbar) */}
                  <div
                    ref={heroTitleRef}
                    className="pointer-events-none absolute left-4 max-w-[290px] origin-left will-change-transform font-serif text-[30px] leading-[1.1] tracking-[-0.02em] text-[#2D2630] truncate"
                    style={{ top: 'calc(90px + env(safe-area-inset-top))' }}
                  >
                    {heroTitle}
                  </div>

                  {/* Hero Subtitle (fades & lifts cleanly before colliding with toolbar) */}
                  <p
                    ref={heroSubtitleRef}
                    className="pointer-events-none absolute left-4 right-4 text-[13px] text-[#5E5266] leading-snug truncate will-change-transform"
                    style={{ top: 'calc(128px + env(safe-area-inset-top))' }}
                  >
                    {heroSubtitle}
                  </p>

                  {/* Pinned top interactive toolbar row (56px) */}
                  <div
                    className="absolute top-0 inset-x-0 px-3.5 pt-[env(safe-area-inset-top)] flex items-center justify-between gap-2"
                    style={{ height: `calc(${HEADER_COLLAPSED_H}px + env(safe-area-inset-top))` }}
                  >
                    <button
                      ref={brandRef}
                      type="button"
                      onClick={() => handleTabPress('today')}
                      aria-label="Go to Today home"
                      className="pointer-events-auto py-1.5 pr-2 -ml-0.5 rounded-xl active:scale-[0.96] transition-transform duration-150 cursor-pointer shrink-0 will-change-transform"
                    >
                      <BrandWordmark size="sm" />
                    </button>

                    <div className="pointer-events-auto flex items-center gap-1.5 min-w-0 ml-auto">
                      <button
                        type="button"
                        onClick={() => setBreathStudioOpen(true)}
                        aria-label="Open guided breath pause"
                        title="Guided breath pause"
                        className="w-9 h-9 rounded-full bg-white/80 hover:bg-white border border-[#E5D8EC] shadow-[0_4px_12px_-6px_rgba(110,67,120,0.28)] text-[#6E4378] flex items-center justify-center shrink-0 transition-all duration-200 active:scale-90 cursor-pointer backdrop-blur-sm"
                      >
                        <Wind className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setStageGuideOpen(true)}
                        aria-label="Open stage guide"
                        className="group min-h-[36px] pl-2.5 pr-2 rounded-full bg-white/84 hover:bg-white border border-[#E2D3EA] hover:border-[#CFB8DB] shadow-[0_4px_12px_-6px_rgba(110,67,120,0.26)] text-[#4A2B52] inline-flex items-center gap-1.5 text-[12px] font-medium transition-all duration-200 active:scale-95 cursor-pointer min-w-0 backdrop-blur-sm"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-[#446B5C] shrink-0 animate-soft-pulse" />
                        <span className="truncate">
                          {stageMeta.shortLabel}
                          {currentProfile.stage === 'pregnant' && currentProfile.pregnancyWeek
                            ? ` · Wk ${currentProfile.pregnancyWeek}`
                            : ''}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-[#7D6689] shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </button>
                    </div>
                  </div>

                  {/* Reading progress hairline locked right beneath collapsed 56px toolbar */}
                  <div
                    ref={progressRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 h-[2.5px] bg-gradient-to-r from-[#6E4378] via-[#915270] to-[#446B5C] origin-left transition-opacity duration-200 will-change-transform"
                    style={{
                      top: `calc(${HEADER_COLLAPSED_H - 2}px + env(safe-area-inset-top))`,
                      transform: 'scaleX(0)',
                      opacity: 0,
                    }}
                  />
                </header>
              );
            })()}

            {/* Scrollable tab body gliding cleanly behind the collapsing parallax header */}
            <main
              ref={mainScrollRef}
              onScroll={handleMainScroll}
              className="flex-1 overflow-y-auto no-scrollbar"
            >
              <div
                key={activeTab}
                className="animate-tab-enter min-h-full pb-4"
                style={{ paddingTop: `calc(${HEADER_EXPANDED_H}px + env(safe-area-inset-top))` }}
              >
                {/* Gentle in-app medicine reminder banner when a scheduled dose is due */}
                {activeMedReminder && (
                  <div className="mx-4 mt-3 bg-[#2F1F35] text-white rounded-2xl p-3 shadow-lg flex items-center justify-between gap-2.5 animate-sheet-up">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0 animate-soft-pulse">
                        <Bell className="w-4 h-4 text-[#EAD8F2]" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] text-white/75 tabular-nums">
                          Due · {formatTime24To12(activeMedReminder.time24)} · {activeMedReminder.label}
                        </p>
                        <p className="text-[13.5px] font-medium truncate">
                          {activeMedReminder.name}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const r = activeMedReminder;
                          handleUpdateTrackerData((prev) => ({
                            ...prev,
                            supplements: prev.supplements.map((s) =>
                              s.id === r.supplementId
                                ? setDoseStatusOnItem(s, r.dateKey, r.doseId, 'taken')
                                : s
                            ),
                          }));
                          setActiveMedReminder(null);
                        }}
                        className="min-h-[34px] px-2.5 rounded-full bg-[#446B5C] text-white text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Taken</span>
                      </button>
                      <button
                        type="button"
                        aria-label="Dismiss reminder"
                        onClick={() => setActiveMedReminder(null)}
                        className="w-8 h-8 rounded-full hover:bg-white/15 flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
            {activeTab === 'today' && (
              <TodayTab
                profile={currentProfile}
                platform={state.platform}
                checkIns={state.checkIns}
                enrolledProgramIds={state.enrolledProgramIds}
                enrollments={state.enrollments}
                doctorQuestions={state.doctorQuestions}
                doctorPhone={state.doctorPhone}
                journalSafetyGateEnabled={state.journalSafetyGateEnabled}
                onDevicePersonalization={state.onDevicePersonalization}
                onSaveCheckIn={handleSaveCheckIn}
                onAddDoctorQuestion={handleAddDoctorQuestion}
                onLoadSampleHistory={handleLoadSampleHistory}
                onRemoveSampleHistory={handleRemoveSampleHistory}
                onOpenRecipe={(id) => setActiveRecipeId(id)}
                onOpenArticle={(id) => setActiveArticleId(id)}
                onOpenReel={(id) => openReelViewer(id, 'video')}
                onOpenPrograms={() => setActiveTab('programs')}
                onOpenDoctorSummary={() => {
                  setDoctorSummaryOpen(true);
                  setActiveTab('you');
                }}
                onOpenBreathStudio={() => setBreathStudioOpen(true)}
                onOpenStageGuide={() => setStageGuideOpen(true)}
                onOpenKickCounter={() => setKickCounterOpen(true)}
              />
            )}

            {activeTab === 'trackers' && (
              <TrackersTab
                profile={currentProfile}
                platform={state.platform}
                checkIns={state.checkIns}
                kickSessions={state.kickSessions}
                trackerData={state.trackerData}
                hiddenTrackerIds={state.hiddenTrackerIds}
                doctorPhone={state.doctorPhone}
                journalSafetyGateEnabled={state.journalSafetyGateEnabled}
                onSaveCheckIn={handleSaveCheckIn}
                onUpdateTrackerData={handleUpdateTrackerData}
                onToggleHiddenTracker={handleToggleHiddenTracker}
                onAddDoctorQuestion={handleAddDoctorQuestion}
                onLoadSampleHistory={handleLoadSampleHistory}
                onOpenKickCounter={() => setKickCounterOpen(true)}
                onOpenDoctorSummary={() => {
                  setDoctorSummaryOpen(true);
                  setActiveTab('you');
                }}
              />
            )}

            {activeTab === 'explore' && (
              <ExploreTab
                profile={currentProfile}
                todayCheckIn={todayEntry}
                savedIds={state.savedIds}
                onDevicePersonalization={state.onDevicePersonalization}
                onToggleSave={(id) => toggleInList('savedIds', id)}
                onOpenRecipe={(id) => setActiveRecipeId(id)}
                onOpenArticle={(id) => setActiveArticleId(id)}
                onOpenReel={(id, filter = 'all', stageOnly = true) =>
                  openReelViewer(id, filter, stageOnly)
                }
              />
            )}

            {activeTab === 'programs' && (
              <ProgramsTab
                profile={currentProfile}
                platform={state.platform}
                todayCheckIn={todayEntry}
                checkIns={state.checkIns}
                enrolledProgramIds={state.enrolledProgramIds}
                enrollments={state.enrollments}
                focusedProgramId={focusedProgramId}
                onClearFocusedProgram={() => setFocusedProgramId(null)}
                onEnroll={handleEnrollProgram}
                onUnenroll={handleUnenrollProgram}
                onToggleTimelineStep={handleToggleTimelineStep}
              />
            )}

            {activeTab === 'you' && (
              <YouTab
                profile={currentProfile}
                checkIns={state.checkIns}
                savedIds={state.savedIds}
                enrolledProgramIds={state.enrolledProgramIds}
                enrollments={state.enrollments}
                kickSessions={state.kickSessions}
                trackerData={state.trackerData}
                hiddenTrackerIds={state.hiddenTrackerIds}
                doctorQuestions={state.doctorQuestions}
                doctorPhone={state.doctorPhone}
                reminderTime={state.reminderTime}
                smartReminderEnabled={state.smartReminderEnabled}
                reminderBandit={state.reminderBandit}
                journalSafetyGateEnabled={state.journalSafetyGateEnabled}
                onDevicePersonalization={state.onDevicePersonalization}
                doctorSummaryOpenExternal={doctorSummaryOpen}
                onCloseDoctorSummaryExternal={() => setDoctorSummaryOpen(false)}
                onTogglePersonalization={() =>
                  setState((prev) => ({
                    ...prev,
                    onDevicePersonalization: !prev.onDevicePersonalization,
                  }))
                }
                onToggleSmartReminder={() =>
                  setState((prev) => ({
                    ...prev,
                    smartReminderEnabled: !prev.smartReminderEnabled,
                  }))
                }
                onToggleJournalSafetyGate={() =>
                  setState((prev) => ({
                    ...prev,
                    journalSafetyGateEnabled: !prev.journalSafetyGateEnabled,
                  }))
                }
                onToggleSave={(id) => toggleInList('savedIds', id)}
                onChangeDoctorPhone={(doctorPhone) =>
                  setState((prev) => ({ ...prev, doctorPhone }))
                }
                onSelectManualReminderTime={(reminderTime) =>
                  setState((prev) => ({
                    ...prev,
                    reminderTime,
                    smartReminderEnabled: false,
                  }))
                }
                onBanditFeedback={handleBanditFeedback}
                onResumeReminders={() =>
                  setState((prev) => ({
                    ...prev,
                    reminderBandit: {
                      ...prev.reminderBandit,
                      consecutiveIgnores: 0,
                      pausedByFatigue: false,
                    },
                  }))
                }
                onAddDoctorQuestion={handleAddDoctorQuestion}
                onRemoveDoctorQuestion={(idx) =>
                  setState((prev) => ({
                    ...prev,
                    doctorQuestions: prev.doctorQuestions.filter((_, i) => i !== idx),
                  }))
                }
                onLoadSampleHistory={handleLoadSampleHistory}
                onRemoveSampleHistory={handleRemoveSampleHistory}
                onUnenrollProgram={handleUnenrollProgram}
                onManageProgram={(programId) => {
                  setFocusedProgramId(programId);
                  setActiveTab('programs');
                }}
                onEditOnboarding={() =>
                  setState((prev) => ({ ...prev, phase: 'onboarding' }))
                }
                onOpenRecipe={(id) => setActiveRecipeId(id)}
                onOpenArticle={(id) => setActiveArticleId(id)}
                onOpenReel={(id) => openReelViewer(id, 'all', false)}
                onOpenPrograms={() => setActiveTab('programs')}
                onClearHistory={() =>
                  setState((prev) => ({ ...prev, checkIns: {} }))
                }
                onSignOut={() => {
                  closeAllOverlays();
                  setPendingPhone('+91 98765 43210');
                  window.localStorage.removeItem(STORAGE_KEY);
                  setState({ ...DEFAULT_STATE, platform: state.platform });
                  setActiveTab('today');
                }}
              />
            )}
            </div>
          </main>
          </div>

          {/* Interactive animated thumb-zone bottom tab bar (66px) */}
          <nav
            aria-label="Primary app navigation"
            className="relative shrink-0 h-[66px] pb-safe bg-white/94 backdrop-blur-md border-t border-[#EAE0EE] shadow-[0_-8px_24px_-20px_rgba(45,38,48,0.35)] grid grid-cols-5 items-center z-20"
          >
            {/* Sliding active top indicator bar */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 w-1/5 flex justify-center transition-transform duration-300"
              style={{
                transform: `translate3d(${Math.max(0, navItems.findIndex((n) => n.id === activeTab)) * 100}%, 0, 0)`,
                transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <span
                className={`h-[3px] w-7 rounded-b-full bg-[#6E4378] transition-opacity duration-200 ${
                  activeTab === 'programs' ? 'opacity-0' : 'opacity-100'
                }`}
              />
            </div>

            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              const isCenter = item.id === 'programs';
              if (isCenter) {
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleTabPress(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className="group min-h-[52px] flex flex-col items-center justify-center gap-0.5 cursor-pointer active:scale-90 transition-transform duration-150"
                  >
                    <span
                      className={`relative -mt-3 w-11 h-11 rounded-full flex items-center justify-center border-2 border-white transition-all duration-300 ${
                        active
                          ? 'bg-[#6E4378] text-white shadow-[0_8px_20px_-6px_rgba(110,67,120,0.65)] ring-4 ring-[#6E4378]/14 -translate-y-0.5'
                          : 'bg-[#F1E8F5] text-[#5A3563] shadow-[0_6px_16px_-8px_rgba(74,43,82,0.45)] group-hover:bg-[#E7DAEE]'
                      }`}
                    >
                      <span
                        key={active ? 'center-active' : 'center-idle'}
                        className={active ? 'animate-nav-pop inline-flex' : 'inline-flex'}
                      >
                        <Icon className="w-[19px] h-[19px]" />
                      </span>
                      {state.enrolledProgramIds.length > 0 && (
                        <span
                          aria-hidden="true"
                          className="absolute top-0.5 right-0.5 w-2.5 h-2.5 rounded-full bg-[#446B5C] ring-2 ring-white"
                        />
                      )}
                    </span>
                    <span
                      className={`text-[10px] leading-none transition-colors duration-200 ${
                        active ? 'font-semibold text-[#4A2B52]' : 'font-medium text-[#6E4378]'
                      }`}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              }
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabPress(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className="group min-h-[48px] flex flex-col items-center justify-center gap-0.5 cursor-pointer active:scale-90 transition-transform duration-150"
                >
                  <span
                    className={`flex items-center justify-center transition-all duration-200 ${
                      state.platform === 'android'
                        ? `px-3 py-1 rounded-full ${
                            active
                              ? 'bg-[#EFE5F4] text-[#4A2B52]'
                              : 'text-[#7D7184] group-hover:bg-[#F7F2F9] group-hover:text-[#5A3563]'
                          }`
                        : `py-0.5 ${
                            active
                              ? 'text-[#6E4378]'
                              : 'text-[#8C8093] group-hover:text-[#5A3563]'
                          }`
                    }`}
                  >
                    <span
                      key={active ? `${item.id}-active` : `${item.id}-idle`}
                      className={active ? 'animate-nav-pop inline-flex' : 'inline-flex'}
                    >
                      <Icon className="w-[19px] h-[19px]" />
                    </span>
                  </span>
                  <span
                    className={`text-[10px] leading-none transition-all duration-200 ${
                      active
                        ? 'font-semibold text-[#4A2B52]'
                        : 'font-medium text-[#7D7184] group-hover:text-[#5A3563]'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Detail bottom sheets */}
          {activeRecipe && (
            <RecipeDetailSheet
              recipe={activeRecipe}
              saved={state.savedIds.includes(activeRecipe.id)}
              onToggleSave={() => toggleInList('savedIds', activeRecipe.id)}
              onClose={() => setActiveRecipeId(null)}
            />
          )}

          {activeArticle && (
            <ArticleReaderSheet
              article={activeArticle}
              saved={state.savedIds.includes(activeArticle.id)}
              onToggleSave={() => toggleInList('savedIds', activeArticle.id)}
              onClose={() => setActiveArticleId(null)}
            />
          )}

          {/* Full-screen unified infinite vertical Reels viewer */}
          {activeReelId && (
            <InfiniteReelsViewer
              initialItemId={activeReelId}
              initialFilter={activeReelFilter}
              initialStageOnly={activeReelStageOnly}
              items={unifiedFeed}
              currentStage={currentProfile.stage}
              likedReelIds={state.likedReelIds}
              savedIds={state.savedIds}
              onClose={() => setActiveReelId(null)}
              onToggleLike={(id) => toggleInList('likedReelIds', id)}
              onToggleSave={(id) => toggleInList('savedIds', id)}
              onOpenProgram={(programId) => {
                setActiveReelId(null);
                setFocusedProgramId(programId);
                setActiveTab('programs');
              }}
              onOpenRecipeDetail={(recipeId) => setActiveRecipeId(recipeId)}
              onOpenArticleDetail={(articleId) => setActiveArticleId(articleId)}
            />
          )}

          {/* Guided Breath & Posture Studio Sheet */}
          {breathStudioOpen && (
            <BreathStudioSheet
              stage={currentProfile.stage}
              onClose={() => setBreathStudioOpen(false)}
            />
          )}

          {/* Stage / Week Guide Sheet */}
          {stageGuideOpen && (
            <StageGuideSheet
              profile={currentProfile}
              doctorQuestions={state.doctorQuestions}
              onAddDoctorQuestion={handleAddDoctorQuestion}
              onClose={() => setStageGuideOpen(false)}
            />
          )}

          {/* Late-Pregnancy Kick Session Counter Sheet */}
          {kickCounterOpen && (
            <KickCounterSheet
              sessions={state.kickSessions}
              doctorPhone={state.doctorPhone}
              onSaveSession={handleSaveKickSession}
              onClose={() => setKickCounterOpen(false)}
            />
          )}

          {/* Stage Switch Prompt when earlier-stage programs exist */}
          {archivePromptStage && (
            <div className="absolute inset-0 z-[70] bg-black/45 backdrop-blur-[2px] flex items-end animate-fade-in">
              <div className="w-full bg-white rounded-t-[28px] p-5 pb-7 animate-sheet-up space-y-4">
                <div className="w-10 h-1 bg-[#DED4E3] rounded-full mx-auto -mt-1" />
                <div className="space-y-1.5">
                  <p className="text-[12px] font-medium text-[#6E4378]">
                    Stage updated to {config.stageMeta[archivePromptStage].shortLabel}
                  </p>
                  <h2 className="font-serif text-[21px] text-[#2D2630]">
                    Archive earlier-stage plans?
                  </h2>
                  <p className="text-[13.5px] leading-[1.55] text-[#5F5466]">
                    You have active demo enrollments from a different stage. Remove them so your active plans match {config.stageMeta[archivePromptStage].label}?
                  </p>
                </div>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => handleArchiveOffStagePlans(archivePromptStage)}
                    className="w-full min-h-[48px] rounded-full bg-[#6E4378] hover:bg-[#5A3563] text-white text-[14.5px] font-medium cursor-pointer"
                  >
                    Remove earlier-stage plans
                  </button>
                  <button
                    type="button"
                    onClick={() => setArchivePromptStage(null)}
                    className="w-full min-h-[42px] text-[13px] font-medium text-[#6B5F72] hover:text-[#2D2630] cursor-pointer"
                  >
                    Keep them in You → My active programs
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Portal mount for tab-owned bottom sheets pinned inside phone viewport */}
          <div ref={setSheetHost} className="pointer-events-none absolute inset-0 z-50 [&>*]:pointer-events-auto" />
        </>
      )}
      </div>
    </SheetPortalProvider>
  );

  if (adminMode) {
    return <AdminConsole onExit={() => navigateAdmin(false)} />;
  }

  return (
    <div className="min-h-dvh bg-[#F6F2F7] text-[#2D2630] flex flex-col">
      {/* Desktop: Clean 3-zone top bar + balanced two-column MVP companion */}
      <div className="flex flex-col min-h-dvh">
        <header className="hidden lg:flex h-16 px-8 border-b border-[#E8DFEC] bg-white/80 backdrop-blur-sm items-center justify-between gap-8 shrink-0">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              handleResetFlow();
            }}
            className="whitespace-nowrap shrink-0"
          >
            <BrandWordmark size="md" />
          </a>

          <nav className="flex items-center gap-7 text-[14px] font-medium text-[#5F5466]">
            <button
              type="button"
              onClick={() => jumpTo('intro')}
              className={`whitespace-nowrap shrink-0 hover:text-[#2D2630] transition-colors cursor-pointer ${
                state.phase === 'intro' ? 'text-[#6E4378]' : ''
              }`}
            >
              Tour
            </button>
            <button
              type="button"
              onClick={() => jumpTo('login')}
              className={`whitespace-nowrap shrink-0 hover:text-[#2D2630] transition-colors cursor-pointer ${
                state.phase === 'login' ? 'text-[#6E4378]' : ''
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => jumpTo('onboarding')}
              className={`whitespace-nowrap shrink-0 hover:text-[#2D2630] transition-colors cursor-pointer ${
                state.phase === 'onboarding' ? 'text-[#6E4378]' : ''
              }`}
            >
              Onboarding
            </button>
            <button
              type="button"
              onClick={() => jumpTo('checkin')}
              className={`whitespace-nowrap shrink-0 hover:text-[#2D2630] transition-colors cursor-pointer ${
                state.phase === 'app' && !activeReelId ? 'text-[#6E4378]' : ''
              }`}
            >
              Check-in
            </button>
            <button
              type="button"
              onClick={() => jumpTo('reels')}
              className={`whitespace-nowrap shrink-0 hover:text-[#2D2630] transition-colors cursor-pointer ${
                activeReelId ? 'text-[#6E4378]' : ''
              }`}
            >
              Reels
            </button>
          </nav>

          <button
            type="button"
            onClick={handleResetFlow}
            className="px-4 py-2 text-[13px] font-medium text-white bg-[#6E4378] hover:bg-[#5A3563] rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Reset flow
          </button>
        </header>

        <main className="flex-1 max-w-[1160px] w-full mx-auto lg:px-8 lg:py-10 lg:grid lg:grid-cols-12 lg:gap-12 lg:items-center">
          {/* Left editorial companion */}
          <div className="hidden lg:block col-span-6 space-y-8">
            <div className="space-y-4">
              <p className="text-[12.5px] font-medium text-[#6E4378]">
                Interactive Mobile MVP · Android & iOS
              </p>
              <h1 className="font-serif text-[clamp(2.4rem,3.6vw,3.35rem)] leading-[1.1] tracking-[-0.02em] text-[#2D2630] [text-wrap:balance]">
                Complete motherhood{' '}
                <span className="italic text-[#6E4378]">support.</span>
              </h1>
              <p className="text-[16px] leading-[1.65] text-[#5F5466] max-w-[46ch]">
                A focused MVP for couples trying to conceive, expectant mothers, and new moms: 3-screen feature tour, phone OTP login, stage-aware onboarding, daily check-ins, recipes, articles, infinite vertical video reels, and seven GST-transparent programs.
              </p>
            </div>

            {/* Platform style toggle (Android M3 vs iOS Cupertino) */}
            <div className="space-y-2.5">
              <p className="text-[12.5px] font-medium text-[#6B5F72]">
                Preview platform controls
              </p>
              <div className="inline-flex p-1 bg-[#EAE2EE] rounded-xl">
                <button
                  type="button"
                  onClick={() => setPlatform('android')}
                  className={`px-5 py-2 text-[13px] font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    state.platform === 'android'
                      ? 'bg-white text-[#2D2630]'
                      : 'text-[#6B5F72] hover:text-[#2D2630]'
                  }`}
                >
                  Android (Material 3)
                </button>
                <button
                  type="button"
                  onClick={() => setPlatform('ios')}
                  className={`px-5 py-2 text-[13px] font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    state.platform === 'ios'
                      ? 'bg-white text-[#2D2630]'
                      : 'text-[#6B5F72] hover:text-[#2D2630]'
                  }`}
                >
                  iOS (Cupertino)
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => navigateAdmin(true)}
                  className="text-[13px] font-medium text-[#6E4378] hover:underline cursor-pointer"
                >
                  Open /admin console →
                </button>
                <button
                  type="button"
                  onClick={handlePreviewNewUser}
                  className="text-[13px] font-medium text-[#5F5466] hover:text-[#2D2630] hover:underline cursor-pointer"
                >
                  Preview new user (no courses)
                </button>
              </div>
            </div>

            {/* Extracted eazyPregnancy brand tokens */}
            <div className="pt-6 border-t border-[#E6DCEB] grid grid-cols-2 gap-6">
              <div className="space-y-2.5">
                <p className="text-[12.5px] font-medium text-[#2D2630]">
                  Brand palette
                </p>
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-7 h-7 rounded-full bg-[#6E4378] border border-black/5"
                    title="Primary Plum #6E4378"
                  />
                  <span
                    className="w-7 h-7 rounded-full bg-[#F6F2F7] border border-[#DDD2E3]"
                    title="Lavender Mist #F6F2F7"
                  />
                  <span
                    className="w-7 h-7 rounded-full bg-[#915270] border border-black/5"
                    title="Fertility Rose #915270"
                  />
                  <span
                    className="w-7 h-7 rounded-full bg-[#446B5C] border border-black/5"
                    title="Postpartum Sage #446B5C"
                  />
                </div>
                <p className="text-[12px] text-[#7D7184]">
                  Lora serif · DM Sans UI
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-[12.5px] font-medium text-[#2D2630]">
                  On-device wellness engine
                </p>
                <p className="text-[12.5px] leading-[1.55] text-[#6B5F72]">
                  Ranks recipes, reads, reels, and daily notes locally with zero diagnosis or outcome claims.
                </p>
              </div>
            </div>

            {/* Subtle 3D visual showcase row */}
            <div className="grid grid-cols-3 gap-3 max-w-[440px]">
              <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-[#E5DBE9] bg-white">
                <img
                  src={ASSETS_3D.stages}
                  alt="3D three stages ceramic sculpture"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-[#E5DBE9] bg-white">
                <img
                  src={ASSETS_3D.checkins}
                  alt="3D daily check-in objects"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-[#E5DBE9] bg-white">
                <img
                  src={ASSETS_3D.recipeBowl}
                  alt="3D Indian nourishment khichdi bowl"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Right interactive mobile viewport (full-screen on mobile) */}
          <div className="fixed inset-0 lg:static lg:col-span-6 lg:flex lg:justify-center">
            <div
              className={`w-full h-full lg:w-[392px] lg:h-[780px] lg:max-h-[calc(100dvh-132px)] bg-white lg:border lg:border-[#DED4E4] lg:shadow-[0_24px_64px_-24px_rgba(74,43,82,0.28)] overflow-hidden transition-all duration-200 ${
                state.platform === 'ios' ? 'lg:rounded-[44px]' : 'lg:rounded-[32px]'
              }`}
            >
              {mobileScreen}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AdminConfigProvider>
      <EazyPregnancyApp />
    </AdminConfigProvider>
  );
}
