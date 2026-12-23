import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Check,
  ClipboardList,
  Download,
  FileText,
  Layers,
  LayoutDashboard,
  Lock,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import {
  getGstQuoteWithRate,
  useAdminConfig,
  type AdminArticleItem,
  type AdminProgramItem,
  type AdminRecipeItem,
  type AdminReelItem,
} from '../data/adminConfig';
import { formatInr } from '../data/content';
import { BrandWordmark } from './BrandArt';
import type { RedFlagRule, Stage } from '../types';

type AdminSection =
  | 'overview'
  | 'programs'
  | 'content'
  | 'trackers'
  | 'stages'
  | 'safety';

const NAV_ITEMS: Array<{
  id: AdminSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'programs', label: 'Programs & pricing', icon: Layers },
  { id: 'content', label: 'Explore content', icon: BookOpen },
  { id: 'trackers', label: 'Trackers & lists', icon: ClipboardList },
  { id: 'stages', label: 'Stages & weeks', icon: FileText },
  { id: 'safety', label: 'Safety & support', icon: ShieldAlert },
];

const STAGES: Array<{ id: Stage; label: string }> = [
  { id: 'ttc', label: 'Fertility' },
  { id: 'pregnant', label: 'Prenatal' },
  { id: 'postpartum', label: 'Postpartum' },
];

function splitLines(raw: string): string[] {
  return raw
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
}

function toggleStage(list: Stage[], stage: Stage): Stage[] {
  if (list.includes(stage)) {
    return list.length > 1 ? list.filter((s) => s !== stage) : list;
  }
  return [...list, stage];
}

