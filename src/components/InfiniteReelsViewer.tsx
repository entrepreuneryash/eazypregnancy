import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Heart,
  Pause,
  Play,
  Share2,
  Utensils,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAdminConfig } from '../data/adminConfig';
import { ambientSound } from '../utils/ambientAudio';
import {
  ArticleArtwork,
  RecipeArtwork,
  ReelAmbientBackdrop,
} from './BrandArt';
import type {
  ReelFeedItemType,
  UnifiedFeedItem,
} from '../types';

type FeedFilter = 'all' | ReelFeedItemType;

interface InfiniteReelsViewerProps {
  initialItemId: string;
  initialFilter?: FeedFilter;
  initialStageOnly?: boolean;
  items: UnifiedFeedItem[];
  currentStage: import('../types').Stage;
  likedReelIds: string[];
  savedIds: string[];
  onClose: () => void;
  onToggleLike: (id: string) => void;
  onToggleSave: (id: string) => void;
  onOpenProgram: (programId: string) => void;
  onOpenRecipeDetail: (recipeId: string) => void;
  onOpenArticleDetail: (articleId: string) => void;
}

interface FeedEntry {
  uid: string;
  item: UnifiedFeedItem;
  cycle: number;
}

function buildInitialFeed(
  pool: UnifiedFeedItem[],
  startId: string
): FeedEntry[] {
  if (pool.length === 0) return [];
  const startIdx = Math.max(
    0,
    pool.findIndex((i) => i.id === startId)
  );
  const rotated = [...pool.slice(startIdx), ...pool.slice(0, startIdx)];
  const entries: FeedEntry[] = [];
  for (let c = 0; c < 2; c++) {
    rotated.forEach((item, idx) => {
      entries.push({
        uid: `${c}-${idx}-${item.kind}-${item.id}`,
        item,
        cycle: c,
      });
    });
  }
  return entries;
}

const RECIPE_BACKDROPS: Record<string, string> = {
  plum: 'from-[#3B2342] via-[#563360] to-[#231528]',
  sage: 'from-[#1F372F] via-[#2E5044] to-[#172822]',
  rose: 'from-[#4B2639] via-[#6E3953] to-[#2D1622]',
  ochre: 'from-[#46301D] via-[#6B4829] to-[#2A1C10]',
};

const FILTER_TABS: Array<{ id: FeedFilter; label: string }> = [
  { id: 'all', label: 'For you' },
  { id: 'video', label: 'Videos' },
  { id: 'recipe', label: 'Recipes' },
  { id: 'article', label: 'Articles' },
];

