import React from 'react';
import type { ArticleItem, RecipeItem, VideoReelItem } from '../types';

export const ASSETS_3D = {
  stages: '/src/assets/images/hero_stages_3d_1797877925709.jpg',
  checkins: '/src/assets/images/checkins_3d_1797877925699.jpg',
  library: '/src/assets/images/library_3d_1797877927261.jpg',
  recipeBowl: '/src/assets/images/recipe_bowl_3d_1797877926887.jpg',
  calmMeditation: '/src/assets/images/calm_meditation_3d_1797877926977.jpg',
  trackerHydration: '/src/assets/images/tracker_hydration_3d_1798003288942.jpg',
  trackerSleepMood: '/src/assets/images/tracker_sleep_mood_3d_1798003287858.jpg',
  trackerVitalsMeds: '/src/assets/images/tracker_vitals_meds_3d_1798003288919.jpg',
  trackerFertilityCycle: '/src/assets/images/tracker_fertility_cycle_3d_1798003289119.jpg',
  trackerPrenatalBody: '/src/assets/images/tracker_prenatal_body_3d_1798003289466.jpg',
  trackerBabyCare: '/src/assets/images/tracker_baby_care_3d_1798003289690.jpg',
} as const;

export function getTrackerArtwork(trackerId: string): {
  src: string;
  alt: string;
} {
  switch (trackerId) {
    case 'hydration':
      return {
        src: ASSETS_3D.trackerHydration,
        alt: '3D ceramic water carafe and glass tumbler',
      };
    case 'sleep':
    case 'mood':
    case 'wellbeing':
      return {
        src: ASSETS_3D.trackerSleepMood,
        alt: '3D ceramic crescent moon beside a linen wellness journal',
      };
    case 'supplements':
    case 'vitals':
    case 'bbt':
    case 'appointments':
      return {
        src: ASSETS_3D.trackerVitalsMeds,
        alt: '3D ceramic medicine tray, thermometer, and rolled cuff',
      };
    case 'periods':
    case 'opk':
    case 'pcod_cues':
    case 'intimacy':
    case 'signals':
      return {
        src: ASSETS_3D.trackerFertilityCycle,
        alt: '3D terracotta calendar block with ceramic lotus bud',
      };
    case 'triggers':
      return {
        src: ASSETS_3D.recipeBowl,
        alt: '3D warm ceramic bowl of nourishing home-cooked food',
      };
    case 'movement':
    case 'pelvic_prenatal':
    case 'pelvic_postpartum':
      return {
        src: ASSETS_3D.calmMeditation,
        alt: '3D calm breath and posture meditation visual',
      };
    case 'weight':
    case 'kick_counter':
    case 'hospital_bag':
      return {
        src: ASSETS_3D.trackerPrenatalBody,
        alt: '3D folded cotton hospital tote beside a plum yoga cushion',
      };
    case 'feedings':
    case 'diapers':
    case 'baby_sleep':
    case 'lochia':
    default:
      return {
        src: ASSETS_3D.trackerBabyCare,
        alt: '3D frosted glass feeding bottle, sage swaddle, and wooden rattle',
      };
  }
}

/**
 * Faithful vector mark matching the live eazypregnancy.com top-left header logo
 * (PDF pages 4–15): soft dusty-plum circle with graceful expectant mother profile
 * silhouette paired with single-tone editorial serif wordmark `eazyPregnancy`.
 */
