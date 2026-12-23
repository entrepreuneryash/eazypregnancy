import React from 'react';
import { Bookmark, Check, X } from 'lucide-react';
import { ArticleArtwork, RecipeArtwork } from './BrandArt';
import type { ArticleItem, RecipeItem } from '../types';

export function RecipeDetailSheet({
  recipe,
  saved,
  onToggleSave,
  onClose,
}: {
  recipe: RecipeItem;
  saved: boolean;
  onToggleSave: () => void;
  onClose: () => void;
}) {
  return (
    <div
      className="absolute inset-0 z-[60] bg-black/45 backdrop-blur-[2px] flex items-end animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-h-[90%] bg-white rounded-t-[28px] overflow-y-auto animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative h-44 w-full overflow-hidden">
          <RecipeArtwork artKind={recipe.artKind} palette={recipe.palette} />
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close recipe"
              className="min-h-[40px] min-w-[40px] rounded-full bg-white/90 flex items-center justify-center text-[#2D2630] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleSave}
              aria-label={saved ? 'Remove bookmark' : 'Save recipe'}
              className="min-h-[40px] min-w-[40px] rounded-full bg-white/90 flex items-center justify-center text-[#6E4378] cursor-pointer"
            >
              <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>

        <div className="px-5 py-5 space-y-5">
          <div>
            <p className="text-[12px] text-[#7D7184]">
              {recipe.mealType} · {recipe.prepTime} · {recipe.serving}
            </p>
            <h2 className="font-serif text-[24px] leading-[1.2] text-[#2D2630] mt-1">
              {recipe.title}
            </h2>
            <p className="text-[14px] leading-[1.55] text-[#5F5466] mt-2">
              {recipe.whyItHelps}
            </p>
          </div>

          <div className="bg-[#FAF7FB] rounded-2xl p-3.5 text-[12.5px] text-[#4F4554] flex flex-wrap gap-x-3 gap-y-1">
            {recipe.nutrition.map((n, i) => (
              <span key={n}>
                {n}
                {i < recipe.nutrition.length - 1 ? ' ·' : ''}
              </span>
            ))}
          </div>

          <div>
            <h3 className="text-[13.5px] font-semibold text-[#2D2630] mb-2">
              Ingredients
            </h3>
            <ul className="space-y-1.5 text-[13.5px] text-[#554A5C]">
              {recipe.ingredients.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-[#446B5C] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-[13.5px] font-semibold text-[#2D2630] mb-2">
              Method
            </h3>
            <ol className="space-y-2.5 text-[13.5px] leading-[1.55] text-[#554A5C]">
              {recipe.steps.map((step, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="text-[12px] font-semibold text-[#6E4378] tabular-nums mt-0.5">
                    {i + 1}.
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <p className="text-[12px] leading-[1.5] text-[#7D7184] pt-3 border-t border-[#F0E9F3]">
            {recipe.safetyNote}
          </p>
        </div>
      </div>
    </div>
  );
}

export function ArticleReaderSheet({
  article,
  saved,
  onToggleSave,
  onClose,
}: {
  article: ArticleItem;
  saved: boolean;
  onToggleSave: () => void;
  onClose: () => void;
}) {
  return (
    <div
      className="absolute inset-0 z-[60] bg-black/45 backdrop-blur-[2px] flex items-end animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-h-[90%] bg-white rounded-t-[28px] overflow-y-auto animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative h-40 w-full overflow-hidden">
          <ArticleArtwork artKind={article.artKind} palette={article.palette} />
          <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close article"
              className="min-h-[40px] min-w-[40px] rounded-full bg-white/90 flex items-center justify-center text-[#2D2630] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleSave}
              aria-label={saved ? 'Remove bookmark' : 'Save article'}
              className="min-h-[40px] min-w-[40px] rounded-full bg-white/90 flex items-center justify-center text-[#6E4378] cursor-pointer"
            >
              <Bookmark className={`w-4 h-4 ${saved ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>

        <div className="px-5 py-5 space-y-5">
          <div>
            <p className="text-[12px] text-[#7D7184]">
              {article.category} · {article.readTime}
            </p>
            <h2 className="font-serif text-[24px] leading-[1.2] text-[#2D2630] mt-1">
              {article.title}
            </h2>
            <p className="text-[12.5px] text-[#6E4378] mt-1.5">
              {article.authorLabel}
            </p>
          </div>

          <div className="bg-[#F6F2F7] rounded-2xl p-4 space-y-2">
            <p className="text-[12.5px] font-semibold text-[#2D2630]">
              Key takeaways
            </p>
            <ul className="space-y-1.5 text-[13px] leading-[1.5] text-[#4F4554]">
              {article.takeaways.map((point) => (
                <li key={point} className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[#6E4378] shrink-0 mt-1" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3.5 text-[14.5px] leading-[1.7] text-[#3F3644]">
            {article.paragraphs.map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}
          </div>

          <p className="text-[12px] leading-[1.5] text-[#7D7184] pt-3 border-t border-[#F0E9F3]">
            {article.safetyNote}
          </p>
        </div>
      </div>
    </div>
  );
}
