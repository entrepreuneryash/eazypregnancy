import React, { useMemo, useState } from 'react';
import { Bookmark, Play } from 'lucide-react';
import { useAdminConfig } from '../data/adminConfig';
import {
  rankArticles,
  rankRecipes,
  rankReels,
} from '../utils/onDeviceAI';
import {
  ArticleArtwork,
  ASSETS_3D,
  getReelGradient,
  RecipeArtwork,
} from './BrandArt';
import type {
  DailyCheckIn,
  ExploreFilter,
  UserProfile,
} from '../types';

interface ExploreTabProps {
  profile: UserProfile;
  todayCheckIn: DailyCheckIn | null;
  savedIds: string[];
  onDevicePersonalization: boolean;
  onToggleSave: (id: string) => void;
  onOpenRecipe: (id: string) => void;
  onOpenArticle: (id: string) => void;
  onOpenReel: (id: string, filter?: 'all' | 'video' | 'recipe' | 'article', stageOnly?: boolean) => void;
}

const FILTER_OPTIONS: Array<{ id: ExploreFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'videos', label: 'Videos' },
  { id: 'recipes', label: 'Recipes' },
  { id: 'articles', label: 'Articles' },
];

export function ExploreTab({
  profile,
  todayCheckIn,
  savedIds,
  onDevicePersonalization,
  onToggleSave,
  onOpenRecipe,
  onOpenArticle,
  onOpenReel,
}: ExploreTabProps) {
  const { config, publishedRecipes, publishedArticles, publishedReels } = useAdminConfig();
  const [filter, setFilter] = useState<ExploreFilter>('all');
  const [stageOnly, setStageOnly] = useState(true);

  const recipes = useMemo(() => {
    const ranked = rankRecipes(
      onDevicePersonalization ? profile : null,
      onDevicePersonalization ? todayCheckIn : null,
      publishedRecipes
    );
    return stageOnly ? ranked.filter((r) => r.stages.includes(profile.stage)) : ranked;
  }, [profile, todayCheckIn, onDevicePersonalization, stageOnly, publishedRecipes]);

  const articles = useMemo(() => {
    const ranked = rankArticles(
      onDevicePersonalization ? profile : null,
      onDevicePersonalization ? todayCheckIn : null,
      publishedArticles
    );
    return stageOnly ? ranked.filter((a) => a.stages.includes(profile.stage)) : ranked;
  }, [profile, todayCheckIn, onDevicePersonalization, stageOnly, publishedArticles]);

  const reels = useMemo(() => {
    const ranked = rankReels(
      onDevicePersonalization ? profile : null,
      onDevicePersonalization ? todayCheckIn : null,
      publishedReels
    );
    return stageOnly ? ranked.filter((v) => v.stages.includes(profile.stage)) : ranked;
  }, [profile, todayCheckIn, onDevicePersonalization, stageOnly, publishedReels]);

  const stageLabel = config.stageMeta[profile.stage].shortLabel;

  return (
    <div className="px-4 pt-4 pb-6 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-[#5F5466]">
          Ranked privately on your device.
        </p>
        <button
          type="button"
          onClick={() => onOpenReel(reels[0]?.id || '', 'all', stageOnly)}
          className="min-h-[38px] px-3.5 rounded-full bg-[#6E4378] hover:bg-[#5A3563] text-white text-[12px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>Reels</span>
        </button>
      </div>

      {/* Segmented filter tabs */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-4 gap-1 p-1 bg-[#EFE8F2] rounded-xl">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`min-h-[38px] text-[12.5px] font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                filter === opt.id
                  ? 'bg-white text-[#2D2630]'
                  : 'text-[#6B5F72] hover:text-[#2D2630]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between text-[12.5px]">
          <span className="text-[#7D7184]">
            {onDevicePersonalization ? 'Ordered for your check-in' : 'Showing curated order'}
          </span>
          <button
            type="button"
            onClick={() => setStageOnly((v) => !v)}
            className={`min-h-[32px] px-2.5 rounded-lg font-medium transition-colors cursor-pointer whitespace-nowrap ${
              stageOnly
                ? 'bg-[#6E4378] text-white'
                : 'text-[#6E4378] hover:bg-[#EFE8F2]'
            }`}
          >
            {stageOnly ? `${stageLabel} only` : 'All stages'}
          </button>
        </div>
      </div>

      {/* Videos / Reels */}
      {(filter === 'all' || filter === 'videos') && (
        <section className="space-y-2.5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-[19px] text-[#2D2630]">
              Short videos
            </h2>
            <button
              type="button"
              onClick={() => reels[0] && onOpenReel(reels[0].id, 'video', stageOnly)}
              className="text-[12.5px] font-medium text-[#6E4378] hover:underline cursor-pointer"
            >
              Video reels
            </button>
          </div>

          <div
            className={
              filter === 'videos'
                ? 'grid grid-cols-2 gap-3'
                : 'flex gap-3 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4'
            }
          >
            {reels.map((reel) => (
              <button
                key={reel.id}
                type="button"
                onClick={() => onOpenReel(reel.id, 'video', stageOnly)}
                className={`group relative overflow-hidden rounded-[22px] text-left bg-gradient-to-b ${getReelGradient(
                  reel.palette
                )} cursor-pointer shrink-0 ${
                  filter === 'videos' ? 'aspect-[9/14] w-full' : 'aspect-[9/14] w-[156px]'
                }`}
              >
                <div className="absolute inset-0">
                  {(reel.sceneKind === 'breath' || reel.sceneKind === 'garbh') && (
                    <img
                      src={ASSETS_3D.calmMeditation}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover opacity-85"
                    />
                  )}
                </div>
                <div className="absolute inset-0 bg-gradient-to-t from-black/82 via-black/22 to-transparent" />
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
                  <span className="text-[11px] font-medium text-white/90">
                    {reel.durationSec}s
                  </span>
                  <span className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center text-white group-hover:scale-105 transition-transform">
                    <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                  </span>
                </div>

                <div className="absolute bottom-3 left-3 right-3">
                  <p className="text-[10.5px] text-white/75 mb-1">
                    {reel.category}
                  </p>
                  <p className="font-serif text-[15px] leading-[1.25] text-white">
                    {reel.title}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Recipes */}
      {(filter === 'all' || filter === 'recipes') && (
        <section className="space-y-2.5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-[19px] text-[#2D2630]">
              Indian kitchen recipes
            </h2>
            <button
              type="button"
              onClick={() => recipes[0] && onOpenReel(recipes[0].id, 'recipe', stageOnly)}
              className="text-[12.5px] font-medium text-[#6E4378] hover:underline cursor-pointer"
            >
              Swipe recipes
            </button>
          </div>

          <div className="space-y-3">
            {recipes.map((recipe) => {
              const saved = savedIds.includes(recipe.id);
              return (
                <article
                  key={recipe.id}
                  className="bg-white border border-[#EAE1EE] rounded-[22px] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => onOpenRecipe(recipe.id)}
                    className="w-full text-left flex items-stretch cursor-pointer hover:bg-[#FCFBFD] transition-colors"
                  >
                    <div className="w-[108px] shrink-0 overflow-hidden">
                      <RecipeArtwork
                        artKind={recipe.artKind}
                        palette={recipe.palette}
                      />
                    </div>
                    <div className="flex-1 min-w-0 p-3.5 flex flex-col justify-between gap-1.5">
                      <div>
                        <p className="text-[11.5px] text-[#7D7184]">
                          {recipe.mealType} · {recipe.prepTime}
                        </p>
                        <h3 className="font-serif text-[16px] leading-[1.25] text-[#2D2630] mt-0.5">
                          {recipe.title}
                        </h3>
                      </div>
                      <p className="text-[12.5px] text-[#6B5F72] line-clamp-2">
                        {recipe.summary}
                      </p>
                    </div>
                  </button>
                  <div className="px-3.5 py-2 border-t border-[#F4EEF7] flex items-center justify-between">
                    <span className="text-[11.5px] text-[#7D7184]">
                      {recipe.nutrition.slice(0, 2).join(' · ')}
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleSave(recipe.id)}
                      aria-label={saved ? 'Remove bookmark' : 'Save recipe'}
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#6E4378] hover:bg-[#F3EDF5] cursor-pointer"
                    >
                      <Bookmark
                        className={`w-4 h-4 ${saved ? 'fill-current' : ''}`}
                      />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Articles */}
      {(filter === 'all' || filter === 'articles') && (
        <section className="space-y-2.5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-[19px] text-[#2D2630]">
              Editorial reads
            </h2>
            <button
              type="button"
              onClick={() => articles[0] && onOpenReel(articles[0].id, 'article', stageOnly)}
              className="text-[12.5px] font-medium text-[#6E4378] hover:underline cursor-pointer"
            >
              Swipe reads
            </button>
          </div>

          <div className="space-y-3">
            {articles.map((article) => {
              const saved = savedIds.includes(article.id);
              return (
                <article
                  key={article.id}
                  className="bg-white border border-[#EAE1EE] rounded-[22px] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => onOpenArticle(article.id)}
                    className="w-full text-left cursor-pointer hover:bg-[#FCFBFD] transition-colors"
                  >
                    <div className="h-32 w-full overflow-hidden">
                      <ArticleArtwork
                        artKind={article.artKind}
                        palette={article.palette}
                      />
                    </div>
                    <div className="p-4">
                      <p className="text-[11.5px] text-[#7D7184]">
                        {article.category} · {article.readTime}
                      </p>
                      <h3 className="font-serif text-[18px] leading-[1.25] text-[#2D2630] mt-1">
                        {article.title}
                      </h3>
                      <p className="text-[13px] leading-[1.5] text-[#6B5F72] mt-1.5">
                        {article.summary}
                      </p>
                    </div>
                  </button>
                  <div className="px-4 py-2 border-t border-[#F4EEF7] flex items-center justify-between">
                    <span className="text-[11.5px] text-[#7D7184] truncate">
                      {article.authorLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleSave(article.id)}
                      aria-label={saved ? 'Remove bookmark' : 'Save article'}
                      className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#6E4378] hover:bg-[#F3EDF5] shrink-0 cursor-pointer"
                    >
                      <Bookmark
                        className={`w-4 h-4 ${saved ? 'fill-current' : ''}`}
                      />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