export function EazyLogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="24" cy="24" r="24" fill="#6E4E76" />
      <circle cx="24" cy="24" r="22.4" fill="#8C6E94" fillOpacity="0.22" />
      {/* Graceful expectant mother profile silhouette facing left-upward, hair curving gently along the inner rim */}
      <path
        d="M27.4 10.6C23.5 10.2 19.6 12.6 18.6 16.4C17.8 19.4 19.3 21.8 18.2 23.8C17.1 25.8 14.3 28.4 14.3 33.4C14.3 38.6 18.4 42.3 23.7 42.3C29.4 42.3 34 37.8 34 31.8C34 27.6 31.4 24.4 29.7 22.1C31.9 20.6 33.2 18.1 32.8 15.2C32.4 12.6 30.2 10.9 27.4 10.6Z"
        fill="#F4EEF6"
        fillOpacity="0.22"
      />
      {/* Head + softly gathered hair */}
      <path
        d="M26.8 12.4C24.2 12.1 21.9 13.7 21.3 16.1C20.9 17.5 21.3 18.9 20.6 20.1C20.3 20.6 20.8 21.2 21.5 21.1C22.4 20.9 23.4 21.3 24.1 21.9C25.9 20.4 27.6 18.7 28.7 16.9C29.5 15.6 29.1 12.7 26.8 12.4Z"
        fill="#FAF6FB"
      />
      {/* Flowing silhouette body & rounded belly curve */}
      <path
        d="M23.5 22.5C20.2 24.2 17.4 27.9 17.4 32.6C17.4 37.1 20.5 40.2 24.8 40.4C27.9 40.6 31 39 32.4 36.2C30.4 36.7 27.8 35.8 26.8 33.2C25.8 30.6 27.2 27.6 29.8 26.8C29 24.8 26.8 22.3 23.5 22.5Z"
        fill="#FAF6FB"
      />
      {/* Inner crescent highlight representing nurturing care */}
      <path
        d="M15.8 30.4C14.8 26.3 15.8 21.9 18.4 18.8"
        stroke="#F5EFF7"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeOpacity="0.65"
      />
    </svg>
  );
}

export function BrandWordmark({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const iconSize = size === 'sm' ? 26 : size === 'lg' ? 38 : 30;
  const textClass =
    size === 'sm'
      ? 'text-[17px]'
      : size === 'lg'
        ? 'text-[25px]'
        : 'text-[19px]';
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap shrink-0">
      <EazyLogoMark size={iconSize} />
      <span
        className={`font-serif font-semibold tracking-[-0.025em] text-[#2C2233] leading-none ${textClass}`}
      >
        eazyPregnancy
      </span>
    </span>
  );
}

export function IntroArtwork({
  kind,
}: {
  kind: 'stages' | 'checkins' | 'library';
}) {
  const src =
    kind === 'stages'
      ? ASSETS_3D.stages
      : kind === 'checkins'
        ? ASSETS_3D.checkins
        : ASSETS_3D.library;

  const alt =
    kind === 'stages'
      ? '3D ceramic sculpture representing fertility, pregnancy, and postpartum stages'
      : kind === 'checkins'
        ? '3D matte still life of daily maternal wellness ritual objects'
        : '3D still life of Indian nourishment bowl, wellness journal, and video card';

  return (
    <div className="relative w-full h-full bg-[#F4EEF6] overflow-hidden">
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#2D2630]/12 via-transparent to-transparent pointer-events-none" />
    </div>
  );
}

const PALETTE_MAP = {
  plum: { bg: '#F2EBF5', accent: '#6E4378', soft: '#E2D2E8', warm: '#B793C3' },
  sage: { bg: '#EEF5F1', accent: '#446B5C', soft: '#D2E2DA', warm: '#89B0A0' },
  rose: { bg: '#FBF1F4', accent: '#915270', soft: '#EED6DF', warm: '#C68CA7' },
  ochre: { bg: '#FAF3E8', accent: '#9B6B3B', soft: '#EEDEC6', warm: '#CFA16F' },
};

