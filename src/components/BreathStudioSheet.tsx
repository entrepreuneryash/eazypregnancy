import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Pause,
  Play,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { SheetPortal } from './SheetPortal';
import type { Stage } from '../types';

interface BreathRoutine {
  id: string;
  title: string;
  subtitle: string;
  inhaleSec: number;
  holdSec: number;
  exhaleSec: number;
  rounds: number;
  postureCues: string[];
  toneHz: number;
}

const ROUTINES_BY_STAGE: Record<Stage, BreathRoutine[]> = {
  ttc: [
    {
      id: 'ttc-exhale',
      title: '4–6 Calming Exhale',
      subtitle: 'Quiet the wait between check-ins',
      inhaleSec: 4,
      holdSec: 0,
      exhaleSec: 6,
      rounds: 6,
      postureCues: [
        'Rest both feet flat on the floor',
        'Unclench your jaw and lower your shoulders',
        'Let your belly soften on the inhale',
      ],
      toneHz: 256,
    },
    {
      id: 'ttc-ground',
      title: '4–2–4 Grounding Pause',
      subtitle: 'Gentle seated reset for busy days',
      inhaleSec: 4,
      holdSec: 2,
      exhaleSec: 4,
      rounds: 6,
      postureCues: [
        'Sit upright with lower back supported',
        'Rest palms lightly on your lap',
        'Soften your gaze toward the floor',
      ],
      toneHz: 288,
    },
  ],
  pregnant: [
    {
      id: 'preg-garbh',
      title: 'Garbh Sanskar Hum',
      subtitle: 'Soft exhale humming (Bhramari)',
      inhaleSec: 4,
      holdSec: 0,
      exhaleSec: 6,
      rounds: 6,
      postureCues: [
        'Sit tall on a chair or firm cushion',
        'Never hold your breath uncomfortably',
        'Hum softly on the exhale if it feels soothing',
      ],
      toneHz: 256,
    },
    {
      id: 'preg-evening',
      title: 'Evening Wind-Down',
      subtitle: 'Gentle rhythm before sleep',
      inhaleSec: 4,
      holdSec: 0,
      exhaleSec: 5,
      rounds: 8,
      postureCues: [
        'Support your side or back with a pillow',
        'Relax your tongue off the roof of your mouth',
        'Keep the inhale quiet and unforced',
      ],
      toneHz: 220,
    },
  ],
  postpartum: [
    {
      id: 'pp-shoulder',
      title: 'Shoulder & Feed Reset',
      subtitle: 'Two-minute seated breath break',
      inhaleSec: 3,
      holdSec: 0,
      exhaleSec: 5,
      rounds: 6,
      postureCues: [
        'Roll shoulders back slowly once before starting',
        'Release tension between your shoulder blades',
        'Exhale longer than you inhale—no rush',
      ],
      toneHz: 240,
    },
    {
      id: 'pp-rest',
      title: 'Quiet Rest Cadence',
      subtitle: 'Slow rhythm after night feeds',
      inhaleSec: 4,
      holdSec: 0,
      exhaleSec: 6,
      rounds: 5,
      postureCues: [
        'Recline comfortably with neck supported',
        'Rest one hand lightly over your ribs',
        'Pause anytime you feel lightheaded',
      ],
      toneHz: 196,
    },
  ],
};

function playSoftCue(freqHz: number, volume = 0.035) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freqHz;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(volume, ctx.currentTime + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.65);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.7);
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Audio playback blocked or unavailable
  }
}

