import React from 'react';
import { AlertCircle, Check, Plus, X } from 'lucide-react';
import { getWeekInfoFromMilestones, useAdminConfig } from '../data/adminConfig';
import { SheetPortal } from './SheetPortal';
import type { UserProfile } from '../types';

export function StageGuideSheet({
  profile,
  doctorQuestions,
  onAddDoctorQuestion,
  onClose,
}: {
  profile: UserProfile;
  doctorQuestions: string[];
  onAddDoctorQuestion: (q: string) => void;
  onClose: () => void;
}) {
  const { config } = useAdminConfig();
  const meta = config.stageMeta[profile.stage];
  const weekInfo =
    profile.stage === 'pregnant'
      ? getWeekInfoFromMilestones(profile.pregnancyWeek || 12, config.weekMilestones)
      : null;

  const title =
    profile.stage === 'pregnant' && weekInfo
      ? `Week ${weekInfo.week} guide`
      : profile.stage === 'ttc'
        ? 'Trying to conceive guide'
        : 'Fourth-trimester guide';

  const eyebrow =
    profile.stage === 'pregnant' && weekInfo
      ? `${weekInfo.trimester} · Around a ${weekInfo.fruit.toLowerCase()}`
      : profile.stage === 'ttc'
        ? profile.tryingDuration || 'Planning together'
        : profile.babyAge
          ? `Baby ${profile.babyAge}`
          : 'Early recovery';

  const summary =
    profile.stage === 'pregnant' && weekInfo
      ? weekInfo.note
      : profile.stage === 'ttc'
        ? 'Steady meals, gentler evenings, and tracking your own cycle cues help you and your partner prepare calmly alongside regular clinic guidance.'
        : 'Recovery follows its own unhurried timeline. Warm meals, hydration, rest whenever possible, and asking for practical help matter most in these months.';

  const callDoctorNotes =
    profile.stage === 'pregnant'
      ? [
          'Same day: fever, persistent burning/acidity, pain while urinating, or vomiting that limits fluids.',
          'Immediate care: bleeding, severe headache or blurred vision, sudden face/hand swelling, severe belly pain, or reduced baby movement.',
        ]
      : profile.stage === 'ttc'
        ? [
            'Routine check-in: irregular cycles, severe period pain, or planning guidance after several months of trying.',
            'Prompt care: heavy bleeding soaking a pad per hour, sudden severe pelvic pain, or high fever.',
          ]
        : [
            'Same day: fever, breast pain with redness, wound tenderness, or low mood persisting over two weeks.',
            'Immediate care: heavy bleeding, chest pain or breathlessness, severe headache/vision changes, or feeling unsafe.',
          ];

  const suggestedQuestions =
    profile.stage === 'pregnant'
      ? [
          weekInfo && weekInfo.week >= 28
            ? 'How should I monitor my baby’s usual movement pattern each day?'
            : 'Which scans, blood tests, or supplements are due in my next visit?',
          'Are my current energy, sleep, and acidity patterns typical for this week?',
          'What level of walking or gentle prenatal yoga suits me right now?',
        ]
      : profile.stage === 'ttc'
        ? [
            'Which preconception labs or supplements do you recommend for both of us?',
            'Are there lifestyle habits you would like us to prioritise over the next 3 months?',
            'When should we schedule a follow-up review together?',
          ]
        : [
            'Is my physical recovery on track for gentle walking and core breathing?',
            'What feeding, hydration, or iron support do you recommend right now?',
            'Who can I speak with if sleep loss or emotional heaviness continues?',
          ];

  return (
    <SheetPortal>
      <div
        className="absolute inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end animate-fade-in"
        onClick={onClose}
      >
        <div
          className="w-full max-h-[90%] bg-white rounded-t-[28px] overflow-y-auto animate-sheet-up p-5 pb-7 space-y-5"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="w-10 h-1 bg-[#DED4E3] rounded-full mx-auto -mt-1" />

          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[12px] font-medium text-[#6E4378]">{eyebrow}</p>
              <h2 className="font-serif text-[23px] leading-[1.2] text-[#2D2630] mt-0.5">
                {title}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close stage guide"
              className="min-h-[40px] min-w-[40px] rounded-full bg-[#F6F2F7] flex items-center justify-center text-[#4F4554] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="text-[14px] leading-[1.6] text-[#554A5C]">{summary}</p>

          <div className="bg-[#FDF4F5] border border-[#EED3D7] rounded-2xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#7D2E3C]">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>When to contact your doctor</span>
            </div>
            {callDoctorNotes.map((line) => (
              <p key={line} className="text-[12.5px] leading-[1.5] text-[#66363F]">
                · {line}
              </p>
            ))}
          </div>

          <div className="space-y-2.5">
            <p className="text-[13px] font-semibold text-[#2D2630]">
              Helpful questions for your next visit
            </p>
            <div className="space-y-2">
              {suggestedQuestions.map((q) => {
                const added = doctorQuestions.includes(q);
                return (
                  <div
                    key={q}
                    className="bg-[#FAF7FB] border border-[#EDE5F1] rounded-2xl p-3 flex items-center justify-between gap-3"
                  >
                    <p className="text-[13px] leading-[1.45] text-[#3C3341]">
                      {q}
                    </p>
                    <button
                      type="button"
                      disabled={added}
                      onClick={() => onAddDoctorQuestion(q)}
                      aria-label={added ? 'Already added' : 'Add question to doctor list'}
                      className={`min-h-[34px] min-w-[34px] rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        added
                          ? 'bg-[#446B5C] text-white cursor-default'
                          : 'bg-[#6E4378] text-white hover:bg-[#5A3563]'
                      }`}
                    >
                      {added ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Plus className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="text-[11.5px] leading-[1.5] text-[#7D7184] text-center">
            General {meta.shortLabel.toLowerCase()} guidance only—always rely on your OB-GYN or paediatrician for individual medical care.
          </p>
        </div>
      </div>
    </SheetPortal>
  );
}
