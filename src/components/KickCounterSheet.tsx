import React, { useEffect, useState } from 'react';
import { ArrowLeft, Footprints, Phone, RotateCcw } from 'lucide-react';
import { sanitizeTelHref } from '../utils/schedule';
import { getTrackerArtwork } from './BrandArt';
import { SheetPortal } from './SheetPortal';
import type { KickSession } from '../types';

function formatElapsed(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function KickCounterSheet({
  sessions,
  doctorPhone,
  onSaveSession,
  onClose,
}: {
  sessions: KickSession[];
  doctorPhone?: string;
  onSaveSession: (session: KickSession) => void;
  onClose: () => void;
}) {
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!startedAt) return;
    const startMs = new Date(startedAt).getTime();
    const tick = () => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [startedAt]);

  const handleTap = () => {
    if (!startedAt) {
      setStartedAt(new Date().toISOString());
      setElapsedSec(0);
      setCount(1);
      return;
    }
    setCount((c) => c + 1);
  };

  const handleReset = () => {
    setStartedAt(null);
    setElapsedSec(0);
    setCount(0);
  };

  const handleSave = () => {
    if (!startedAt || count === 0) return;
    onSaveSession({
      id: `kick-${Date.now()}`,
      startedAt,
      endedAt: new Date().toISOString(),
      count,
      durationSec: Math.max(1, elapsedSec),
    });
    handleReset();
  };

  return (
    <SheetPortal>
      <div className="absolute inset-0 z-50 bg-[#FAF7FB] flex flex-col animate-page-enter">
        <header className="shrink-0 bg-white/95 backdrop-blur-sm border-b border-[#EFE7F3] pt-[env(safe-area-inset-top)]">
          <div className="h-[54px] px-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back"
              className="min-h-[44px] px-2 rounded-full flex items-center justify-center text-[#2D2630] hover:bg-[#F3EDF5] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="flex-1 min-w-0">
              <p className="font-serif text-[18px] leading-tight text-[#2D2630] truncate">
                Movement counter
              </p>
              <p className="text-[11px] font-medium text-[#6E4378] truncate">
                Third trimester · Private log
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl overflow-hidden bg-[#F4EEF6] border border-[#EAE1EE] shrink-0 mr-2">
              <img
                src={getTrackerArtwork('kick_counter').src}
                alt={getTrackerArtwork('kick_counter').alt}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-6 space-y-6 animate-tab-enter">
          <div className="flex flex-col items-center py-6 space-y-5">
            <div className="relative flex items-center justify-center">
              {startedAt && (
                <span className="absolute inset-[-10px] rounded-full bg-[#6E4378]/15 animate-soft-pulse pointer-events-none" />
              )}
              <button
                type="button"
                onClick={handleTap}
                className="relative w-44 h-44 rounded-full bg-[#6E4378] hover:bg-[#5A3563] active:scale-[0.95] text-white flex flex-col items-center justify-center gap-1 shadow-[0_14px_32px_-12px_rgba(110,67,120,0.55)] transition-transform cursor-pointer"
              >
                <Footprints className="w-6 h-6 text-[#EAD8F2]" />
                <span className="font-serif text-[48px] leading-none tabular-nums">
                  {count}
                </span>
                <span className="text-[12.5px] text-white/85">
                  {startedAt ? 'Tap for movement' : 'Tap to start'}
                </span>
              </button>
            </div>

            <p className="text-[14px] font-medium text-[#4F4554] tabular-nums">
              Elapsed: {formatElapsed(elapsedSec)}
            </p>

            {startedAt && (
              <div className="flex items-center gap-2.5 w-full">
                <button
                  type="button"
                  onClick={handleReset}
                  className="min-h-[44px] px-4 rounded-full border border-[#E5DAE9] text-[#5F5466] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="flex-1 min-h-[44px] rounded-full bg-[#446B5C] hover:bg-[#36574A] text-white text-[13.5px] font-medium cursor-pointer"
                >
                  Save session
                </button>
              </div>
            )}
          </div>

          {/* Non-guarantee clinical safety note */}
          <div className="bg-[#FDF4F5] border border-[#EED3D7] rounded-2xl p-3.5 space-y-2 text-[12px] leading-[1.5] text-[#6E2A36]">
            <p>
              This log records your baby’s usual pattern—there is no single number that guarantees everything is fine. If movements ever feel noticeably slower, weaker, or different, contact your doctor or maternity unit promptly rather than waiting.
            </p>
            {doctorPhone && sanitizeTelHref(doctorPhone) && (
              <a
                href={`tel:${sanitizeTelHref(doctorPhone)}`}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full bg-[#8E2A3C] text-white text-[12px] font-medium"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Call my doctor</span>
              </a>
            )}
          </div>

          {sessions.length > 0 && (
            <div className="space-y-2">
              <p className="text-[12.5px] font-semibold text-[#2D2630]">
                Recent sessions
              </p>
              <div className="bg-[#FAF7FB] rounded-2xl divide-y divide-[#EFE7F3]">
                {sessions.slice(0, 5).map((s) => (
                  <div
                    key={s.id}
                    className="px-3.5 py-2.5 flex items-center justify-between text-[12.5px]"
                  >
                    <span className="text-[#5F5466]">
                      {new Date(s.endedAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </span>
                    <span className="font-medium text-[#2D2630] tabular-nums">
                      {s.count} moves · {formatElapsed(s.durationSec)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </SheetPortal>
  );
}