export function AdminConsole({ onExit }: { onExit: () => void }) {
  const { config, updateConfig, resetConfig, importConfigJson, exportConfigJson } =
    useAdminConfig();

  const [section, setSection] = useState<AdminSection>('overview');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [safetyUnlocked, setSafetyUnlocked] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Programs filters & editor
  const [progSearch, setProgSearch] = useState('');
  const [progStageFilter, setProgStageFilter] = useState<'all' | Stage>('all');
  const [editingProgramId, setEditingProgramId] = useState<string | null>(null);

  // Content filters & editor
  const [contentKind, setContentKind] = useState<'recipes' | 'articles' | 'reels'>('recipes');
  const [contentSearch, setContentSearch] = useState('');
  const [contentStageFilter, setContentStageFilter] = useState<'all' | Stage>('all');
  const [editingContentId, setEditingContentId] = useState<string | null>(null);

  // Stages & Safety tabs
  const [activeStageEdit, setActiveStageEdit] = useState<Stage>('pregnant');
  const [newBagLabel, setNewBagLabel] = useState('');
  const [newBagGroup, setNewBagGroup] = useState<'Mom' | 'Baby' | 'Documents'>('Mom');

  const flash = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => setStatusNotice((cur) => (cur === msg ? null : cur)), 2400);
  };

  const handleExport = () => {
    const json = exportConfigJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eazypregnancy-admin-config-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    flash('Exported config JSON');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importConfigJson(text);
    flash(res.ok ? 'Imported config JSON' : `Import failed: ${res.error}`);
    e.target.value = '';
  };

  // Filtered lists
  const filteredPrograms = useMemo(() => {
    const q = progSearch.trim().toLowerCase();
    return config.programs.filter((p) => {
      if (progStageFilter !== 'all' && !p.stages.includes(progStageFilter)) return false;
      if (q && !`${p.title} ${p.shortTitle} ${p.guideRole}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [config.programs, progSearch, progStageFilter]);

  const activeContentList = useMemo(() => {
    const q = contentSearch.trim().toLowerCase();
    const source =
      contentKind === 'recipes'
        ? config.recipes
        : contentKind === 'articles'
          ? config.articles
          : config.reels;
    return source.filter((item) => {
      if (contentStageFilter !== 'all' && !item.stages.includes(contentStageFilter)) return false;
      if (q && !item.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [config.recipes, config.articles, config.reels, contentKind, contentSearch, contentStageFilter]);

  const editingProgram = editingProgramId
    ? config.programs.find((p) => p.id === editingProgramId) || null
    : null;

  const editingRecipe =
    contentKind === 'recipes' && editingContentId
      ? config.recipes.find((r) => r.id === editingContentId) || null
      : null;
  const editingArticle =
    contentKind === 'articles' && editingContentId
      ? config.articles.find((a) => a.id === editingContentId) || null
      : null;
  const editingReel =
    contentKind === 'reels' && editingContentId
      ? config.reels.find((v) => v.id === editingContentId) || null
      : null;

  const activeSectionLabel = NAV_ITEMS.find((n) => n.id === section)?.label || 'Overview';

  const stats = useMemo(() => {
    const activePrograms = config.programs.filter((p) => p.status === 'active').length;
    const totalPublished =
      config.recipes.filter((r) => r.status === 'published').length +
      config.articles.filter((a) => a.status === 'published').length +
      config.reels.filter((v) => v.status === 'published').length;
    const totalDraft =
      config.recipes.filter((r) => r.status === 'draft').length +
      config.articles.filter((a) => a.status === 'draft').length +
      config.reels.filter((v) => v.status === 'draft').length;
    const enabledTrackers = config.trackers.filter((t) => t.enabled).length;
    return { activePrograms, totalPublished, totalDraft, enabledTrackers };
  }, [config]);

  const addNewProgram = () => {
    const id = `prog-custom-${Date.now().toString(36)}`;
    const nextProg: AdminProgramItem = {
      id,
      title: 'New Wellness Program',
      shortTitle: 'New Program',
      stages: ['pregnant'],
      billingLabel: 'per month',
      basePriceInr: 1499,
      durationText: '4 weeks',
      audience: 'Expectant mothers seeking structured weekly guidance',
      summary: 'Calm, stage-specific guidance designed alongside your OB-GYN.',
      includes: ['Weekly guided group session', 'Practical Indian wellness notes'],
      weeklyRhythm: [{ day: 'Mon · Wed', focus: 'Gentle practice & check-in' }],
      timeline: [
        {
          id: `${id}-step-1`,
          dayLabel: 'Day 1',
          phase: 'Start',
          title: 'Welcome intake & routine setup',
          description: 'Share stage preferences and set your comfortable daily rhythm.',
        },
      ],
      safetyLine: 'Wellness support only — not a substitute for clinical care.',
      palette: 'plum',
      tags: ['wellness'],
      status: 'paused',
      guideRole: 'Wellness Guide',
    };
    updateConfig('Programs', `Created program "${nextProg.title}"`, (prev) => ({
      ...prev,
      programs: [nextProg, ...prev.programs],
    }));
    setEditingProgramId(id);
    flash('Added draft program');
  };

  const addNewContentItem = () => {
    const id = `${contentKind === 'recipes' ? 'rec' : contentKind === 'articles' ? 'art' : 'reel'}-${Date.now().toString(36)}`;
    if (contentKind === 'recipes') {
      const item: AdminRecipeItem = {
        id,
        title: 'New Kitchen Recipe',
        stages: ['pregnant'],
        prepTime: '20 min',
        serving: '1 bowl',
        mealType: 'Lunch',
        summary: 'Warm, gentle everyday Indian meal.',
        whyItHelps: 'Comforting and easy to digest.',
        nutrition: ['Plant protein', 'Warm spices'],
        ingredients: ['1/2 cup moong dal', '2 cups water'],
        steps: ['Rinse gently and simmer until soft.'],
        safetyNote: 'Adjust seasoning for individual tolerance or doctor advice.',
        palette: 'sage',
        artKind: 'khichdi',
        tags: ['gentle'],
        status: 'draft',
      };
      updateConfig('Content', `Created draft recipe "${item.title}"`, (prev) => ({
        ...prev,
        recipes: [item, ...prev.recipes],
      }));
    } else if (contentKind === 'articles') {
      const item: AdminArticleItem = {
        id,
        title: 'New Editorial Guide',
        stages: ['pregnant'],
        category: 'Daily Care',
        readTime: '3 min read',
        authorLabel: 'Editorial Review Team',
        summary: 'Calm, practical read reviewed for everyday safety.',
        takeaways: ['Take one steady step at a time.'],
        paragraphs: ['Add clear, non-diagnostic editorial guidance here.'],
        safetyNote: 'Always follow your doctor’s advice for medical concerns.',
        palette: 'plum',
        artKind: 'moon',
        tags: ['care'],
        status: 'draft',
      };
      updateConfig('Content', `Created draft article "${item.title}"`, (prev) => ({
        ...prev,
        articles: [item, ...prev.articles],
      }));
    } else {
      const item: AdminReelItem = {
        id,
        title: 'New Guided Reel',
        stages: ['pregnant'],
        category: 'Calm & Breath',
        durationSec: 45,
        guideName: 'Care Guide',
        guideRole: 'Wellness Guide',
        description: 'Short, calm guided cue card for daily pauses.',
        cueSteps: ['Sit comfortably and soften your shoulders.'],
        relatedProgramId: config.programs[0]?.id || 'prog-prenatal',
        palette: 'plum',
        sceneKind: 'breath',
        toneFreqHz: 220,
        tags: ['calm'],
        status: 'draft',
      };
      updateConfig('Content', `Created draft reel "${item.title}"`, (prev) => ({
        ...prev,
        reels: [item, ...prev.reels],
      }));
    }
    setEditingContentId(id);
    flash('Added draft item');
  };

  return (
    <div className="min-h-dvh bg-[#F7F4F9] text-[#2D2630] flex flex-col lg:flex-row">
      {/* Hidden file input for JSON import */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json"
        className="hidden"
        onChange={handleImportFile}
      />

      {/* Left Sidebar (Desktop 252px) */}
      <aside className="lg:w-[252px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-[#E6DCEB] flex flex-col">
        <div className="h-16 px-5 border-b border-[#EFE7F3] flex items-center justify-between lg:justify-start">
          <BrandWordmark size="sm" />
          <button
            type="button"
            onClick={onExit}
            className="lg:hidden min-h-[38px] px-3 rounded-lg border border-[#E6DCEB] text-[12.5px] font-medium text-[#4F4554] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>App</span>
          </button>
        </div>

        <nav
          aria-label="Admin sections"
          className="flex lg:flex-col gap-1 p-3 overflow-x-auto no-scrollbar lg:flex-1"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`min-h-[40px] px-3 rounded-lg text-[13.5px] font-medium inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#F3EDF5] text-[#4A2B52]'
                    : 'text-[#5F5466] hover:bg-[#FAF7FB] hover:text-[#2D2630]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:block p-4 border-t border-[#EFE7F3] space-y-2 text-[12px] text-[#6B5F72]">
          <p className="font-medium text-[#2D2630]">Local config preview</p>
          <p className="leading-[1.45]">
            Edits apply live in this browser. Firestore RBAC rules and schema are ready in{' '}
            <span className="font-mono text-[11px] text-[#4A2B52]">firestore.rules</span>.
          </p>
          <button
            type="button"
            onClick={onExit}
            className="w-full min-h-[38px] mt-1 rounded-lg border border-[#E6DCEB] text-[12.5px] font-medium text-[#2D2630] hover:bg-[#FAF7FB] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to mobile app</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Breadcrumb Bar */}
        <header className="h-16 px-4 lg:px-8 bg-white border-b border-[#E6DCEB] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2 text-[13.5px] min-w-0">
            <span className="text-[#7D7184] whitespace-nowrap">Admin</span>
            <span className="text-[#C7B9CE]" aria-hidden="true">/</span>
            <h1 className="font-semibold text-[#2D2630] truncate">{activeSectionLabel}</h1>
            {statusNotice && (
              <span className="ml-3 text-[12px] font-medium text-[#446B5C] whitespace-nowrap hidden sm:inline">
                · {statusNotice}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExport}
              className="min-h-[38px] px-3.5 rounded-lg border border-[#E6DCEB] bg-white hover:bg-[#FAF7FB] text-[13px] font-medium text-[#2D2630] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[38px] px-3.5 rounded-lg bg-[#6E4378] hover:bg-[#5A3563] text-[13px] font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import</span>
            </button>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 p-4 lg:p-8 max-w-[1200px] w-full space-y-6">
          {/* OVERVIEW */}
          {section === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#E6DCEB] rounded-xl p-4 space-y-1">
                  <p className="text-[12.5px] text-[#6B5F72]">Active programs</p>
                  <p className="text-[28px] font-semibold text-[#2D2630] tabular-nums leading-tight">
                    {stats.activePrograms}
                    <span className="text-[14px] font-normal text-[#7D7184]">
                      {' '}/ {config.programs.length}
                    </span>
                  </p>
                </div>
                <div className="bg-white border border-[#E6DCEB] rounded-xl p-4 space-y-1">
                  <p className="text-[12.5px] text-[#6B5F72]">Published content</p>
                  <p className="text-[28px] font-semibold text-[#2D2630] tabular-nums leading-tight">
                    {stats.totalPublished}
                    <span className="text-[14px] font-normal text-[#7D7184]">
                      {' '}· {stats.totalDraft} draft
                    </span>
                  </p>
                </div>
                <div className="bg-white border border-[#E6DCEB] rounded-xl p-4 space-y-1">
                  <p className="text-[12.5px] text-[#6B5F72]">Enabled trackers</p>
                  <p className="text-[28px] font-semibold text-[#2D2630] tabular-nums leading-tight">
                    {stats.enabledTrackers}
                    <span className="text-[14px] font-normal text-[#7D7184]">
                      {' '}/ {config.trackers.length}
                    </span>
                  </p>
                </div>
                <div className="bg-white border border-[#E6DCEB] rounded-xl p-4 space-y-1">
                  <p className="text-[12.5px] text-[#6B5F72]">GST rate</p>
                  <p className="text-[28px] font-semibold text-[#2D2630] tabular-nums leading-tight">
                    {Math.round(config.gstRate * 100)}%
                  </p>
                </div>
              </div>

              <div className="bg-white border border-[#E6DCEB] rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#EFE7F3] flex items-center justify-between">
                  <h2 className="text-[15px] font-semibold text-[#2D2630]">Stage coverage</h2>
                  <span className="text-[12px] text-[#7D7184] tabular-nums">
                    Updated {new Date(config.updatedAt).toLocaleDateString('en-IN')}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[13.5px]">
                    <thead>
                      <tr className="border-b border-[#EFE7F3] text-left text-[12px] text-[#6B5F72]">
                        <th className="py-2.5 px-5 font-medium">Stage</th>
                        <th className="py-2.5 px-4 font-medium text-right">Programs</th>
                        <th className="py-2.5 px-4 font-medium text-right">Recipes</th>
                        <th className="py-2.5 px-4 font-medium text-right">Articles</th>
                        <th className="py-2.5 px-4 font-medium text-right">Reels</th>
                        <th className="py-2.5 px-5 font-medium text-right">Trackers</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F3EDF5] tabular-nums">
                      {STAGES.map((st) => (
                        <tr key={st.id} className="hover:bg-[#FCFBFD]">
                          <td className="py-3 px-5 font-medium text-[#2D2630]">
                            {config.stageMeta[st.id].label}
                          </td>
                          <td className="py-3 px-4 text-right text-[#4F4554]">
                            {config.programs.filter((p) => p.status === 'active' && p.stages.includes(st.id)).length}
                          </td>
                          <td className="py-3 px-4 text-right text-[#4F4554]">
                            {config.recipes.filter((r) => r.status === 'published' && r.stages.includes(st.id)).length}
                          </td>
                          <td className="py-3 px-4 text-right text-[#4F4554]">
                            {config.articles.filter((a) => a.status === 'published' && a.stages.includes(st.id)).length}
                          </td>
                          <td className="py-3 px-4 text-right text-[#4F4554]">
                            {config.reels.filter((v) => v.status === 'published' && v.stages.includes(st.id)).length}
                          </td>
                          <td className="py-3 px-5 text-right text-[#4F4554]">
                            {config.trackers.filter((t) => t.enabled && t.stages.includes(st.id)).length}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Recent Change Log & Reset */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 bg-white border border-[#E6DCEB] rounded-xl overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[#EFE7F3] flex items-center justify-between">
                    <h2 className="text-[15px] font-semibold text-[#2D2630]">Change log</h2>
                    <span className="text-[12px] text-[#7D7184] tabular-nums">
                      {config.changeLog.length} recent
                    </span>
                  </div>
                  {config.changeLog.length === 0 ? (
                    <div className="p-6 text-[13.5px] text-[#7D7184]">
                      No edits yet. Any change made in `/admin` is recorded here with a timestamp.
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#F3EDF5] max-h-[260px] overflow-y-auto">
                      {config.changeLog.map((chg) => (
                        <li key={chg.id} className="px-5 py-3 flex items-center justify-between gap-4 text-[13px]">
                          <div className="min-w-0">
                            <span className="font-medium text-[#2D2630]">{chg.section}</span>
                            <span className="text-[#9A8FA1] mx-1.5">·</span>
                            <span className="text-[#5F5466]">{chg.summary}</span>
                          </div>
                          <span className="text-[12px] text-[#7D7184] tabular-nums shrink-0">
                            {new Date(chg.timestamp).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="bg-white border border-[#E6DCEB] rounded-xl p-5 space-y-3">
                  <h2 className="text-[15px] font-semibold text-[#2D2630]">
                    Reset configuration
                  </h2>
                  <p className="text-[13px] leading-[1.5] text-[#5F5466]">
                    Restore factory catalog, trackers, stage guides, and safety rules. Personal user check-ins stay untouched.
                  </p>
                  {confirmReset ? (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          resetConfig();
                          setConfirmReset(false);
                          setEditingProgramId(null);
                          setEditingContentId(null);
                          flash('Defaults restored');
                        }}
                        className="min-h-[38px] px-3.5 rounded-lg bg-[#8E2A3C] text-white text-[13px] font-medium cursor-pointer"
                      >
                        Confirm reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="min-h-[38px] px-3 text-[13px] text-[#5F5466] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="min-h-[38px] px-3.5 rounded-lg border border-[#E6DCEB] text-[13px] font-medium text-[#8E2A3C] hover:bg-[#FDF4F5] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset to defaults</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* PROGRAMS & PRICING */}
          {section === 'programs' && (
            <div className="space-y-5">
              {/* GST & Batch Slots Strip */}
              <div className="bg-white border border-[#E6DCEB] rounded-xl p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                <div className="md:col-span-3 space-y-1.5">
                  <label htmlFor="admin-gst-rate" className="text-[12.5px] font-medium text-[#4F4554]">
                    Global GST rate (%)
                  </label>
                  <input
                    id="admin-gst-rate"
                    type="number"
                    min={0}
                    max={50}
                    step={1}
                    value={Math.round(config.gstRate * 100)}
                    onChange={(e) => {
                      const pct = Math.max(0, Math.min(50, Number(e.target.value) || 0));
                      updateConfig('Pricing', `Updated GST rate to ${pct}%`, (prev) => ({
                        ...prev,
                        gstRate: pct / 100,
                      }));
                    }}
                    className="w-full min-h-[40px] px-3 rounded-lg border border-[#E6DCEB] text-[14px] tabular-nums focus:outline-none focus:border-[#6E4378]"
                  />
                </div>
                <div className="md:col-span-9 space-y-1.5">
                  <p className="text-[12.5px] font-medium text-[#4F4554]">Batch time slots</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {config.batchSlots.map((slot, idx) => (
                      <input
                        key={slot.id}
                        type="text"
                        value={slot.label}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateConfig('Programs', `Renamed batch slot "${slot.id}"`, (prev) => ({
                            ...prev,
                            batchSlots: prev.batchSlots.map((s, i) =>
                              i === idx ? { ...s, label: val } : s
                            ),
                          }));
                        }}
                        className="min-h-[40px] px-3 rounded-lg border border-[#E6DCEB] text-[13px] focus:outline-none focus:border-[#6E4378]"
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Filters & Add Button */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#8C8093] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={progSearch}
                      onChange={(e) => setProgSearch(e.target.value)}
                      placeholder="Search programs…"
                      className="min-h-[40px] pl-9 pr-3 w-[220px] rounded-lg border border-[#E6DCEB] bg-white text-[13px] focus:outline-none focus:border-[#6E4378]"
                    />
                  </div>
                  <div className="flex items-center gap-1 p-1 bg-[#EDE6F0] rounded-lg">
                    {(['all', 'ttc', 'pregnant', 'postpartum'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setProgStageFilter(st)}
                        className={`px-3 py-1.5 rounded-md text-[12px] font-medium whitespace-nowrap cursor-pointer ${
                          progStageFilter === st
                            ? 'bg-white text-[#2D2630]'
                            : 'text-[#5F5466]'
                        }`}
                      >
                        {st === 'all' ? 'All stages' : config.stageMeta[st].shortLabel}
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={addNewProgram}
                  className="min-h-[40px] px-3.5 rounded-lg bg-[#6E4378] hover:bg-[#5A3563] text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add program</span>
                </button>
              </div>

              {/* Programs Table */}
              <div className="bg-white border border-[#E6DCEB] rounded-xl overflow-x-auto">
                <table className="w-full text-[13.5px]">
                  <thead>
                    <tr className="border-b border-[#EFE7F3] text-left text-[12px] text-[#6B5F72]">
                      <th className="py-2.5 px-5 font-medium">Program</th>
                      <th className="py-2.5 px-4 font-medium">Stages</th>
                      <th className="py-2.5 px-4 font-medium">Status</th>
                      <th className="py-2.5 px-4 font-medium text-right">Base fee</th>
                      <th className="py-2.5 px-4 font-medium text-right">With GST</th>
                      <th className="py-2.5 px-5 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3EDF5] tabular-nums">
                    {filteredPrograms.map((prog) => {
                      const quote = getGstQuoteWithRate(prog.basePriceInr, config.gstRate);
                      return (
                        <tr
                          key={prog.id}
                          className={`hover:bg-[#FCFBFD] ${
                            editingProgramId === prog.id ? 'bg-[#F8F3FA]' : ''
                          }`}
                        >
                          <td className="py-3 px-5">
                            <p className="font-medium text-[#2D2630]">{prog.title}</p>
                            <p className="text-[12px] text-[#7D7184]">
                              {prog.guideRole} · {prog.billingLabel}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-[#4F4554]">
                            {prog.stages.map((s) => config.stageMeta[s].shortLabel).join(' · ')}
                          </td>
                          <td className="py-3 px-4">
                            <button
                              type="button"
                              onClick={() => {
                                const next = prog.status === 'active' ? 'paused' : 'active';
                                updateConfig('Programs', `${next === 'active' ? 'Activated' : 'Paused'} "${prog.title}"`, (prev) => ({
                                  ...prev,
                                  programs: prev.programs.map((p) =>
                                    p.id === prog.id ? { ...p, status: next } : p
                                  ),
                                }));
                              }}
                              className={`text-[12.5px] font-medium cursor-pointer hover:underline ${
                                prog.status === 'active' ? 'text-[#446B5C]' : 'text-[#8A5A19]'
                              }`}
                            >
                              {prog.status === 'active' ? 'Active' : 'Paused'}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-right text-[#4F4554]">
                            {formatInr(quote.base)}
                          </td>
                          <td className="py-3 px-4 text-right font-medium text-[#2D2630]">
                            {formatInr(quote.total)}
                          </td>
                          <td className="py-3 px-5 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setEditingProgramId(editingProgramId === prog.id ? null : prog.id)
                              }
                              className="text-[13px] font-medium text-[#6E4378] hover:underline cursor-pointer"
                            >
                              {editingProgramId === prog.id ? 'Close' : 'Edit'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Inline Program Editor */}
              {editingProgram && (
                <div className="bg-white border border-[#D8CAE0] rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="text-[16px] font-semibold text-[#2D2630]">
                      Editing: {editingProgram.title}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEditingProgramId(null)}
                      className="text-[13px] font-medium text-[#6B5F72] hover:text-[#2D2630] cursor-pointer"
                    >
                      Done
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <label className="space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                      <span>Program title</span>
                      <input
                        type="text"
                        value={editingProgram.title}
                        onChange={(e) => {
                          const title = e.target.value;
                          updateConfig('Programs', `Renamed program to "${title}"`, (prev) => ({
                            ...prev,
                            programs: prev.programs.map((p) =>
                              p.id === editingProgram.id ? { ...p, title } : p
                            ),
                          }));
                        }}
                        className="w-full min-h-[40px] px-3 rounded-lg border border-[#E6DCEB] text-[13.5px] font-normal"
                      />
                    </label>
                    <label className="space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                      <span>Guide role</span>
                      <input
                        type="text"
                        value={editingProgram.guideRole}
                        onChange={(e) => {
                          const guideRole = e.target.value;
                          updateConfig('Programs', `Updated guide role on "${editingProgram.shortTitle}"`, (prev) => ({
                            ...prev,
                            programs: prev.programs.map((p) =>
                              p.id === editingProgram.id ? { ...p, guideRole } : p
                            ),
                          }));
                        }}
                        className="w-full min-h-[40px] px-3 rounded-lg border border-[#E6DCEB] text-[13.5px] font-normal"
                      />
                    </label>
                    <label className="space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                      <span>Base price (INR)</span>
                      <input
                        type="number"
                        min={0}
                        step={50}
                        value={editingProgram.basePriceInr}
                        onChange={(e) => {
                          const basePriceInr = Math.max(0, Number(e.target.value) || 0);
                          updateConfig('Pricing', `Updated price for "${editingProgram.shortTitle}"`, (prev) => ({
                            ...prev,
                            programs: prev.programs.map((p) =>
                              p.id === editingProgram.id ? { ...p, basePriceInr } : p
                            ),
                          }));
                        }}
                        className="w-full min-h-[40px] px-3 rounded-lg border border-[#E6DCEB] text-[13.5px] font-normal tabular-nums"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <p className="text-[12.5px] font-medium text-[#4F4554]">Stage eligibility</p>
                      <div className="flex flex-wrap gap-2">
                        {STAGES.map((st) => {
                          const active = editingProgram.stages.includes(st.id);
                          return (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => {
                                const stages = toggleStage(editingProgram.stages, st.id);
                                updateConfig('Programs', `Updated stages for "${editingProgram.shortTitle}"`, (prev) => ({
                                  ...prev,
                                  programs: prev.programs.map((p) =>
                                    p.id === editingProgram.id ? { ...p, stages } : p
                                  ),
                                }));
                              }}
                              className={`min-h-[38px] px-3.5 rounded-lg text-[12.5px] font-medium inline-flex items-center gap-1.5 border cursor-pointer ${
                                active
                                  ? 'bg-[#6E4378] border-[#6E4378] text-white'
                                  : 'bg-white border-[#E6DCEB] text-[#5F5466]'
                              }`}
                            >
                              {active && <Check className="w-3.5 h-3.5" />}
                              <span>{st.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <label className="space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                      <span>Billing cadence</span>
                      <select
                        value={editingProgram.billingLabel}
                        onChange={(e) => {
                          const billingLabel = e.target.value as 'per month' | 'one-time';
                          updateConfig('Programs', `Changed billing on "${editingProgram.shortTitle}"`, (prev) => ({
                            ...prev,
                            programs: prev.programs.map((p) =>
                              p.id === editingProgram.id ? { ...p, billingLabel } : p
                            ),
                          }));
                        }}
                        className="w-full min-h-[40px] px-3 rounded-lg border border-[#E6DCEB] bg-white text-[13.5px] font-normal"
                      >
                        <option value="per month">per month</option>
                        <option value="one-time">one-time</option>
                      </select>
                    </label>
                  </div>

                  <label className="block space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                    <span>Summary</span>
                    <textarea
                      rows={2}
                      value={editingProgram.summary}
                      onChange={(e) => {
                        const summary = e.target.value;
                        updateConfig('Programs', `Edited summary for "${editingProgram.shortTitle}"`, (prev) => ({
                          ...prev,
                          programs: prev.programs.map((p) =>
                            p.id === editingProgram.id ? { ...p, summary } : p
                          ),
                        }));
                      }}
                      className="w-full p-3 rounded-lg border border-[#E6DCEB] text-[13.5px] font-normal"
                    />
                  </label>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <label className="block space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                      <span>Includes (one per line)</span>
                      <textarea
                        rows={3}
                        value={editingProgram.includes.join('\n')}
                        onChange={(e) => {
                          const includes = splitLines(e.target.value);
                          updateConfig('Programs', `Updated includes for "${editingProgram.shortTitle}"`, (prev) => ({
                            ...prev,
                            programs: prev.programs.map((p) =>
                              p.id === editingProgram.id ? { ...p, includes } : p
                            ),
                          }));
                        }}
                        className="w-full p-3 rounded-lg border border-[#E6DCEB] text-[13px] font-normal"
                      />
                    </label>
                    <label className="block space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                      <span>Safety line</span>
                      <textarea
                        rows={3}
                        value={editingProgram.safetyLine}
                        onChange={(e) => {
                          const safetyLine = e.target.value;
                          updateConfig('Programs', `Updated safety line for "${editingProgram.shortTitle}"`, (prev) => ({
                            ...prev,
                            programs: prev.programs.map((p) =>
                              p.id === editingProgram.id ? { ...p, safetyLine } : p
                            ),
                          }));
                        }}
                        className="w-full p-3 rounded-lg border border-[#E6DCEB] text-[13px] font-normal"
                      />
                    </label>
                  </div>

                  {/* Day-by-day Program Timeline & Checklist Designer */}
                  <div className="pt-4 border-t border-[#EFE7F3] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-[13.5px] font-semibold text-[#2D2630]">
                          Program timeline &amp; checklist ({(editingProgram.timeline || []).length} steps)
                        </h4>
                        <p className="text-[12px] text-[#6B5F72]">
                          Define what members should complete on each day. Visible in the app after payment.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const current = editingProgram.timeline || [];
                          const nextNum = current.length + 1;
                          const newStep = {
                            id: `${editingProgram.id}-t-${Date.now().toString(36)}`,
                            dayLabel: `Day ${nextNum}`,
                            phase: 'Routine',
                            title: 'New milestone task',
                            description: 'Short guidance on what to do today.',
                          };
                          updateConfig(
                            'Programs',
                            `Added timeline step to "${editingProgram.shortTitle}"`,
                            (prev) => ({
                              ...prev,
                              programs: prev.programs.map((p) =>
                                p.id === editingProgram.id
                                  ? { ...p, timeline: [...(p.timeline || []), newStep] }
                                  : p
                              ),
                            })
                          );
                        }}
                        className="min-h-[36px] px-3 rounded-lg bg-[#F3EDF5] hover:bg-[#E9DFEE] text-[#4A2B52] text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add day step</span>
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {(editingProgram.timeline || []).length === 0 ? (
                        <p className="text-[12.5px] text-[#7D7184] bg-[#FAF7FB] rounded-lg px-4 py-3 border border-dashed border-[#DFD4E5]">
                          No timeline steps yet. Click &ldquo;Add day step&rdquo; to design the checklist for enrolled members.
                        </p>
                      ) : (
                        (editingProgram.timeline || []).map((step, idx, arr) => {
                          const updateStep = (patch: Partial<typeof step>) => {
                            updateConfig(
                              'Programs',
                              `Updated timeline step "${step.dayLabel}" on "${editingProgram.shortTitle}"`,
                              (prev) => ({
                                ...prev,
                                programs: prev.programs.map((p) =>
                                  p.id === editingProgram.id
                                    ? {
                                        ...p,
                                        timeline: (p.timeline || []).map((s) =>
                                          s.id === step.id ? { ...s, ...patch } : s
                                        ),
                                      }
                                    : p
                                ),
                              })
                            );
                          };

                          const moveStep = (dir: -1 | 1) => {
                            const target = idx + dir;
                            if (target < 0 || target >= arr.length) return;
                            updateConfig(
                              'Programs',
                              `Reordered timeline on "${editingProgram.shortTitle}"`,
                              (prev) => ({
                                ...prev,
                                programs: prev.programs.map((p) => {
                                  if (p.id !== editingProgram.id) return p;
                                  const next = [...(p.timeline || [])];
                                  const [item] = next.splice(idx, 1);
                                  next.splice(target, 0, item);
                                  return { ...p, timeline: next };
                                }),
                              })
                            );
                          };

                          const removeStep = () => {
                            updateConfig(
                              'Programs',
                              `Removed timeline step "${step.dayLabel}" from "${editingProgram.shortTitle}"`,
                              (prev) => ({
                                ...prev,
                                programs: prev.programs.map((p) =>
                                  p.id === editingProgram.id
                                    ? {
                                        ...p,
                                        timeline: (p.timeline || []).filter((s) => s.id !== step.id),
                                      }
                                    : p
                                ),
                              })
                            );
                          };

                          return (
                            <div
                              key={step.id}
                              className="bg-[#FAF7FB] border border-[#E6DCEB] rounded-xl p-3 space-y-2"
                            >
                              <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
                                <input
                                  type="text"
                                  value={step.dayLabel}
                                  onChange={(e) => updateStep({ dayLabel: e.target.value })}
                                  placeholder="Day 1"
                                  aria-label="Day label"
                                  className="md:col-span-2 min-h-[36px] px-2.5 rounded-lg border border-[#DFD4E5] bg-white text-[12.5px] font-medium text-[#6E4378]"
                                />
                                <input
                                  type="text"
                                  value={step.phase || ''}
                                  onChange={(e) => updateStep({ phase: e.target.value })}
                                  placeholder="Phase (e.g. Start)"
                                  aria-label="Phase"
                                  className="md:col-span-2 min-h-[36px] px-2.5 rounded-lg border border-[#DFD4E5] bg-white text-[12.5px]"
                                />
                                <input
                                  type="text"
                                  value={step.title}
                                  onChange={(e) => updateStep({ title: e.target.value })}
                                  placeholder="Checklist task title"
                                  aria-label="Task title"
                                  className="md:col-span-6 min-h-[36px] px-2.5 rounded-lg border border-[#DFD4E5] bg-white text-[13px] font-medium text-[#2D2630]"
                                />
                                <div className="md:col-span-2 flex items-center justify-end gap-1">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => moveStep(-1)}
                                    aria-label="Move step up"
                                    className="w-8 h-8 rounded-lg border border-[#DFD4E5] bg-white flex items-center justify-center text-[#5F5466] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                                  >
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === arr.length - 1}
                                    onClick={() => moveStep(1)}
                                    aria-label="Move step down"
                                    className="w-8 h-8 rounded-lg border border-[#DFD4E5] bg-white flex items-center justify-center text-[#5F5466] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                                  >
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={removeStep}
                                    aria-label="Delete timeline step"
                                    className="w-8 h-8 rounded-lg border border-[#EBCED3] bg-white flex items-center justify-center text-[#8E2A3C] hover:bg-[#F9ECED] cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                              <input
                                type="text"
                                value={step.description}
                                onChange={(e) => updateStep({ description: e.target.value })}
                                placeholder="What the member should do on this day"
                                aria-label="Task description"
                                className="w-full min-h-[36px] px-2.5 rounded-lg border border-[#DFD4E5] bg-white text-[12.5px] text-[#4F4554]"
                              />
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* EXPLORE CONTENT */}
          {section === 'content' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 p-1 bg-[#EDE6F0] rounded-lg">
                    {(
                      [
                        { id: 'recipes', label: `Recipes (${config.recipes.length})` },
                        { id: 'articles', label: `Articles (${config.articles.length})` },
                        { id: 'reels', label: `Reels (${config.reels.length})` },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          setContentKind(tab.id);
                          setEditingContentId(null);
                        }}
                        className={`px-3 py-1.5 rounded-md text-[12.5px] font-medium whitespace-nowrap cursor-pointer ${
                          contentKind === tab.id
                            ? 'bg-white text-[#2D2630]'
                            : 'text-[#5F5466]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#8C8093] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={contentSearch}
                      onChange={(e) => setContentSearch(e.target.value)}
                      placeholder="Filter by title…"
                      className="min-h-[38px] pl-9 pr-3 w-[190px] rounded-lg border border-[#E6DCEB] bg-white text-[13px] focus:outline-none focus:border-[#6E4378]"
                    />
                  </div>
                  <select
                    value={contentStageFilter}
                    onChange={(e) => setContentStageFilter(e.target.value as 'all' | Stage)}
                    className="min-h-[38px] px-3 rounded-lg border border-[#E6DCEB] bg-white text-[13px]"
                  >
                    <option value="all">All stages</option>
                    {STAGES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {config.stageMeta[st.id].shortLabel}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={addNewContentItem}
                  className="min-h-[40px] px-3.5 rounded-lg bg-[#6E4378] hover:bg-[#5A3563] text-white text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add item</span>
                </button>
              </div>

              <div className="bg-white border border-[#E6DCEB] rounded-xl overflow-x-auto">
                <table className="w-full text-[13.5px]">
                  <thead>
                    <tr className="border-b border-[#EFE7F3] text-left text-[12px] text-[#6B5F72]">
                      <th className="py-2.5 px-5 font-medium">Title</th>
                      <th className="py-2.5 px-4 font-medium">Stages</th>
                      <th className="py-2.5 px-4 font-medium">Status</th>
                      <th className="py-2.5 px-4 font-medium">Reviewed</th>
                      <th className="py-2.5 px-5 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3EDF5]">
                    {activeContentList.map((item) => (
                      <tr key={item.id} className="hover:bg-[#FCFBFD]">
                        <td className="py-3 px-5 font-medium text-[#2D2630]">{item.title}</td>
                        <td className="py-3 px-4 text-[#4F4554]">
                          {item.stages.map((s) => config.stageMeta[s].shortLabel).join(' · ')}
                        </td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => {
                              const nextStatus = item.status === 'published' ? 'draft' : 'published';
                              updateConfig('Content', `Set "${item.title}" to ${nextStatus}`, (prev) => ({
                                ...prev,
                                [contentKind]: (prev[contentKind] as typeof activeContentList).map((it) =>
                                  it.id === item.id ? { ...it, status: nextStatus } : it
                                ),
                              }));
                            }}
                            className={`text-[12.5px] font-medium cursor-pointer hover:underline ${
                              item.status === 'published' ? 'text-[#446B5C]' : 'text-[#8A5A19]'
                            }`}
                          >
                            {item.status === 'published' ? 'Published' : 'Draft'}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-[12.5px] text-[#7D7184] tabular-nums">
                          {item.reviewedAt || '—'}
                        </td>
                        <td className="py-3 px-5 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingContentId(editingContentId === item.id ? null : item.id)
                            }
                            className="text-[13px] font-medium text-[#6E4378] hover:underline cursor-pointer"
                          >
                            {editingContentId === item.id ? 'Close' : 'Edit'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {(editingRecipe || editingArticle || editingReel) && (
                <div className="bg-white border border-[#D8CAE0] rounded-xl p-5 space-y-4">
                  {(() => {
                    const current = (editingRecipe || editingArticle || editingReel)!;
                    const patchCurrent = (patch: Record<string, unknown>, label: string) => {
                      updateConfig('Content', label, (prev) => ({
                        ...prev,
                        [contentKind]: (prev[contentKind] as Array<{ id: string }>).map((it) =>
                          it.id === current.id ? { ...it, ...patch } : it
                        ),
                      }));
                    };
                    return (
                      <>
                        <div className="flex items-center justify-between">
                          <h3 className="text-[16px] font-semibold text-[#2D2630]">
                            Editing: {current.title}
                          </h3>
                          <button
                            type="button"
                            onClick={() => setEditingContentId(null)}
                            className="text-[13px] font-medium text-[#6B5F72] cursor-pointer"
                          >
                            Done
                          </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <label className="md:col-span-2 space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                            <span>Title</span>
                            <input
                              type="text"
                              value={current.title}
                              onChange={(e) =>
                                patchCurrent({ title: e.target.value }, `Updated title "${e.target.value}"`)
                              }
                              className="w-full min-h-[40px] px-3 rounded-lg border border-[#E6DCEB] text-[13.5px] font-normal"
                            />
                          </label>
                          <label className="space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                            <span>Clinical review date</span>
                            <input
                              type="date"
                              value={current.reviewedAt || ''}
                              onChange={(e) =>
                                patchCurrent(
                                  { reviewedAt: e.target.value || undefined },
                                  `Updated review date for "${current.title}"`
                                )
                              }
                              className="w-full min-h-[40px] px-3 rounded-lg border border-[#E6DCEB] text-[13px] font-normal tabular-nums"
                            />
                          </label>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {STAGES.map((st) => {
                            const active = current.stages.includes(st.id);
                            return (
                              <button
                                key={st.id}
                                type="button"
                                onClick={() =>
                                  patchCurrent(
                                    { stages: toggleStage(current.stages, st.id) },
                                    `Updated stages for "${current.title}"`
                                  )
                                }
                                className={`min-h-[36px] px-3 rounded-lg text-[12.5px] font-medium border cursor-pointer ${
                                  active
                                    ? 'bg-[#6E4378] border-[#6E4378] text-white'
                                    : 'bg-white border-[#E6DCEB] text-[#5F5466]'
                                }`}
                              >
                                {st.label}
                              </button>
                            );
                          })}
                        </div>

                        {editingRecipe && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <label className="block space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                              <span>Ingredients (one per line)</span>
                              <textarea
                                rows={3}
                                value={editingRecipe.ingredients.join('\n')}
                                onChange={(e) =>
                                  patchCurrent(
                                    { ingredients: splitLines(e.target.value) },
                                    `Updated ingredients for "${editingRecipe.title}"`
                                  )
                                }
                                className="w-full p-3 rounded-lg border border-[#E6DCEB] text-[13px] font-normal"
                              />
                            </label>
                            <label className="block space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                              <span>Safety note</span>
                              <textarea
                                rows={3}
                                value={editingRecipe.safetyNote}
                                onChange={(e) =>
                                  patchCurrent(
                                    { safetyNote: e.target.value },
                                    `Updated safety note for "${editingRecipe.title}"`
                                  )
                                }
                                className="w-full p-3 rounded-lg border border-[#E6DCEB] text-[13px] font-normal"
                              />
                            </label>
                          </div>
                        )}

                        {editingArticle && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <label className="block space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                              <span>Summary</span>
                              <textarea
                                rows={3}
                                value={editingArticle.summary}
                                onChange={(e) =>
                                  patchCurrent(
                                    { summary: e.target.value },
                                    `Updated summary for "${editingArticle.title}"`
                                  )
                                }
                                className="w-full p-3 rounded-lg border border-[#E6DCEB] text-[13px] font-normal"
                              />
                            </label>
                            <label className="block space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                              <span>Safety note</span>
                              <textarea
                                rows={3}
                                value={editingArticle.safetyNote}
                                onChange={(e) =>
                                  patchCurrent(
                                    { safetyNote: e.target.value },
                                    `Updated safety note for "${editingArticle.title}"`
                                  )
                                }
                                className="w-full p-3 rounded-lg border border-[#E6DCEB] text-[13px] font-normal"
                              />
                            </label>
                          </div>
                        )}

                        {editingReel && (
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <label className="space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                              <span>Guide name</span>
                              <input
                                type="text"
                                value={editingReel.guideName}
                                onChange={(e) =>
                                  patchCurrent(
                                    { guideName: e.target.value },
                                    `Updated guide on "${editingReel.title}"`
                                  )
                                }
                                className="w-full min-h-[40px] px-3 rounded-lg border border-[#E6DCEB] text-[13px] font-normal"
                              />
                            </label>
                            <label className="space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                              <span>Duration (sec)</span>
                              <input
                                type="number"
                                min={10}
                                max={300}
                                value={editingReel.durationSec}
                                onChange={(e) =>
                                  patchCurrent(
                                    { durationSec: Math.max(10, Number(e.target.value) || 45) },
                                    `Updated duration on "${editingReel.title}"`
                                  )
                                }
                                className="w-full min-h-[40px] px-3 rounded-lg border border-[#E6DCEB] text-[13px] font-normal tabular-nums"
                              />
                            </label>
                            <label className="space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                              <span>Linked program</span>
                              <select
                                value={editingReel.relatedProgramId}
                                onChange={(e) =>
                                  patchCurrent(
                                    { relatedProgramId: e.target.value },
                                    `Updated linked program on "${editingReel.title}"`
                                  )
                                }
                                className="w-full min-h-[40px] px-3 rounded-lg border border-[#E6DCEB] bg-white text-[13px] font-normal"
                              >
                                {config.programs.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.shortTitle}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              )}
            </div>
          )}

          {/* TRACKERS & CHECKLISTS */}
          {section === 'trackers' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#E6DCEB] rounded-xl overflow-x-auto">
                <div className="px-5 py-3.5 border-b border-[#EFE7F3] flex items-center justify-between">
                  <h2 className="text-[15px] font-semibold text-[#2D2630]">
                    Stage trackers & week gates
                  </h2>
                  <span className="text-[12px] text-[#7D7184] tabular-nums">
                    {config.trackers.length} definitions
                  </span>
                </div>
                <table className="w-full text-[13px]">
                  <thead>
                    <tr className="border-b border-[#EFE7F3] text-left text-[12px] text-[#6B5F72]">
                      <th className="py-2.5 px-5 font-medium">Tracker</th>
                      <th className="py-2.5 px-3 font-medium">Stages</th>
                      <th className="py-2.5 px-3 font-medium">Min week</th>
                      <th className="py-2.5 px-3 font-medium">Type</th>
                      <th className="py-2.5 px-5 font-medium text-right">Enabled</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3EDF5]">
                    {config.trackers.map((t, idx) => (
                      <tr key={`${t.section}-${t.id}-${idx}`} className="hover:bg-[#FCFBFD]">
                        <td className="py-2.5 px-5">
                          <input
                            type="text"
                            value={t.title}
                            onChange={(e) => {
                              const title = e.target.value;
                              updateConfig('Trackers', `Renamed tracker "${t.id}"`, (prev) => ({
                                ...prev,
                                trackers: prev.trackers.map((item, i) =>
                                  i === idx ? { ...item, title } : item
                                ),
                              }));
                            }}
                            className="w-full min-w-[160px] bg-transparent border-b border-transparent focus:border-[#6E4378] font-medium text-[#2D2630] focus:outline-none py-0.5"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-[#5F5466] whitespace-nowrap">
                          {t.stages.map((s) => config.stageMeta[s].shortLabel).join(' · ')}
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="number"
                            min={0}
                            max={40}
                            value={t.minWeek ?? ''}
                            placeholder="—"
                            onChange={(e) => {
                              const val = e.target.value ? Number(e.target.value) : undefined;
                              updateConfig('Trackers', `Updated min week for "${t.title}"`, (prev) => ({
                                ...prev,
                                trackers: prev.trackers.map((item, i) =>
                                  i === idx ? { ...item, minWeek: val } : item
                                ),
                              }));
                            }}
                            className="w-16 min-h-[34px] px-2 rounded-md border border-[#E6DCEB] tabular-nums text-[12.5px]"
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          <button
                            type="button"
                            onClick={() => {
                              const optional = !t.optional;
                              updateConfig('Trackers', `Marked "${t.title}" ${optional ? 'optional' : 'core'}`, (prev) => ({
                                ...prev,
                                trackers: prev.trackers.map((item, i) =>
                                  i === idx ? { ...item, optional } : item
                                ),
                              }));
                            }}
                            className="text-[12.5px] font-medium text-[#6E4378] hover:underline cursor-pointer"
                          >
                            {t.optional ? 'Optional' : 'Core'}
                          </button>
                        </td>
                        <td className="py-2.5 px-5 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              const enabled = !t.enabled;
                              updateConfig('Trackers', `${enabled ? 'Enabled' : 'Disabled'} "${t.title}"`, (prev) => ({
                                ...prev,
                                trackers: prev.trackers.map((item, i) =>
                                  i === idx ? { ...item, enabled } : item
                                ),
                              }));
                            }}
                            className={`text-[12.5px] font-medium cursor-pointer hover:underline ${
                              t.enabled ? 'text-[#446B5C]' : 'text-[#8A5A19]'
                            }`}
                          >
                            {t.enabled ? 'Enabled' : 'Hidden'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Default Checklists */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="bg-white border border-[#E6DCEB] rounded-xl p-5 space-y-3">
                  <h3 className="text-[15px] font-semibold text-[#2D2630]">
                    Hospital bag default items
                  </h3>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const label = newBagLabel.trim();
                      if (!label) return;
                      updateConfig('Trackers', `Added hospital bag item "${label}"`, (prev) => ({
                        ...prev,
                        hospitalBagDefaults: [
                          ...prev.hospitalBagDefaults,
                          {
                            id: `bag-${Date.now().toString(36)}`,
                            label,
                            group: newBagGroup,
                            packed: false,
                          },
                        ],
                      }));
                      setNewBagLabel('');
                    }}
                    className="flex flex-wrap gap-2"
                  >
                    <input
                      type="text"
                      value={newBagLabel}
                      onChange={(e) => setNewBagLabel(e.target.value)}
                      placeholder="Add checklist item…"
                      className="flex-1 min-w-[160px] min-h-[38px] px-3 rounded-lg border border-[#E6DCEB] text-[13px]"
                    />
                    <select
                      value={newBagGroup}
                      onChange={(e) => setNewBagGroup(e.target.value as 'Mom' | 'Baby' | 'Documents')}
                      className="min-h-[38px] px-2.5 rounded-lg border border-[#E6DCEB] bg-white text-[13px]"
                    >
                      <option value="Mom">Mom</option>
                      <option value="Baby">Baby</option>
                      <option value="Documents">Documents</option>
                    </select>
                    <button
                      type="submit"
                      className="min-h-[38px] px-3 rounded-lg bg-[#6E4378] text-white text-[13px] font-medium cursor-pointer"
                    >
                      Add
                    </button>
                  </form>
                  <ul className="divide-y divide-[#F3EDF5] max-h-[260px] overflow-y-auto">
                    {config.hospitalBagDefaults.map((item) => (
                      <li key={item.id} className="py-2 flex items-center justify-between gap-2 text-[13px]">
                        <span className="text-[#2D2630]">
                          {item.label} <span className="text-[#8C8093]">· {item.group}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateConfig('Trackers', `Removed hospital bag item "${item.label}"`, (prev) => ({
                              ...prev,
                              hospitalBagDefaults: prev.hospitalBagDefaults.filter((i) => i.id !== item.id),
                            }))
                          }
                          aria-label={`Remove ${item.label}`}
                          className="p-1.5 text-[#8C8093] hover:text-[#8E2A3C] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="bg-white border border-[#E6DCEB] rounded-xl p-5 space-y-4">
                  <h3 className="text-[15px] font-semibold text-[#2D2630]">
                    Suggestion chips (one per line)
                  </h3>
                  {STAGES.map((st) => (
                    <label key={st.id} className="block space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                      <span>Supplements — {config.stageMeta[st.id].shortLabel}</span>
                      <textarea
                        rows={2}
                        value={config.supplementSuggestions[st.id].join('\n')}
                        onChange={(e) => {
                          const list = splitLines(e.target.value);
                          updateConfig('Trackers', `Updated ${st.label} supplement suggestions`, (prev) => ({
                            ...prev,
                            supplementSuggestions: {
                              ...prev.supplementSuggestions,
                              [st.id]: list,
                            },
                          }));
                        }}
                        className="w-full p-2.5 rounded-lg border border-[#E6DCEB] text-[12.5px] font-normal"
                      />
                    </label>
                  ))}
                  <label className="block space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                    <span>PCOD / PCOS cue options</span>
                    <textarea
                      rows={2}
                      value={config.pcodCueOptions.join('\n')}
                      onChange={(e) => {
                        const list = splitLines(e.target.value);
                        updateConfig('Trackers', 'Updated PCOD/PCOS cue options', (prev) => ({
                          ...prev,
                          pcodCueOptions: list,
                        }));
                      }}
                      className="w-full p-2.5 rounded-lg border border-[#E6DCEB] text-[12.5px] font-normal"
                    />
                  </label>
                  <label className="block space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                    <span>Food / acidity trigger symptoms</span>
                    <textarea
                      rows={2}
                      value={config.triggerSymptomOptions.join('\n')}
                      onChange={(e) => {
                        const list = splitLines(e.target.value);
                        updateConfig('Trackers', 'Updated trigger symptoms', (prev) => ({
                          ...prev,
                          triggerSymptomOptions: list,
                        }));
                      }}
                      className="w-full p-2.5 rounded-lg border border-[#E6DCEB] text-[12.5px] font-normal"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* STAGES & WEEKS */}
          {section === 'stages' && (
            <div className="space-y-6">
              <div className="flex items-center gap-1 p-1 bg-[#EDE6F0] rounded-lg w-fit">
                {STAGES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setActiveStageEdit(st.id)}
                    className={`px-3.5 py-1.5 rounded-md text-[13px] font-medium cursor-pointer ${
                      activeStageEdit === st.id
                        ? 'bg-white text-[#2D2630]'
                        : 'text-[#5F5466]'
                    }`}
                  >
                    {config.stageMeta[st.id].label}
                  </button>
                ))}
              </div>

              <div className="bg-white border border-[#E6DCEB] rounded-xl p-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                    <span>Stage label</span>
                    <input
                      type="text"
                      value={config.stageMeta[activeStageEdit].label}
                      onChange={(e) =>
                        updateConfig('Stages', `Updated label for ${activeStageEdit}`, (prev) => ({
                          ...prev,
                          stageMeta: {
                            ...prev.stageMeta,
                            [activeStageEdit]: {
                              ...prev.stageMeta[activeStageEdit],
                              label: e.target.value,
                            },
                          },
                        }))
                      }
                      className="w-full min-h-[40px] px-3 rounded-lg border border-[#E6DCEB] text-[13.5px] font-normal"
                    />
                  </label>
                  <label className="space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                    <span>Short label</span>
                    <input
                      type="text"
                      value={config.stageMeta[activeStageEdit].shortLabel}
                      onChange={(e) =>
                        updateConfig('Stages', `Updated short label for ${activeStageEdit}`, (prev) => ({
                          ...prev,
                          stageMeta: {
                            ...prev.stageMeta,
                            [activeStageEdit]: {
                              ...prev.stageMeta[activeStageEdit],
                              shortLabel: e.target.value,
                            },
                          },
                        }))
                      }
                      className="w-full min-h-[40px] px-3 rounded-lg border border-[#E6DCEB] text-[13.5px] font-normal"
                    />
                  </label>
                </div>

                <label className="block space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                  <span>Movement prompt</span>
                  <input
                    type="text"
                    value={config.stageMeta[activeStageEdit].movementLabel}
                    onChange={(e) =>
                      updateConfig('Stages', `Updated movement label for ${activeStageEdit}`, (prev) => ({
                        ...prev,
                        stageMeta: {
                          ...prev.stageMeta,
                          [activeStageEdit]: {
                            ...prev.stageMeta[activeStageEdit],
                            movementLabel: e.target.value,
                          },
                        },
                      }))
                    }
                    className="w-full min-h-[40px] px-3 rounded-lg border border-[#E6DCEB] text-[13.5px] font-normal"
                  />
                </label>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="block space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                    <span>Focus chips (one per line)</span>
                    <textarea
                      rows={4}
                      value={config.stageMeta[activeStageEdit].focusOptions.join('\n')}
                      onChange={(e) =>
                        updateConfig('Stages', `Updated focus options for ${activeStageEdit}`, (prev) => ({
                          ...prev,
                          stageMeta: {
                            ...prev.stageMeta,
                            [activeStageEdit]: {
                              ...prev.stageMeta[activeStageEdit],
                              focusOptions: splitLines(e.target.value),
                            },
                          },
                        }))
                      }
                      className="w-full p-3 rounded-lg border border-[#E6DCEB] text-[13px] font-normal"
                    />
                  </label>
                  <label className="block space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                    <span>Daily signal chips (one per line)</span>
                    <textarea
                      rows={4}
                      value={config.stageMeta[activeStageEdit].signals.join('\n')}
                      onChange={(e) =>
                        updateConfig('Stages', `Updated daily signals for ${activeStageEdit}`, (prev) => ({
                          ...prev,
                          stageMeta: {
                            ...prev.stageMeta,
                            [activeStageEdit]: {
                              ...prev.stageMeta[activeStageEdit],
                              signals: splitLines(e.target.value),
                            },
                          },
                        }))
                      }
                      className="w-full p-3 rounded-lg border border-[#E6DCEB] text-[13px] font-normal"
                    />
                  </label>
                </div>
              </div>

              {/* Week Milestones */}
              <div className="bg-white border border-[#E6DCEB] rounded-xl overflow-x-auto">
                <div className="px-5 py-3.5 border-b border-[#EFE7F3]">
                  <h2 className="text-[15px] font-semibold text-[#2D2630]">
                    Pregnancy week milestones
                  </h2>
                </div>
                <table className="w-full text-[13px]">
                  <thead>
                    <tr className="border-b border-[#EFE7F3] text-left text-[12px] text-[#6B5F72]">
                      <th className="py-2.5 px-5 font-medium">Weeks</th>
                      <th className="py-2.5 px-3 font-medium">Fruit</th>
                      <th className="py-2.5 px-5 font-medium">Weekly note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3EDF5]">
                    {config.weekMilestones.map((m, idx) => (
                      <tr key={`${m.min}-${m.max}`}>
                        <td className="py-2.5 px-5 whitespace-nowrap tabular-nums text-[#5F5466]">
                          Wk {m.min}–{m.max}
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="text"
                            value={m.fruit}
                            onChange={(e) => {
                              const fruit = e.target.value;
                              updateConfig('Stages', `Updated week ${m.min}–${m.max} comparison`, (prev) => ({
                                ...prev,
                                weekMilestones: prev.weekMilestones.map((row, i) =>
                                  i === idx ? { ...row, fruit } : row
                                ),
                              }));
                            }}
                            className="w-28 min-h-[34px] px-2 rounded-md border border-[#E6DCEB]"
                          />
                        </td>
                        <td className="py-2.5 px-5">
                          <input
                            type="text"
                            value={m.note}
                            onChange={(e) => {
                              const note = e.target.value;
                              updateConfig('Stages', `Updated week ${m.min}–${m.max} guidance`, (prev) => ({
                                ...prev,
                                weekMilestones: prev.weekMilestones.map((row, i) =>
                                  i === idx ? { ...row, note } : row
                                ),
                              }));
                            }}
                            className="w-full min-w-[260px] min-h-[34px] px-2.5 rounded-md border border-[#E6DCEB]"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SAFETY & SUPPORT */}
          {section === 'safety' && (
            <div className="space-y-6">
              <div
                className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
                  safetyUnlocked
                    ? 'bg-[#FFFBF2] border-[#E8D0A9]'
                    : 'bg-white border-[#E6DCEB]'
                }`}
              >
                <div className="flex items-start gap-3">
                  {safetyUnlocked ? (
                    <Unlock className="w-4 h-4 text-[#8A5A19] mt-0.5 shrink-0" />
                  ) : (
                    <Lock className="w-4 h-4 text-[#6E4378] mt-0.5 shrink-0" />
                  )}
                  <div className="text-[13px]">
                    <p className="font-semibold text-[#2D2630]">
                      {safetyUnlocked
                        ? 'Clinical safety editing unlocked'
                        : 'Safety thresholds & red flags are locked'}
                    </p>
                    <p className="text-[#5F5466]">
                      Confirm with your clinical reviewer before modifying urgent escalation rules or helpline numbers.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSafetyUnlocked((v) => !v)}
                  className={`min-h-[38px] px-3.5 rounded-lg text-[13px] font-medium cursor-pointer shrink-0 ${
                    safetyUnlocked
                      ? 'bg-[#2D2630] text-white'
                      : 'border border-[#E6DCEB] bg-white text-[#2D2630]'
                  }`}
                >
                  {safetyUnlocked ? 'Lock rules' : 'Unlock to edit'}
                </button>
              </div>

              {/* Support & Helplines */}
              <div className="bg-white border border-[#E6DCEB] rounded-xl p-5 space-y-4">
                <h2 className="text-[15px] font-semibold text-[#2D2630]">
                  Support contact & helplines
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <label className="space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                    <span>Support email</span>
                    <input
                      type="email"
                      disabled={!safetyUnlocked}
                      value={config.supportInfo.email}
                      onChange={(e) =>
                        updateConfig('Support', 'Updated support email', (prev) => ({
                          ...prev,
                          supportInfo: { ...prev.supportInfo, email: e.target.value },
                        }))
                      }
                      className="w-full min-h-[40px] px-3 rounded-lg border border-[#E6DCEB] disabled:bg-[#FAF7FB] disabled:text-[#7D7184] text-[13px] font-normal"
                    />
                  </label>
                  <label className="space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                    <span>Emergency number</span>
                    <input
                      type="text"
                      disabled={!safetyUnlocked}
                      value={config.supportInfo.emergencyNumber}
                      onChange={(e) =>
                        updateConfig('Safety', 'Updated emergency number', (prev) => ({
                          ...prev,
                          supportInfo: { ...prev.supportInfo, emergencyNumber: e.target.value },
                        }))
                      }
                      className="w-full min-h-[40px] px-3 rounded-lg border border-[#E6DCEB] disabled:bg-[#FAF7FB] disabled:text-[#7D7184] text-[13px] font-normal tabular-nums"
                    />
                  </label>
                  <label className="space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                    <span>Mental health helpline (Tele-MANAS)</span>
                    <input
                      type="text"
                      disabled={!safetyUnlocked}
                      value={config.supportInfo.mentalHealthNumber}
                      onChange={(e) =>
                        updateConfig('Safety', 'Updated mental health helpline', (prev) => ({
                          ...prev,
                          supportInfo: { ...prev.supportInfo, mentalHealthNumber: e.target.value },
                        }))
                      }
                      className="w-full min-h-[40px] px-3 rounded-lg border border-[#E6DCEB] disabled:bg-[#FAF7FB] disabled:text-[#7D7184] text-[13px] font-normal tabular-nums"
                    />
                  </label>
                </div>
                <label className="block space-y-1 text-[12.5px] font-medium text-[#4F4554]">
                  <span>Medical disclaimer</span>
                  <textarea
                    rows={2}
                    disabled={!safetyUnlocked}
                    value={config.supportInfo.disclaimerText}
                    onChange={(e) =>
                      updateConfig('Safety', 'Updated medical disclaimer', (prev) => ({
                        ...prev,
                        supportInfo: { ...prev.supportInfo, disclaimerText: e.target.value },
                      }))
                    }
                    className="w-full p-3 rounded-lg border border-[#E6DCEB] disabled:bg-[#FAF7FB] disabled:text-[#7D7184] text-[13px] font-normal"
                  />
                </label>
              </div>

              {/* Vitals Review Thresholds */}
              <div className="bg-white border border-[#E6DCEB] rounded-xl p-5 space-y-4">
                <h2 className="text-[15px] font-semibold text-[#2D2630]">
                  BP & blood sugar safety cue thresholds
                </h2>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  {(
                    [
                      ['bpEmergencySys', 'BP high urgent (sys)'],
                      ['bpEmergencyDia', 'BP high urgent (dia)'],
                      ['bpReviewSys', 'BP review (sys)'],
                      ['bpReviewDia', 'BP review (dia)'],
                      ['sugarLow', 'Low sugar (mg/dL)'],
                      ['sugarFastingReview', 'Fasting review'],
                      ['sugarPostMealReview', 'Post-meal review'],
                      ['sugarHighEmergency', 'High sugar urgent'],
                      ['bpLowSys', 'BP low (sys)'],
                      ['bpLowDia', 'BP low (dia)'],
                    ] as const
                  ).map(([key, label]) => (
                    <label key={key} className="space-y-1 text-[12px] font-medium text-[#4F4554]">
                      <span>{label}</span>
                      <input
                        type="number"
                        disabled={!safetyUnlocked}
                        value={config.vitalsThresholds[key]}
                        onChange={(e) => {
                          const num = Number(e.target.value) || 0;
                          updateConfig('Safety', `Updated threshold ${label} to ${num}`, (prev) => ({
                            ...prev,
                            vitalsThresholds: { ...prev.vitalsThresholds, [key]: num },
                          }));
                        }}
                        className="w-full min-h-[38px] px-2.5 rounded-lg border border-[#E6DCEB] disabled:bg-[#FAF7FB] disabled:text-[#7D7184] text-[13px] tabular-nums"
                      />
                    </label>
                  ))}
                </div>
              </div>

              {/* Stage Red-Flag Rules */}
              <div className="bg-white border border-[#E6DCEB] rounded-xl p-5 space-y-4">
                <h2 className="text-[15px] font-semibold text-[#2D2630]">
                  Urgent red-flag rules ({config.stageMeta[activeStageEdit].shortLabel})
                </h2>
                <div className="flex items-center gap-1 p-1 bg-[#EDE6F0] rounded-lg w-fit">
                  {STAGES.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setActiveStageEdit(st.id)}
                      className={`px-3 py-1.5 rounded-md text-[12.5px] font-medium cursor-pointer ${
                        activeStageEdit === st.id
                          ? 'bg-white text-[#2D2630]'
                          : 'text-[#5F5466]'
                      }`}
                    >
                      {config.stageMeta[st.id].shortLabel}
                    </button>
                  ))}
                </div>
                <div className="divide-y divide-[#F3EDF5]">
                  {config.redFlags[activeStageEdit].map((rule: RedFlagRule, idx) => (
                    <div key={rule.id} className="py-3 grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                      <div className="md:col-span-4 space-y-1">
                        <input
                          type="text"
                          disabled={!safetyUnlocked}
                          value={rule.label}
                          onChange={(e) => {
                            const label = e.target.value;
                            updateConfig('Safety', `Edited red-flag rule "${rule.id}"`, (prev) => ({
                              ...prev,
                              redFlags: {
                                ...prev.redFlags,
                                [activeStageEdit]: prev.redFlags[activeStageEdit].map((r, i) =>
                                  i === idx ? { ...r, label } : r
                                ),
                              },
                            }));
                          }}
                          className="w-full min-h-[38px] px-2.5 rounded-lg border border-[#E6DCEB] disabled:bg-[#FAF7FB] text-[13px] font-medium"
                        />
                        <select
                          disabled={!safetyUnlocked}
                          value={rule.severity}
                          onChange={(e) => {
                            const severity = e.target.value as 'emergency' | 'same_day';
                            updateConfig('Safety', `Changed severity on "${rule.label}"`, (prev) => ({
                              ...prev,
                              redFlags: {
                                ...prev.redFlags,
                                [activeStageEdit]: prev.redFlags[activeStageEdit].map((r, i) =>
                                  i === idx ? { ...r, severity } : r
                                ),
                              },
                            }));
                          }}
                          className={`min-h-[34px] px-2.5 rounded-lg border border-[#E6DCEB] disabled:bg-[#FAF7FB] text-[12px] font-medium ${
                            rule.severity === 'emergency' ? 'text-[#8E2A3C]' : 'text-[#8A5A19]'
                          }`}
                        >
                          <option value="emergency">Emergency</option>
                          <option value="same_day">Same-day review</option>
                        </select>
                      </div>
                      <textarea
                        rows={2}
                        disabled={!safetyUnlocked}
                        value={rule.guidance}
                        onChange={(e) => {
                          const guidance = e.target.value;
                          updateConfig('Safety', `Edited guidance on "${rule.label}"`, (prev) => ({
                            ...prev,
                            redFlags: {
                              ...prev.redFlags,
                              [activeStageEdit]: prev.redFlags[activeStageEdit].map((r, i) =>
                                i === idx ? { ...r, guidance } : r
                              ),
                            },
                          }));
                        }}
                        className="md:col-span-8 w-full p-2.5 rounded-lg border border-[#E6DCEB] disabled:bg-[#FAF7FB] text-[13px]"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