export function RecipeArtwork({
  artKind,
  palette,
}: {
  artKind: RecipeItem['artKind'];
  palette: RecipeItem['palette'];
}) {
  if (artKind === 'khichdi') {
    return (
      <img
        src={ASSETS_3D.recipeBowl}
        alt="Warm golden moong dal khichdi in a ceramic bowl"
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover"
      />
    );
  }
  const c = PALETTE_MAP[palette];
  return (
    <svg viewBox="0 0 240 160" className="w-full h-full object-cover" fill="none" aria-hidden="true">
      <rect width="240" height="160" fill={c.bg} />
      <circle cx="204" cy="34" r="56" fill={c.soft} fillOpacity="0.65" />
      <circle cx="38" cy="144" r="52" fill="#FFFFFF" fillOpacity="0.65" />

      {artKind === 'ladoo' && (
        <g>
          <ellipse cx="120" cy="116" rx="68" ry="18" fill="#FFFFFF" stroke={c.soft} />
          <circle cx="96" cy="96" r="24" fill={c.accent} fillOpacity="0.9" />
          <circle cx="140" cy="98" r="22" fill="#7D4A3A" fillOpacity="0.86" />
          <circle cx="118" cy="70" r="21" fill={c.warm} />
          <circle cx="112" cy="64" r="2" fill="#FAF3E8" />
          <circle cx="124" cy="68" r="1.8" fill="#FAF3E8" />
          <circle cx="91" cy="92" r="1.8" fill="#FAF3E8" />
          <circle cx="144" cy="92" r="2" fill="#FAF3E8" />
        </g>
      )}


      {artKind === 'roti' && (
        <g>
          <circle cx="98" cy="92" r="42" fill="#D5BA96" stroke="#FFFFFF" strokeWidth="3" />
          <circle cx="92" cy="86" r="26" fill="#C7AA84" fillOpacity="0.45" />
          <circle cx="154" cy="96" r="34" fill="#FFFFFF" stroke={c.soft} strokeWidth="2" />
          <circle cx="154" cy="96" r="26" fill={c.accent} fillOpacity="0.88" />
          <rect x="142" y="88" width="9" height="9" rx="2" fill="#F8F5EE" />
          <rect x="156" y="97" width="9" height="9" rx="2" fill="#F8F5EE" />
        </g>
      )}

      {artKind === 'broth' && (
        <g>
          <rect x="78" y="64" width="76" height="62" rx="18" fill="#FFFFFF" stroke={c.soft} strokeWidth="2" />
          <path d="M154 78 C172 78, 172 108, 154 108" stroke={c.soft} strokeWidth="6" strokeLinecap="round" />
          <ellipse cx="116" cy="70" rx="34" ry="9" fill="#CFA16F" fillOpacity="0.72" />
          <path d="M104 48 Q100 36 107 26" stroke={c.accent} strokeWidth="2" strokeLinecap="round" strokeOpacity="0.55" />
          <path d="M124 50 Q128 38 121 28" stroke={c.accent} strokeWidth="2" strokeLinecap="round" strokeOpacity="0.45" />
        </g>
      )}

      {artKind === 'panjiri' && (
        <g>
          <ellipse cx="120" cy="112" rx="66" ry="22" fill="#FFFFFF" stroke={c.soft} strokeWidth="2" />
          <path d="M70 106 Q120 42 170 106 Z" fill="#D5A66E" />
          <circle cx="102" cy="92" r="5" fill="#FBF7EF" />
          <circle cx="132" cy="88" r="4.5" fill="#FBF7EF" />
          <circle cx="118" cy="74" r="4" fill="#6D4C3D" />
          <circle cx="144" cy="98" r="3.5" fill="#6D4C3D" />
        </g>
      )}

      {artKind === 'coconut' && (
        <g>
          <path d="M88 46 L94 128 L146 128 L152 46 Z" fill="#FFFFFF" fillOpacity="0.88" stroke={c.soft} strokeWidth="2" />
          <path d="M92 66 L96 124 L144 124 L148 66 Z" fill={c.soft} fillOpacity="0.65" />
          <circle cx="108" cy="92" r="2.2" fill={c.accent} />
          <circle cx="124" cy="100" r="2.2" fill={c.accent} />
          <circle cx="116" cy="112" r="2.2" fill={c.accent} />
          <circle cx="132" cy="82" r="2.2" fill={c.accent} />
          <path d="M130 62 L148 26" stroke="#446B5C" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

export function ArticleArtwork({
  artKind,
  palette,
}: {
  artKind: ArticleItem['artKind'];
  palette: ArticleItem['palette'];
}) {
  if (artKind === 'plate') {
    return (
      <img
        src={ASSETS_3D.library}
        alt="Indian nourishment bowl and open wellness journal"
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover"
      />
    );
  }
  const c = PALETTE_MAP[palette];
  return (
    <svg viewBox="0 0 240 160" className="w-full h-full object-cover" fill="none" aria-hidden="true">
      <rect width="240" height="160" fill={c.bg} />
      <circle cx="44" cy="36" r="56" fill={c.soft} fillOpacity="0.65" />
      <circle cx="204" cy="134" r="52" fill="#FFFFFF" fillOpacity="0.6" />

      {artKind === 'scan' && (
        <g>
          <rect x="64" y="34" width="112" height="92" rx="18" fill="#FFFFFF" stroke={c.soft} strokeWidth="2" />
          <path d="M84 96 Q120 44 156 96" stroke={c.accent} strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="120" cy="80" r="14" fill={c.accent} fillOpacity="0.16" />
          <circle cx="120" cy="80" r="6" fill={c.accent} />
        </g>
      )}


      {artKind === 'breath' && (
        <g>
          <circle cx="120" cy="80" r="48" stroke={c.accent} strokeOpacity="0.2" strokeWidth="1.5" />
          <circle cx="120" cy="80" r="34" stroke={c.accent} strokeOpacity="0.4" strokeWidth="1.5" />
          <circle cx="120" cy="80" r="20" fill={c.accent} fillOpacity="0.78" />
        </g>
      )}

      {artKind === 'tea' && (
        <g>
          <path d="M82 68 L88 118 L152 118 L158 68 Z" fill="#FFFFFF" stroke={c.soft} strokeWidth="2" />
          <path d="M156 78 C174 78, 174 106, 154 106" stroke={c.soft} strokeWidth="5" strokeLinecap="round" />
          <ellipse cx="120" cy="68" rx="38" ry="9" fill={c.warm} fillOpacity="0.8" />
          <path d="M108 50 Q105 38 112 28" stroke={c.accent} strokeWidth="2" strokeLinecap="round" strokeOpacity="0.55" />
        </g>
      )}

      {artKind === 'couple' && (
        <g>
          <circle cx="98" cy="82" r="34" fill={c.accent} fillOpacity="0.22" />
          <circle cx="142" cy="82" r="34" fill={c.accent} fillOpacity="0.78" />
          <path d="M120 56 C108 70, 108 94, 120 108 C132 94, 132 70, 120 56Z" fill="#FFFFFF" fillOpacity="0.65" />
        </g>
      )}

      {artKind === 'moon' && (
        <g>
          <circle cx="120" cy="80" r="46" fill={c.accent} fillOpacity="0.16" />
          <path
            d="M128 46 C106 46, 88 64, 88 86 C88 108, 106 124, 128 124 C112 116, 104 100, 104 82 C104 66, 114 52, 128 46Z"
            fill={c.accent}
          />
          <circle cx="148" cy="60" r="3.2" fill={c.warm} />
          <circle cx="160" cy="76" r="2.2" fill={c.warm} />
        </g>
      )}
    </svg>
  );
}

export function getReelGradient(palette: VideoReelItem['palette']): string {
  switch (palette) {
    case 'sage':
      return 'from-[#1F352E] via-[#2F4E44] to-[#172822]';
    case 'rose':
      return 'from-[#4A2538] via-[#6B3751] to-[#2C1621]';
    case 'midnight':
      return 'from-[#231A35] via-[#3A2856] to-[#151022]';
    case 'plum':
    default:
      return 'from-[#351F3B] via-[#53305C] to-[#221426]';
  }
}

export function ReelAmbientBackdrop({
  reel,
  isPlaying,
}: {
  reel: VideoReelItem;
  isPlaying: boolean;
}) {
  return (
    <div
      className={`absolute inset-0 bg-gradient-to-b ${getReelGradient(
        reel.palette
      )} overflow-hidden`}
      aria-hidden="true"
    >
      {/* Subtle organic atmospheric light orbs */}
      <div
        className={`absolute -top-20 -right-16 w-72 h-72 rounded-full bg-white/10 blur-3xl ${
          isPlaying ? 'animate-drift' : ''
        }`}
      />
      <div
        className={`absolute top-1/3 -left-24 w-80 h-80 rounded-full bg-[#E5C9EF]/12 blur-3xl ${
          isPlaying ? 'animate-breathe' : ''
        }`}
      />

      {reel.sceneKind === 'breath' || reel.sceneKind === 'garbh' ? (
        <>
          <img
            src={ASSETS_3D.calmMeditation}
            alt=""
            referrerPolicy="no-referrer"
            className={`absolute inset-0 w-full h-full object-cover opacity-80 ${
              isPlaying ? 'animate-drift' : ''
            }`}
          />
          <div className="absolute inset-0 flex items-center justify-center pb-28 pointer-events-none">
            <div className="relative flex items-center justify-center">
              <div
                className={`w-52 h-52 rounded-full border border-white/25 ${
                  isPlaying ? 'animate-breathe' : ''
                }`}
              />
              <span className="absolute font-serif italic text-white/95 text-lg tracking-wide drop-shadow">
                {reel.sceneKind === 'garbh' ? 'Hum' : 'Breathe'}
              </span>
            </div>
          </div>
        </>
      ) : (
        <div className="absolute inset-0 flex items-center justify-center pb-28 pointer-events-none">
          <svg viewBox="0 0 240 240" className="w-60 h-60 opacity-90" fill="none">
            <circle cx="120" cy="120" r="88" stroke="rgba(255,255,255,0.16)" strokeWidth="1.2" />
            <circle cx="120" cy="120" r="64" stroke="rgba(255,255,255,0.22)" strokeWidth="1.2" />
            {reel.sceneKind === 'stretch' && (
              <g className={isPlaying ? 'animate-drift' : ''}>
                <circle cx="120" cy="84" r="14" fill="rgba(255,255,255,0.88)" />
                <path
                  d="M78 134 C98 106, 142 106, 162 134"
                  stroke="rgba(255,255,255,0.9)"
                  strokeWidth="8"
                  strokeLinecap="round"
                />
                <path
                  d="M120 108 L120 162"
                  stroke="rgba(255,255,255,0.8)"
                  strokeWidth="12"
                  strokeLinecap="round"
                />
              </g>
            )}
            {reel.sceneKind === 'kitchen' && (
              <g className={isPlaying ? 'animate-drift' : ''}>
                <rect x="86" y="102" width="68" height="58" rx="16" fill="rgba(255,255,255,0.88)" />
                <path d="M154 114 C172 114, 172 142, 154 142" stroke="rgba(255,255,255,0.88)" strokeWidth="6" strokeLinecap="round" />
                <path d="M108 86 Q104 72 112 62" stroke="rgba(255,255,255,0.72)" strokeWidth="2.5" strokeLinecap="round" />
                <path d="M130 86 Q134 72 126 62" stroke="rgba(255,255,255,0.72)" strokeWidth="2.5" strokeLinecap="round" />
              </g>
            )}
            {reel.sceneKind === 'pelvic' && (
              <g className={isPlaying ? 'animate-breathe' : ''}>
                <path
                  d="M76 122 C96 86, 144 86, 164 122 C144 156, 96 156, 76 122Z"
                  fill="rgba(255,255,255,0.18)"
                  stroke="rgba(255,255,255,0.82)"
                  strokeWidth="2"
                />
                <circle cx="120" cy="122" r="14" fill="rgba(255,255,255,0.88)" />
              </g>
            )}
            {reel.sceneKind === 'sleep' && (
              <g className={isPlaying ? 'animate-drift' : ''}>
                <path
                  d="M134 78 C108 78, 88 98, 88 124 C88 150, 108 168, 134 168 C116 158, 106 140, 106 120 C106 102, 118 86, 134 78Z"
                  fill="rgba(255,255,255,0.9)"
                />
                <circle cx="152" cy="96" r="3.5" fill="rgba(255,255,255,0.85)" />
                <circle cx="164" cy="116" r="2.2" fill="rgba(255,255,255,0.7)" />
              </g>
            )}
          </svg>
        </div>
      )}
    </div>
  );
}
