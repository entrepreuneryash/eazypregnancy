import React, { useState } from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { BrandWordmark } from './BrandArt';
import type { PlatformStyle } from '../types';

interface PhoneLoginProps {
  platform: PlatformStyle;
  onBack: () => void;
  onVerified: (phone: string) => void;
}

export function PhoneLogin({ platform, onBack, onVerified }: PhoneLoginProps) {
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phoneDigits, setPhoneDigits] = useState('9876543210');
  const [otp, setOtp] = useState('');
  const [demoCode, setDemoCode] = useState('');
  const [error, setError] = useState('');

  const btnRadius = platform === 'ios' ? 'rounded-2xl' : 'rounded-full';
  const inputRadius = platform === 'ios' ? 'rounded-xl' : 'rounded-lg';

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = phoneDigits.replace(/\D/g, '');
    if (cleaned.length !== 10) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    setError('');
    const generated = '482910';
    setDemoCode(generated);
    setOtp('');
    setStep('otp');
  };

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedOtp = otp.replace(/\D/g, '');
    if (cleanedOtp.length !== 6) {
      setError('Enter the 6-digit verification code.');
      return;
    }
    if (cleanedOtp !== demoCode) {
      setError(`Code does not match. Use the demo code shown above (${demoCode}).`);
      return;
    }
    setError('');
    onVerified(`+91 ${phoneDigits.slice(0, 5)} ${phoneDigits.slice(5)}`);
  };

  const formatDisplayPhone = (raw: string) => {
    const d = raw.replace(/\D/g, '').slice(0, 10);
    if (d.length <= 5) return d;
    return `${d.slice(0, 5)} ${d.slice(5)}`;
  };

  return (
    <div className="flex flex-col h-full bg-[#FAF7FB] text-[#2D2630]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 pt-3 pb-2 shrink-0">
        <button
          type="button"
          onClick={() => (step === 'otp' ? setStep('phone') : onBack())}
          aria-label="Go back"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#4F4554] hover:bg-[#EFE7F3] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <BrandWordmark size="sm" />
        <div className="w-[44px]" />
      </div>

      {/* Main content */}
      <div className="flex-1 overflow-y-auto px-5 pt-6 pb-8 flex flex-col justify-center">
        <div className="bg-white border border-[#EAE1EE] rounded-[24px] p-6">
          {step === 'phone' ? (
            <form onSubmit={handleSendOtp} className="space-y-5">
              <div>
                <h1 className="font-serif text-[26px] leading-[1.2] text-[#2D2630] mb-2">
                  Sign in calmly
                </h1>
                <p className="text-[14px] leading-[1.55] text-[#6B5F72]">
                  Enter your mobile number to receive a one-time code and continue to your stage plan.
                </p>
              </div>

              <div>
                <label
                  htmlFor="phone-input"
                  className="block text-[13px] font-medium text-[#4F4554] mb-2"
                >
                  Mobile number
                </label>
                <div
                  className={`flex items-center border border-[#DDD2E3] focus-within:border-[#6E4378] focus-within:ring-2 focus-within:ring-[#6E4378]/15 bg-[#FCFBFD] transition-all overflow-hidden ${inputRadius}`}
                >
                  <span className="px-3.5 py-3 text-[14px] font-medium text-[#4F4554] border-r border-[#EAE1EE] tabular-nums shrink-0">
                    +91
                  </span>
                  <input
                    id="phone-input"
                    type="tel"
                    inputMode="numeric"
                    value={formatDisplayPhone(phoneDigits)}
                    onChange={(e) =>
                      setPhoneDigits(e.target.value.replace(/\D/g, '').slice(0, 10))
                    }
                    placeholder="98765 43210"
                    className="w-full min-h-[48px] px-3.5 bg-transparent text-[15px] text-[#2D2630] tabular-nums placeholder:text-[#A99FB0] focus:outline-none"
                  />
                </div>
                {error && (
                  <p className="mt-2 text-[12.5px] text-[#9E3A4B] font-medium">
                    {error}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className={`w-full min-h-[50px] bg-[#6E4378] hover:bg-[#5A3563] active:scale-[0.99] text-white text-[15px] font-medium transition-all cursor-pointer ${btnRadius}`}
              >
                Send OTP
              </button>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-[#EEE7F1]" />
                <span className="mx-3 text-[12px] text-[#8C8093]">or</span>
                <div className="flex-grow border-t border-[#EEE7F1]" />
              </div>

              <button
                type="button"
                onClick={() => onVerified('+91 98765 43210')}
                className={`w-full min-h-[48px] border border-[#DDD2E3] hover:bg-[#FAF7FB] text-[#2D2630] text-[14px] font-medium transition-colors cursor-pointer ${btnRadius}`}
              >
                {platform === 'ios'
                  ? 'Continue with Apple'
                  : 'Continue with Google'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerify} className="space-y-5">
              <div>
                <h1 className="font-serif text-[26px] leading-[1.2] text-[#2D2630] mb-2">
                  Verify your code
                </h1>
                <p className="text-[14px] leading-[1.55] text-[#6B5F72]">
                  We sent a 6-digit code to{' '}
                  <span className="text-[#2D2630] font-medium tabular-nums">
                    +91 {formatDisplayPhone(phoneDigits)}
                  </span>
                  .
                </p>
              </div>

              {/* Quiet inline demo preview note so reviewers can proceed immediately */}
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-[#F3EDF5] rounded-xl text-[13px] text-[#4F4554]">
                <span>
                  Demo code:{' '}
                  <strong className="font-semibold text-[#4A2B52] tabular-nums tracking-wider">
                    {demoCode}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setOtp(demoCode);
                    setError('');
                  }}
                  className="text-[12.5px] font-medium text-[#6E4378] hover:underline whitespace-nowrap cursor-pointer"
                >
                  Auto-fill
                </button>
              </div>

              <div>
                <label
                  htmlFor="otp-input"
                  className="block text-[13px] font-medium text-[#4F4554] mb-2"
                >
                  6-digit OTP
                </label>
                <input
                  id="otp-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="• • • • • •"
                  className={`w-full min-h-[50px] px-4 border border-[#DDD2E3] focus:border-[#6E4378] focus:ring-2 focus:ring-[#6E4378]/15 bg-[#FCFBFD] text-center text-[20px] font-medium tracking-[0.45em] text-[#2D2630] tabular-nums focus:outline-none ${inputRadius}`}
                />
                {error && (
                  <p className="mt-2 text-[12.5px] text-[#9E3A4B] font-medium">
                    {error}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className={`w-full min-h-[50px] bg-[#6E4378] hover:bg-[#5A3563] active:scale-[0.99] text-white text-[15px] font-medium transition-all cursor-pointer ${btnRadius}`}
              >
                Verify & continue
              </button>

              <button
                type="button"
                onClick={() => setStep('phone')}
                className="w-full min-h-[40px] text-[13px] font-medium text-[#6B5F72] hover:text-[#2D2630] transition-colors cursor-pointer"
              >
                Change mobile number
              </button>
            </form>
          )}
        </div>

        <p className="mt-5 px-2 flex items-start justify-center gap-2 text-center text-[12px] leading-[1.5] text-[#7D7184]">
          <ShieldCheck className="w-4 h-4 text-[#6E4378] shrink-0 mt-0.5" />
          <span>
            This MVP stores your preferences and daily check-ins locally on your device.
          </span>
        </p>
      </div>
    </div>
  );
}