export function BreathStudioSheet({
  stage,
  onClose,
}: {
  stage: Stage;
  onClose: () => void;
}) {
  const routines = ROUTINES_BY_STAGE[stage];
  const [selectedId, setSelectedId] = useState(routines[0].id);
  const routine = routines.find((r) => r.id === selectedId) || routines[0];

  const [running, setRunning] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [micActive, setMicActive] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);

  const micStreamRef = useRef<MediaStream | null>(null);
  const micRafRef = useRef<number | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const prevPhaseRef = useRef<string>('');

  const cycleLen = routine.inhaleSec + routine.holdSec + routine.exhaleSec;
  const totalSec = cycleLen * routine.rounds;
  const done = elapsedSec >= totalSec && totalSec > 0;
  const posInCycle = elapsedSec % cycleLen;

  const phase: 'Inhale' | 'Hold' | 'Exhale' | 'Ready' | 'Done' = done
    ? 'Done'
    : !running && elapsedSec === 0
      ? 'Ready'
      : posInCycle < routine.inhaleSec
        ? 'Inhale'
        : posInCycle < routine.inhaleSec + routine.holdSec
          ? 'Hold'
          : 'Exhale';

  const currentRound = Math.min(routine.rounds, Math.floor(elapsedSec / cycleLen) + 1);
  const phaseSecLeft =
    phase === 'Inhale'
      ? Math.max(1, routine.inhaleSec - posInCycle)
      : phase === 'Hold'
        ? Math.max(1, routine.inhaleSec + routine.holdSec - posInCycle)
        : phase === 'Exhale'
          ? Math.max(1, cycleLen - posInCycle)
          : routine.inhaleSec;

  useEffect(() => {
    if (!running || done) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => {
        if (prev + 1 >= totalSec) {
          setRunning(false);
          return totalSec;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, done, totalSec]);

  useEffect(() => {
    if (running && soundOn && prevPhaseRef.current !== phase && (phase === 'Inhale' || phase === 'Exhale')) {
      playSoftCue(phase === 'Inhale' ? routine.toneHz * 1.12 : routine.toneHz * 0.88);
    }
    prevPhaseRef.current = phase;
  }, [phase, running, soundOn, routine.toneHz]);

  const stopMic = () => {
    if (micRafRef.current) cancelAnimationFrame(micRafRef.current);
    micRafRef.current = null;
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (micCtxRef.current) {
      micCtxRef.current.close().catch(() => {});
      micCtxRef.current = null;
    }
    setMicActive(false);
    setMicLevel(0);
  };

  useEffect(() => () => stopMic(), []);

  const toggleMic = async () => {
    if (micActive) {
      stopMic();
      return;
    }
    setMicError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError('On-device microphone pacing is unavailable in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      micCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      setMicActive(true);
      const loop = () => {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length;
        setMicLevel(Math.min(1, avg / 65));
        micRafRef.current = requestAnimationFrame(loop);
      };
      loop();
    } catch {
      setMicError('Mic permission declined. You can continue using the visual ring.');
    }
  };

  const ringScale =
    phase === 'Inhale'
      ? 1.16
      : phase === 'Hold'
        ? 1.16
        : phase === 'Exhale'
          ? 0.86
          : 1;

  return (
    <SheetPortal>
      <div
        className="absolute inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end animate-fade-in"
        onClick={() => {
          stopMic();
          onClose();
        }}
      >
        <div
          className="w-full max-h-[92%] bg-[#2D1D33] text-white rounded-t-[28px] overflow-y-auto animate-sheet-up p-5 pb-7 space-y-5"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="w-10 h-1 bg-white/25 rounded-full mx-auto -mt-1" />

          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11.5px] font-medium text-[#E0CCE8]">
                Guided breath & posture studio
              </p>
              <h2 className="font-serif text-[23px] leading-[1.2] text-white mt-0.5">
                {routine.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                stopMic();
                onClose();
              }}
              aria-label="Close breath studio"
              className="min-h-[40px] min-w-[40px] rounded-full bg-white/15 flex items-center justify-center text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Routine switcher */}
          <div className="grid grid-cols-2 gap-2">
            {routines.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setSelectedId(r.id);
                  setRunning(false);
                  setElapsedSec(0);
                }}
                className={`px-3 py-2.5 rounded-2xl text-left border transition-colors cursor-pointer ${
                  r.id === routine.id
                    ? 'bg-white/18 border-white/40 text-white'
                    : 'bg-white/5 border-white/10 text-white/75'
                }`}
              >
                <p className="text-[12.5px] font-semibold truncate">{r.title}</p>
                <p className="text-[11px] text-white/70 tabular-nums mt-0.5">
                  {r.inhaleSec}s in · {r.exhaleSec}s out · {r.rounds}x
                </p>
              </button>
            ))}
          </div>

          {/* Live animated breath pacing ring */}
          <div className="py-5 flex flex-col items-center justify-center gap-4">
            <div className="relative w-44 h-44 flex items-center justify-center">
              <div
                className="absolute inset-0 rounded-full bg-[#9B6FB0]/25 transition-transform duration-1000 ease-in-out"
                style={{
                  transform: `scale(${ringScale + (micActive ? micLevel * 0.14 : 0)})`,
                }}
              />
              <div
                className="absolute inset-5 rounded-full border border-white/30 bg-white/10 transition-transform duration-1000 ease-in-out"
                style={{ transform: `scale(${ringScale})` }}
              />
              <div className="relative z-10 text-center space-y-0.5">
                <p className="font-serif text-[26px] leading-none text-white">
                  {phase}
                </p>
                <p className="text-[13px] text-[#E4D3EB] tabular-nums">
                  {done
                    ? 'Session complete'
                    : running
                      ? `${phaseSecLeft}s · round ${currentRound}/${routine.rounds}`
                      : `${cycleLen}s cycle`}
                </p>
              </div>
            </div>

            {micActive && (
              <div className="w-48 space-y-1 text-center">
                <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#8CC9B1] transition-all duration-100"
                    style={{ width: `${Math.max(4, Math.round(micLevel * 100))}%` }}
                  />
                </div>
                <p className="text-[11px] text-[#C8E6DA]">
                  Live hum / exhale cadence (in-memory only)
                </p>
              </div>
            )}

            {micError && (
              <p className="text-[11.5px] text-[#F4D0D7] text-center max-w-[260px]">
                {micError}
              </p>
            )}
          </div>

          {/* Controls */}
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setSoundOn((v) => !v)}
              aria-label={soundOn ? 'Mute chimes' : 'Enable chimes'}
              className="min-h-[46px] min-w-[46px] rounded-full bg-white/12 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
            >
              {soundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => {
                if (done) {
                  setElapsedSec(0);
                  setRunning(true);
                } else {
                  setRunning((v) => !v);
                }
              }}
              className="min-h-[50px] px-7 rounded-full bg-white text-[#2D2630] text-[14.5px] font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              {running ? (
                <>
                  <Pause className="w-4 h-4" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span>{done ? 'Repeat' : elapsedSec > 0 ? 'Resume' : 'Begin pacing'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={toggleMic}
              aria-label={micActive ? 'Stop mic cadence' : 'Optional hum cadence check'}
              className={`min-h-[46px] min-w-[46px] rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                micActive ? 'bg-[#446B5C] text-white' : 'bg-white/12 hover:bg-white/20 text-white'
              }`}
            >
              {micActive ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            </button>
          </div>

          {/* Posture cues */}
          <div className="bg-white/8 rounded-2xl p-4 space-y-2">
            <p className="text-[12px] font-semibold text-[#E8D8EE]">
              Seated posture cues
            </p>
            {routine.postureCues.map((cue) => (
              <p key={cue} className="text-[12.5px] leading-[1.45] text-white/85">
                · {cue}
              </p>
            ))}
          </div>

          <p className="text-[11px] leading-[1.45] text-white/65 flex items-start gap-2">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#9FD0BD]" />
            <span>
              Optional microphone cadence runs purely in device memory. Zero audio or camera frames are ever recorded, stored, or uploaded. Stop immediately if you feel dizzy.
            </span>
          </p>
        </div>
      </div>
    </SheetPortal>
  );
}