export function InfiniteReelsViewer({
  initialItemId,
  initialFilter = 'all',
  initialStageOnly = true,
  items,
  currentStage,
  likedReelIds,
  savedIds,
  onClose,
  onToggleLike,
  onToggleSave,
  onOpenProgram,
  onOpenRecipeDetail,
  onOpenArticleDetail,
}: InfiniteReelsViewerProps) {
  const { config, activePrograms } = useAdminConfig();
  const [feedFilter, setFeedFilter] = useState<FeedFilter>(initialFilter);
  const [stageOnly, setStageOnly] = useState<boolean>(initialStageOnly);

  const stageItems = useMemo(
    () =>
      stageOnly
        ? items.filter((it) => it.data.stages.includes(currentStage))
        : items,
    [items, stageOnly, currentStage]
  );

  const filteredPool = useMemo(() => {
    if (feedFilter === 'all') return stageItems;
    return stageItems.filter((it) => it.kind === feedFilter);
  }, [stageItems, feedFilter]);

  const [feed, setFeed] = useState<FeedEntry[]>(() =>
    buildInitialFeed(filteredPool, initialItemId)
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [soundOn, setSoundOn] = useState(false);
  const [progress, setProgress] = useState(0);
  const [heartBurstUid, setHeartBurstUid] = useState<string | null>(null);
  const [shareToast, setShareToast] = useState<string | null>(null);

  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const lastTapRef = useRef<number>(0);

  // Rebuild & reset scroll smoothly when switching filter tabs or stage scope
  const rebuildFeed = (nextFilter: FeedFilter, nextStageOnly: boolean) => {
    const scoped = nextStageOnly
      ? items.filter((i) => i.data.stages.includes(currentStage))
      : items;
    const nextPool =
      nextFilter === 'all' ? scoped : scoped.filter((i) => i.kind === nextFilter);
    setFeed(buildInitialFeed(nextPool, nextPool[0]?.id || ''));
    setActiveIndex(0);
    setProgress(0);
    setIsPlaying(true);
    if (scrollerRef.current) {
      scrollerRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const switchFilter = (next: FeedFilter) => {
    setFeedFilter(next);
    rebuildFeed(next, stageOnly);
  };

  const toggleStageOnly = () => {
    const nextStageOnly = !stageOnly;
    setStageOnly(nextStageOnly);
    rebuildFeed(feedFilter, nextStageOnly);
  };

  // Sync pool cleanly if underlying items change (e.g. stage switch while open)
  useEffect(() => {
    const hasInvalid =
      stageOnly &&
      feed.length > 0 &&
      !feed.every((e) => e.item.data.stages.includes(currentStage));
    if (hasInvalid || feed.length === 0) {
      rebuildFeed(feedFilter, stageOnly);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStage, stageOnly]);

  const activeEntry = feed[activeIndex] || feed[0];

  // Append next cycle seamlessly for truly infinite scrolling
  const appendNextCycle = useCallback(() => {
    if (filteredPool.length === 0) return;
    setFeed((prev) => {
      const nextCycle = (prev[prev.length - 1]?.cycle ?? 0) + 1;
      const offset = nextCycle % filteredPool.length;
      const rotated = [
        ...filteredPool.slice(offset),
        ...filteredPool.slice(0, offset),
      ];
      return [
        ...prev,
        ...rotated.map((item, idx) => ({
          uid: `${nextCycle}-${idx}-${item.kind}-${item.id}`,
          item,
          cycle: nextCycle,
        })),
      ];
    });
  }, [filteredPool]);

  useEffect(() => {
    if (activeIndex >= feed.length - 3) {
      appendNextCycle();
    }
  }, [activeIndex, feed.length, appendNextCycle]);

  // Web Audio ambient tone only plays when active slide is a video reel with sound on
  useEffect(() => {
    if (soundOn && isPlaying && activeEntry?.item.kind === 'video') {
      ambientSound.start(activeEntry.item.data.toneFreqHz);
    } else {
      ambientSound.stop();
    }
    return () => {
      ambientSound.stop();
    };
  }, [soundOn, isPlaying, activeEntry]);

  // Playback progress bar for video slides
  useEffect(() => {
    setProgress(0);
  }, [activeIndex]);

  useEffect(() => {
    if (!isPlaying || activeEntry?.item.kind !== 'video') return;
    const durationMs = Math.max(12000, activeEntry.item.data.durationSec * 320);
    const intervalMs = 100;
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        const next = prev + intervalMs / durationMs;
        return next >= 1 ? 0 : next;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, activeEntry]);

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el || el.clientHeight === 0) return;
    const nextIdx = Math.round(el.scrollTop / el.clientHeight);
    if (nextIdx !== activeIndex && nextIdx >= 0 && nextIdx < feed.length) {
      setActiveIndex(nextIdx);
      setIsPlaying(true);
    }
  };

  const scrollToIndex = useCallback(
    (idx: number) => {
      const el = scrollerRef.current;
      if (!el) return;
      const clamped = Math.max(0, Math.min(feed.length - 1, idx));
      el.scrollTo({
        top: clamped * el.clientHeight,
        behavior: 'smooth',
      });
    },
    [feed.length]
  );

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        ambientSound.stop();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        scrollToIndex(activeIndex + 1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        scrollToIndex(activeIndex - 1);
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIndex, scrollToIndex, onClose]);

  const handleSurfaceTap = (entry: FeedEntry) => {
    const now = Date.now();
    if (now - lastTapRef.current < 260) {
      if (!likedReelIds.includes(entry.item.id)) {
        onToggleLike(entry.item.id);
      }
      setHeartBurstUid(entry.uid);
      window.setTimeout(() => setHeartBurstUid(null), 820);
    } else if (entry.item.kind === 'video') {
      setIsPlaying((p) => !p);
    }
    lastTapRef.current = now;
  };

  const handleShare = (title: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(`eazyPregnancy: ${title}`).catch(() => {});
    }
    setShareToast('Link copied');
    window.setTimeout(() => setShareToast(null), 1800);
  };

  return (
    <div className="absolute inset-0 z-50 bg-[#140F17] text-white flex flex-col animate-fade-in">
      {/* Top chrome: close + filter tabs + prev/next */}
      <div className="absolute top-0 left-0 right-0 z-30 pt-3 px-3 pb-7 bg-gradient-to-b from-black/75 via-black/40 to-transparent flex flex-col gap-2 pointer-events-none">
        <div className="flex items-center justify-between gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={() => {
              ambientSound.stop();
              onClose();
            }}
            aria-label="Close feed"
            className="min-h-[40px] min-w-[40px] rounded-full bg-black/35 backdrop-blur-sm flex items-center justify-center text-white hover:bg-black/55 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>

          <div
            className="flex items-center gap-0.5 p-0.5 rounded-full bg-black/35 backdrop-blur-sm overflow-x-auto no-scrollbar"
            role="tablist"
            aria-label="Reel content filter"
          >
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={feedFilter === tab.id}
                onClick={() => switchFilter(tab.id)}
                className={`min-h-[32px] px-2.5 rounded-full text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  feedFilter === tab.id
                    ? 'bg-white text-[#2D2630]'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => scrollToIndex(activeIndex - 1)}
              disabled={activeIndex === 0}
              aria-label="Previous item"
              className="min-h-[34px] min-w-[34px] rounded-full bg-black/35 backdrop-blur-sm flex items-center justify-center text-white disabled:opacity-30 cursor-pointer"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollToIndex(activeIndex + 1)}
              aria-label="Next item"
              className="min-h-[34px] min-w-[34px] rounded-full bg-black/35 backdrop-blur-sm flex items-center justify-center text-white cursor-pointer"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-center pointer-events-auto">
          <button
            type="button"
            onClick={toggleStageOnly}
            className="min-h-[28px] px-3 rounded-full bg-black/35 backdrop-blur-sm text-[11px] font-medium text-white/90 hover:bg-black/50 transition-colors cursor-pointer"
          >
            {stageOnly ? `${config.stageMeta[currentStage].shortLabel} only` : 'All stages'}
          </button>
        </div>
      </div>

      {shareToast && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-white text-[#2D2630] text-[12.5px] font-medium shadow-lg animate-fade-in">
          {shareToast}
        </div>
      )}

      {/* Windowed infinite vertical scroll-snap feed */}
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-scroll snap-y snap-mandatory no-scrollbar"
      >
        {feed.map((entry, idx) => {
          // Virtual window: only mount heavy artwork/animations for active ± 2 slides
          const shouldRenderRich = Math.abs(idx - activeIndex) <= 2;
          const isActive = idx === activeIndex;
          const item = entry.item;
          const liked = likedReelIds.includes(item.id);
          const saved = savedIds.includes(item.id);

          const relatedProgram =
            item.kind === 'video'
              ? activePrograms.find(
                  (p) =>
                    p.id === item.data.relatedProgramId &&
                    p.stages.includes(currentStage)
                )
              : null;

          const cueIdx =
            item.kind === 'video'
              ? Math.min(
                  item.data.cueSteps.length - 1,
                  Math.floor(progress * item.data.cueSteps.length)
                )
              : 0;

          return (
            <section
              key={entry.uid}
              onClick={() => handleSurfaceTap(entry)}
              className="relative w-full h-full snap-start snap-always overflow-hidden flex flex-col justify-end select-none cursor-pointer bg-[#19131D]"
            >
              {shouldRenderRich && (
                <>
                  {/* Background visual tailored by content type */}
                  {item.kind === 'video' && (
                    <ReelAmbientBackdrop
                      reel={item.data}
                      isPlaying={isActive && isPlaying}
                    />
                  )}

                  {item.kind === 'recipe' && (
                    <div
                      className={`absolute inset-0 bg-gradient-to-b ${
                        RECIPE_BACKDROPS[item.data.palette] || RECIPE_BACKDROPS.plum
                      } flex items-center justify-center pb-44 px-6`}
                    >
                      <div className="w-full max-w-[300px] aspect-[240/160] rounded-[28px] overflow-hidden shadow-2xl border border-white/15">
                        <RecipeArtwork
                          artKind={item.data.artKind}
                          palette={item.data.palette}
                        />
                      </div>
                    </div>
                  )}

                  {item.kind === 'article' && (
                    <div
                      className={`absolute inset-0 bg-gradient-to-b ${
                        RECIPE_BACKDROPS[item.data.palette] || RECIPE_BACKDROPS.plum
                      } flex flex-col items-center justify-center pb-44 px-6 gap-4`}
                    >
                      <div className="w-full max-w-[300px] aspect-[240/140] rounded-[24px] overflow-hidden shadow-2xl border border-white/15">
                        <ArticleArtwork
                          artKind={item.data.artKind}
                          palette={item.data.palette}
                        />
                      </div>
                      <div className="w-full max-w-[300px] rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-3.5 space-y-1.5 text-left">
                        <p className="text-[11px] font-medium text-white/75">
                          Quick takeaway
                        </p>
                        <p className="text-[13px] leading-[1.45] text-white/95">
                          {item.data.takeaways[0]}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Measured contrast scrim */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/88 via-black/35 to-transparent pointer-events-none" />

                  {/* Center cue / play overlay for videos + double-tap heart burst */}
                  <div className="relative z-10 flex-1 flex flex-col items-center justify-center pointer-events-none pt-16">
                    {item.kind === 'video' && (
                      <>
                        <p className="mt-44 px-5 text-center font-serif text-[21px] text-white/95 drop-shadow">
                          {isActive
                            ? item.data.cueSteps[cueIdx]
                            : item.data.cueSteps[0]}
                        </p>
                        {isActive && !isPlaying && (
                          <span className="mt-4 w-14 h-14 rounded-full bg-black/45 backdrop-blur-sm flex items-center justify-center text-white">
                            <Play className="w-6 h-6 fill-current ml-0.5" />
                          </span>
                        )}
                      </>
                    )}

                    {heartBurstUid === entry.uid && (
                      <span className="absolute inset-0 flex items-center justify-center">
                        <Heart className="w-24 h-24 text-white fill-white animate-heart-pop drop-shadow-lg" />
                      </span>
                    )}
                  </div>

                  {/* Right-hand social action rail */}
                  <div
                    className="absolute right-3 bottom-24 z-20 flex flex-col items-center gap-3.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleLike(item.id)}
                      aria-label={liked ? 'Unlike' : 'Like'}
                      className="flex flex-col items-center gap-1 min-w-[44px] cursor-pointer"
                    >
                      <span
                        className={`w-11 h-11 rounded-full backdrop-blur-sm flex items-center justify-center transition-transform active:scale-90 ${
                          liked ? 'bg-[#C45C7B] text-white' : 'bg-black/35 text-white'
                        }`}
                      >
                        <Heart className={`w-5 h-5 ${liked ? 'fill-current' : ''}`} />
                      </span>
                      <span className="text-[11px] font-medium">
                        {liked ? 'Liked' : 'Like'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleSave(item.id)}
                      aria-label={saved ? 'Remove bookmark' : 'Save'}
                      className="flex flex-col items-center gap-1 min-w-[44px] cursor-pointer"
                    >
                      <span
                        className={`w-11 h-11 rounded-full backdrop-blur-sm flex items-center justify-center transition-transform active:scale-90 ${
                          saved ? 'bg-white text-[#2D2630]' : 'bg-black/35 text-white'
                        }`}
                      >
                        <Bookmark
                          className={`w-5 h-5 ${saved ? 'fill-current' : ''}`}
                        />
                      </span>
                      <span className="text-[11px] font-medium">
                        {saved ? 'Saved' : 'Save'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleShare(item.data.title)}
                      aria-label="Share"
                      className="flex flex-col items-center gap-1 min-w-[44px] cursor-pointer"
                    >
                      <span className="w-11 h-11 rounded-full bg-black/35 backdrop-blur-sm flex items-center justify-center text-white active:scale-90 transition-transform">
                        <Share2 className="w-5 h-5" />
                      </span>
                      <span className="text-[11px] font-medium">Share</span>
                    </button>

                    {item.kind === 'video' && (
                      <button
                        type="button"
                        onClick={() => setSoundOn((s) => !s)}
                        aria-label={soundOn ? 'Mute tone' : 'Play calming tone'}
                        className="flex flex-col items-center gap-1 min-w-[44px] cursor-pointer"
                      >
                        <span className="w-11 h-11 rounded-full bg-black/35 backdrop-blur-sm flex items-center justify-center text-white active:scale-90 transition-transform">
                          {soundOn ? (
                            <Volume2 className="w-5 h-5" />
                          ) : (
                            <VolumeX className="w-5 h-5" />
                          )}
                        </span>
                        <span className="text-[11px] font-medium">
                          {soundOn ? 'Tone' : 'Muted'}
                        </span>
                      </button>
                    )}
                  </div>

                  {/* Bottom overlay content */}
                  <div
                    className="relative z-20 px-4 pb-5 pr-20 space-y-2.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-1.5 text-[12px] text-white/80">
                      <span className="font-medium text-white capitalize">
                        {item.kind === 'video'
                          ? item.data.guideName
                          : item.kind === 'recipe'
                            ? 'Recipe'
                            : 'Article'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {item.kind === 'video'
                          ? `${item.data.category} · ${item.data.durationSec}s`
                          : item.kind === 'recipe'
                            ? `${item.data.mealType} · ${item.data.prepTime}`
                            : `${item.data.category} · ${item.data.readTime}`}
                      </span>
                    </div>

                    <h2 className="font-serif text-[21px] leading-[1.2] text-white">
                      {item.data.title}
                    </h2>
                    <p className="text-[13px] leading-[1.5] text-white/82 line-clamp-2">
                      {item.kind === 'video'
                        ? item.data.description
                        : item.data.summary}
                    </p>

                    <div className="flex items-center gap-2.5 pt-1">
                      {item.kind === 'video' && (
                        <>
                          <button
                            type="button"
                            onClick={() => setIsPlaying((p) => !p)}
                            className="min-h-[38px] px-3.5 rounded-full bg-white/18 backdrop-blur-sm text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            {isPlaying ? (
                              <>
                                <Pause className="w-3.5 h-3.5" />
                                <span>Pause</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-3.5 h-3.5 fill-current" />
                                <span>Play</span>
                              </>
                            )}
                          </button>

                          {relatedProgram && (
                            <button
                              type="button"
                              onClick={() => {
                                ambientSound.stop();
                                onOpenProgram(relatedProgram.id);
                              }}
                              className="min-h-[38px] px-3.5 rounded-full bg-white text-[#2D2630] text-[12.5px] font-medium inline-flex items-center gap-1.5 hover:bg-[#F6F0F8] cursor-pointer"
                            >
                              <span className="truncate max-w-[140px]">
                                {relatedProgram.shortTitle}
                              </span>
                              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                            </button>
                          )}
                        </>
                      )}

                      {item.kind === 'recipe' && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsPlaying(false);
                            ambientSound.stop();
                            onOpenRecipeDetail(item.id);
                          }}
                          className="min-h-[40px] px-4 rounded-full bg-white text-[#2D2630] text-[13px] font-medium inline-flex items-center gap-2 hover:bg-[#F6F0F8] cursor-pointer"
                        >
                          <Utensils className="w-3.5 h-3.5" />
                          <span>Full recipe & steps</span>
                        </button>
                      )}

                      {item.kind === 'article' && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsPlaying(false);
                            ambientSound.stop();
                            onOpenArticleDetail(item.id);
                          }}
                          className="min-h-[40px] px-4 rounded-full bg-white text-[#2D2630] text-[13px] font-medium inline-flex items-center gap-2 hover:bg-[#F6F0F8] cursor-pointer"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>Read full article</span>
                        </button>
                      )}
                    </div>

                    {item.kind === 'video' ? (
                      <div className="w-full h-[3px] bg-white/25 rounded-full overflow-hidden mt-2">
                        <div
                          className="h-full bg-white rounded-full transition-all duration-100"
                          style={{
                            width: `${isActive ? Math.round(progress * 100) : 0}%`,
                          }}
                        />
                      </div>
                    ) : (
                      <p className="text-[11px] text-white/60 pt-1">
                        Matched on device · Swipe up for next
                      </p>
                    )}
                  </div>
                </>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
