import React, { useRef, useState } from 'react';
import { ArrowRight, ChevronLeft } from 'lucide-react';
import { FEATURE_SLIDES } from '../data/content';
import { BrandWordmark, IntroArtwork } from './BrandArt';
import type { PlatformStyle } from '../types';

interface IntroCarouselProps {
  platform: PlatformStyle;
  onFinish: () => void;
}

export function IntroCarousel({ platform, onFinish }: IntroCarouselProps) {
  const [index, setIndex] = useState(0);
  const pointerStartX = useRef<number | null>(null);
  const [dragOffset, setDragOffset] = useState(0);

  const isLast = index === FEATURE_SLIDES.length - 1;

  const goTo = (next: number) => {
    const clamped = Math.max(0, Math.min(FEATURE_SLIDES.length - 1, next));
    setIndex(clamped);
    setDragOffset(0);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    pointerStartX.current = e.clientX;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (pointerStartX.current === null) return;
    setDragOffset(e.clientX - pointerStartX.current);
  };

  const handlePointerUp = () => {
    if (pointerStartX.current === null) return;
    if (dragOffset < -55 && index < FEATURE_SLIDES.length - 1) {
      goTo(index + 1);
    } else if (dragOffset > 55 && index > 0) {
      goTo(index - 1);
    } else {
      setDragOffset(0);
    }
    pointerStartX.current = null;
  };

  const btnRadius = platform === 'ios' ? 'rounded-2xl' : 'rounded-full';

  return (
    <div className="flex flex-col h-full bg-white text-[#2D2630] select-none">
      {/* Top quiet header */}
      <div className="flex items-center justify-between px-5 pt-4 pb-2 shrink-0">
        <BrandWordmark size="sm" />
        <button
          type="button"
          onClick={onFinish}
          className="min-h-[44px] px-3 text-[13px] font-medium text-[#6B5F72] hover:text-[#2D2630] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Skip
        </button>
      </div>

      {/* Swipeable viewport */}
      <div
        className="flex-1 overflow-hidden touch-pan-y flex flex-col"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <div
          className="flex h-full transition-transform duration-300 ease-out"
          style={{
            transform: `translate3d(calc(-${index * 100}% + ${dragOffset}px), 0, 0)`,
            transitionDuration: pointerStartX.current !== null ? '0ms' : '280ms',
          }}
        >
          {FEATURE_SLIDES.map((slide) => (
            <div
              key={slide.id}
              className="w-full h-full shrink-0 flex flex-col justify-center px-6 py-4"
            >
              <div className="w-full aspect-[340/250] mb-7 overflow-hidden rounded-[26px]">
                <IntroArtwork kind={slide.artKind} />
              </div>

              <p className="text-[12px] font-medium text-[#6E4378] mb-2">
                {slide.kicker}
              </p>
              <h1 className="font-serif text-[28px] leading-[1.2] tracking-[-0.02em] text-[#2D2630] mb-3 [text-wrap:balance]">
                {slide.title}
              </h1>
              <p className="text-[15px] leading-[1.6] text-[#615666] max-w-[34ch]">
                {slide.description}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom natural thumb-zone controls */}
      <div className="px-6 pt-3 pb-6 pb-safe shrink-0 bg-white">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2" role="tablist" aria-label="Feature slides">
            {FEATURE_SLIDES.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={idx === index}
                aria-label={`Slide ${idx + 1}: ${slide.kicker}`}
                onClick={() => goTo(idx)}
                className="min-h-[32px] flex items-center cursor-pointer"
              >
                <span
                  className={`block h-1.5 rounded-full transition-all duration-200 ${
                    idx === index ? 'w-7 bg-[#6E4378]' : 'w-2 bg-[#DED5E2]'
                  }`}
                />
              </button>
            ))}
          </div>

          <span className="text-[12px] text-[#8C8093] tabular-nums">
            {index + 1} / {FEATURE_SLIDES.length}
          </span>
        </div>

        <div className="flex items-center gap-3">
          {index > 0 && (
            <button
              type="button"
              onClick={() => goTo(index - 1)}
              aria-label="Previous slide"
              className={`min-h-[50px] min-w-[50px] flex items-center justify-center border border-[#E7DCEB] text-[#4F4554] hover:bg-[#FAF7FB] transition-colors cursor-pointer ${btnRadius}`}
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => (isLast ? onFinish() : goTo(index + 1))}
            className={`flex-1 min-h-[50px] px-5 bg-[#6E4378] hover:bg-[#5A3563] active:scale-[0.99] text-white text-[15px] font-medium flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${btnRadius}`}
          >
            <span>{isLast ? 'Continue to sign in' : 'Next'}</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </div>
      </div>
    </div>
  );
}
