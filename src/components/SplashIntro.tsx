import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { BrandCrownIcon } from './BrandMark';
import type { Language } from '../types';
import { getTranslations } from '../i18n';

const SPLASH_BACKDROP = '/src/assets/images/game_genshin_horizon_1798194856404.webp';

export function SplashIntro({ lang, onDone }: { lang: Language; onDone: () => void }) {
  const [exiting, setExiting] = useState(false);
  const t = getTranslations(lang);

  useEffect(() => {
    const exitTimer = window.setTimeout(() => setExiting(true), 2150);
    const doneTimer = window.setTimeout(onDone, 2650);
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onDone]);

  const handleSkip = () => {
    setExiting(true);
    window.setTimeout(onDone, 360);
  };

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-between overflow-hidden px-6 py-12 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        exiting ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
      }`}
      role="dialog"
      aria-label="RIM AZUMI"
    >
      {/* Dreamy pastel sky gaming backdrop */}
      <img
        src={SPLASH_BACKDROP}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full scale-105 object-cover blur-[6px]"
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(169,144,245,0.48) 0%, rgba(244,167,212,0.46) 52%, rgba(126,184,255,0.52) 100%)',
        }}
      />

      {/* Top Skip */}
      <div className="relative z-10 flex w-full max-w-md justify-end">
        <button
          type="button"
          onClick={handleSkip}
          className="rounded-full border border-white/60 bg-white/30 px-4 py-1.5 text-xs font-semibold text-white backdrop-blur-xl transition-transform hover:bg-white/45 active:scale-95"
        >
          {t.skipIntro}
        </button>
      </div>

      {/* Centered Crown + Wordmark Glass Emblem */}
      <div className="relative z-10 flex flex-col items-center text-center">
        <div className="animate-glass-float relative overflow-hidden rounded-[40px] border border-white/65 bg-white/22 px-10 py-9 shadow-[0_30px_80px_rgba(92,58,164,0.28),inset_0_1.5px_0_rgba(255,255,255,0.85)] backdrop-blur-2xl">
          <div className="animate-sheen pointer-events-none absolute inset-y-0 w-24 bg-gradient-to-r from-transparent via-white/45 to-transparent" />

          <div className="mx-auto mb-2 flex justify-center drop-shadow-[0_6px_16px_rgba(245,189,96,0.55)]">
            <BrandCrownIcon size={58} golden />
          </div>

          <h1
            dir="ltr"
            className="font-display text-4xl font-extrabold tracking-[0.14em] text-white drop-shadow-[0_4px_20px_rgba(104,64,176,0.4)] sm:text-5xl"
          >
            RIM
            <span className="block -mt-0.5 bg-gradient-to-b from-white via-[#ffe8f6] to-[#e4d5ff] bg-clip-text text-transparent">
              AZUMI
            </span>
          </h1>

          <p className="mt-3 text-sm font-semibold tracking-wide text-white/95 drop-shadow-sm">
            {t.splashTagline}
          </p>

          <div className="mt-4 flex justify-center text-white/90">
            <Sparkles className="h-5 w-5 drop-shadow-[0_0_10px_rgba(255,255,255,0.8)]" />
          </div>
        </div>
      </div>

      {/* Glowing Liquid Progress Bar (matches reference bottom bar) */}
      <div className="relative z-10 w-full max-w-[240px]">
        <div className="h-2 w-full overflow-hidden rounded-full bg-white/35 p-0.5 backdrop-blur-md shadow-inner">
          <div className="animate-progress-fill h-full w-full rounded-full bg-gradient-to-r from-[#ff77bf] via-white to-[#89ceff] shadow-[0_0_14px_rgba(255,255,255,0.9)]" />
        </div>
      </div>
    </div>
  );
}
