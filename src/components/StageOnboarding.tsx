import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { getWeekInfoFromMilestones, useAdminConfig } from '../data/adminConfig';
import type { PlatformStyle, Stage, UserProfile } from '../types';

interface StageOnboardingProps {
  platform: PlatformStyle;
  phone: string;
  initialProfile?: UserProfile | null;
  onBack: () => void;
  onComplete: (profile: UserProfile) => void;
}

const TTC_DURATIONS = [
  'Just starting',
  '3–6 months',
  '6–12 months',
  'Over a year',
];

const BABY_AGES = [
  '0–6 weeks',
  '6–12 weeks',
  '3–6 months',
  '6–12 months',
];

export function StageOnboarding({
  platform,
  phone,
  initialProfile,
  onBack,
  onComplete,
}: StageOnboardingProps) {
  const [step, setStep] = useState(0); // 0 stage, 1 name, 2 stage detail, 3 focus
  const [stage, setStage] = useState<Stage>(initialProfile?.stage || 'pregnant');
  const [name, setName] = useState(initialProfile?.name || '');
  const [partnerName, setPartnerName] = useState(initialProfile?.partnerName || '');
  const [babyName, setBabyName] = useState(initialProfile?.babyName || '');
  const [tryingDuration, setTryingDuration] = useState(
    initialProfile?.tryingDuration || TTC_DURATIONS[0]
  );
  const [pregnancyWeek, setPregnancyWeek] = useState(
    initialProfile?.pregnancyWeek || 12
  );
  const [babyAge, setBabyAge] = useState(initialProfile?.babyAge || BABY_AGES[2]);
  const [focuses, setFocuses] = useState<string[]>(
    initialProfile?.focuses || []
  );

  const { config } = useAdminConfig();
  const totalSteps = 4;
  const meta = config.stageMeta[stage];
  const weekInfo = getWeekInfoFromMilestones(pregnancyWeek, config.weekMilestones);
  const btnRadius = platform === 'ios' ? 'rounded-2xl' : 'rounded-full';

  const handleSelectStage = (nextStage: Stage) => {
    setStage(nextStage);
    if (nextStage !== stage) {
      setFocuses([]);
    }
  };

  const toggleFocus = (item: string) => {
    setFocuses((prev) =>
      prev.includes(item) ? prev.filter((f) => f !== item) : [...prev, item]
    );
  };

  const handleNext = () => {
    if (step < totalSteps - 1) {
      setStep(step + 1);
      return;
    }
    const cleanName = name.trim() || (stage === 'ttc' ? 'Priya' : 'Ananya');
    const finalFocuses =
      focuses.length > 0 ? focuses : [meta.focusOptions[0]];
    onComplete({
      name: cleanName,
      phone,
      stage,
      partnerName: stage === 'ttc' ? partnerName.trim() || undefined : undefined,
      tryingDuration: stage === 'ttc' ? tryingDuration : undefined,
      pregnancyWeek: stage === 'pregnant' ? pregnancyWeek : undefined,
      babyName: stage === 'postpartum' ? babyName.trim() || undefined : undefined,
      babyAge: stage === 'postpartum' ? babyAge : undefined,
      focuses: finalFocuses,
      onboardingDoneAt: new Date().toISOString(),
    });
  };

  return (
    <div className="flex flex-col h-full bg-[#FAF7FB] text-[#2D2630]">
      {/* Top step bar */}
      <div className="px-4 pt-3 pb-2 shrink-0 flex items-center gap-3">
        <button
          type="button"
          onClick={() => (step === 0 ? onBack() : setStep(step - 1))}
          aria-label="Go back"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#4F4554] hover:bg-[#EFE7F3] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div className="flex-1 flex items-center gap-1.5" aria-label={`Step ${step + 1} of ${totalSteps}`}>
          {Array.from({ length: totalSteps }).map((_, idx) => (
            <span
              key={idx}
              className={`h-1.5 flex-1 rounded-full transition-colors duration-200 ${
                idx <= step ? 'bg-[#6E4378]' : 'bg-[#E5DAE9]'
              }`}
            />
          ))}
        </div>

        <span className="text-[12px] font-medium text-[#7D7184] tabular-nums w-9 text-right">
          {step + 1}/{totalSteps}
        </span>
      </div>

      {/* Step Card */}
      <div className="flex-1 overflow-y-auto px-5 py-5 flex flex-col">
        <div className="bg-white border border-[#EAE1EE] rounded-[24px] p-6 my-auto">
          {step === 0 && (
            <div className="space-y-4">
              <div>
                <h1 className="font-serif text-[26px] leading-[1.2] text-[#2D2630] mb-2 [text-wrap:balance]">
                  Where are you in your journey?
                </h1>
                <p className="text-[14px] text-[#6B5F72]">
                  We shape your check-ins, recipes, and videos around this stage.
                </p>
              </div>

              <div className="space-y-2.5 pt-1">
                {(['ttc', 'pregnant', 'postpartum'] as Stage[]).map((s) => {
                  const info = config.stageMeta[s];
                  const selected = stage === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => handleSelectStage(s)}
                      className={`w-full min-h-[68px] text-left px-4 py-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                        selected
                          ? 'border-[#6E4378] bg-[#F6F0F8]'
                          : 'border-[#EAE1EE] bg-white hover:bg-[#FCFBFD]'
                      }`}
                    >
                      <div>
                        <p className="text-[15px] font-semibold text-[#2D2630]">
                          {info.label}
                        </p>
                        <p className="text-[13px] text-[#6B5F72]">
                          {info.description}
                        </p>
                      </div>
                      <span
                        className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${
                          selected
                            ? 'bg-[#6E4378] border-[#6E4378] text-white'
                            : 'border-[#D3C6DA]'
                        }`}
                      >
                        {selected && <Check className="w-3.5 h-3.5" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <div>
                <p className="text-[12px] font-medium text-[#6E4378] mb-1.5">
                  {meta.label}
                </p>
                <h1 className="font-serif text-[26px] leading-[1.2] text-[#2D2630] mb-2">
                  What should we call you?
                </h1>
                <p className="text-[14px] text-[#6B5F72]">
                  Used only inside your daily greetings on this device.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label
                    htmlFor="name-input"
                    className="block text-[13px] font-medium text-[#4F4554] mb-1.5"
                  >
                    Your first name
                  </label>
                  <input
                    id="name-input"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Ananya"
                    className="w-full min-h-[48px] px-4 rounded-xl border border-[#DDD2E3] focus:border-[#6E4378] focus:ring-2 focus:ring-[#6E4378]/15 text-[15px] text-[#2D2630] focus:outline-none"
                  />
                </div>

                {stage === 'ttc' && (
                  <div>
                    <label
                      htmlFor="partner-input"
                      className="block text-[13px] font-medium text-[#4F4554] mb-1.5"
                    >
                      Partner’s name (optional)
                    </label>
                    <input
                      id="partner-input"
                      type="text"
                      value={partnerName}
                      onChange={(e) => setPartnerName(e.target.value)}
                      placeholder="e.g. Rohan"
                      className="w-full min-h-[48px] px-4 rounded-xl border border-[#DDD2E3] focus:border-[#6E4378] focus:ring-2 focus:ring-[#6E4378]/15 text-[15px] text-[#2D2630] focus:outline-none"
                    />
                  </div>
                )}

                {stage === 'postpartum' && (
                  <div>
                    <label
                      htmlFor="baby-input"
                      className="block text-[13px] font-medium text-[#4F4554] mb-1.5"
                    >
                      Baby’s name or nickname (optional)
                    </label>
                    <input
                      id="baby-input"
                      type="text"
                      value={babyName}
                      onChange={(e) => setBabyName(e.target.value)}
                      placeholder="e.g. Aarav"
                      className="w-full min-h-[48px] px-4 rounded-xl border border-[#DDD2E3] focus:border-[#6E4378] focus:ring-2 focus:ring-[#6E4378]/15 text-[15px] text-[#2D2630] focus:outline-none"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <p className="text-[12px] font-medium text-[#6E4378] mb-1.5">
                  {meta.label}
                </p>
                <h1 className="font-serif text-[26px] leading-[1.2] text-[#2D2630] mb-2">
                  {stage === 'ttc'
                    ? 'How long have you been planning?'
                    : stage === 'pregnant'
                      ? 'Which week are you in?'
                      : 'How old is your little one?'}
                </h1>
                <p className="text-[14px] text-[#6B5F72]">
                  {stage === 'pregnant'
                    ? 'Approximate is completely fine—you can update it anytime.'
                    : 'Helps us surface more relevant reads and check-in prompts.'}
                </p>
              </div>

              {stage === 'ttc' && (
                <div className="space-y-2.5">
                  {TTC_DURATIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setTryingDuration(opt)}
                      className={`w-full min-h-[50px] px-4 rounded-xl border text-left text-[14.5px] font-medium flex items-center justify-between transition-colors cursor-pointer ${
                        tryingDuration === opt
                          ? 'border-[#6E4378] bg-[#F6F0F8] text-[#4A2B52]'
                          : 'border-[#EAE1EE] text-[#4F4554] hover:bg-[#FCFBFD]'
                      }`}
                    >
                      <span>{opt}</span>
                      {tryingDuration === opt && <Check className="w-4 h-4 text-[#6E4378]" />}
                    </button>
                  ))}
                </div>
              )}

              {stage === 'pregnant' && (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-[#F5EFF7] p-4">
                    <p className="text-[12px] font-medium text-[#6E4378]">
                      {weekInfo.trimester} · Week {weekInfo.week} of 40
                    </p>
                    <p className="font-serif text-[24px] text-[#2D2630] mt-1">
                      Around a {weekInfo.fruit.toLowerCase()}
                    </p>
                    <p className="text-[13px] leading-[1.5] text-[#5B4F62] mt-1.5">
                      {weekInfo.note}
                    </p>
                  </div>

                  <div>
                    <input
                      type="range"
                      min={1}
                      max={40}
                      value={pregnancyWeek}
                      onChange={(e) => setPregnancyWeek(Number(e.target.value))}
                      aria-label="Select pregnancy week"
                      className="w-full accent-[#6E4378] cursor-pointer h-8"
                    />
                    <div className="flex justify-between text-[12px] text-[#7D7184] tabular-nums">
                      <span>Week 1</span>
                      <span>Week 20</span>
                      <span>Week 40</span>
                    </div>
                  </div>
                </div>
              )}

              {stage === 'postpartum' && (
                <div className="space-y-2.5">
                  {BABY_AGES.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setBabyAge(opt)}
                      className={`w-full min-h-[50px] px-4 rounded-xl border text-left text-[14.5px] font-medium flex items-center justify-between transition-colors cursor-pointer ${
                        babyAge === opt
                          ? 'border-[#446B5C] bg-[#F1F6F3] text-[#2C4B3F]'
                          : 'border-[#EAE1EE] text-[#4F4554] hover:bg-[#FCFBFD]'
                      }`}
                    >
                      <span>{opt}</span>
                      {babyAge === opt && <Check className="w-4 h-4 text-[#446B5C]" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <p className="text-[12px] font-medium text-[#6E4378] mb-1.5">
                  Almost done
                </p>
                <h1 className="font-serif text-[26px] leading-[1.2] text-[#2D2630] mb-2">
                  What matters most right now?
                </h1>
                <p className="text-[14px] text-[#6B5F72]">
                  Pick one or more areas for our on-device guide to prioritise.
                </p>
              </div>

              <div className="space-y-2.5">
                {meta.focusOptions.map((option) => {
                  const selected = focuses.includes(option);
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => toggleFocus(option)}
                      className={`w-full min-h-[52px] px-4 rounded-xl border text-left text-[14.5px] font-medium flex items-center justify-between transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#6E4378] bg-[#F6F0F8] text-[#4A2B52]'
                          : 'border-[#EAE1EE] text-[#4F4554] hover:bg-[#FCFBFD]'
                      }`}
                    >
                      <span>{option}</span>
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center ${
                          selected
                            ? 'bg-[#6E4378] border-[#6E4378] text-white'
                            : 'border-[#D3C6DA]'
                        }`}
                      >
                        {selected && <Check className="w-3.5 h-3.5" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom sticky primary action */}
      <div className="px-5 pt-2 pb-6 pb-safe shrink-0 bg-[#FAF7FB]">
        <button
          type="button"
          onClick={handleNext}
          className={`w-full min-h-[50px] px-5 bg-[#6E4378] hover:bg-[#5A3563] active:scale-[0.99] text-white text-[15px] font-medium flex items-center justify-center gap-2 transition-all cursor-pointer ${btnRadius}`}
        >
          <span>{step === totalSteps - 1 ? 'Open my daily home' : 'Continue'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
