import React, { useEffect, useRef, useState } from 'react';
import { ShieldAlert, Zap } from 'lucide-react';

interface StealthQteOverlayProps {
  active: boolean;
  contextLabel?: string;
  onSuccess: () => void;
  onFailure: () => void;
}

const QTE_KEYS = ['SPACE', 'ENTER', 'E', 'F'];

export const StealthQteOverlay: React.FC<StealthQteOverlayProps> = ({
  active,
  contextLabel,
  onSuccess,
  onFailure,
}) => {
  const [targetKey, setTargetKey] = useState<string>('SPACE');
  const [timeLeft, setTimeLeft] = useState<number>(100);
  const resolvedRef = useRef(false);
  const onSuccessRef = useRef(onSuccess);
  const onFailureRef = useRef(onFailure);
  onSuccessRef.current = onSuccess;
  onFailureRef.current = onFailure;

  useEffect(() => {
    if (!active) return;
    resolvedRef.current = false;
    const randomKey = QTE_KEYS[Math.floor(Math.random() * QTE_KEYS.length)];
    setTargetKey(randomKey);
    let remaining = 100;
    setTimeLeft(remaining);

    const timer = window.setInterval(() => {
      remaining = Math.max(0, remaining - 5);
      setTimeLeft(remaining);
      if (remaining <= 0) {
        window.clearInterval(timer);
        if (!resolvedRef.current) {
          resolvedRef.current = true;
          onFailureRef.current();
        }
      }
    }, 100);

    const handleKeyDown = (e: KeyboardEvent) => {
      const pressed =
        e.key.toUpperCase() === randomKey || (randomKey === 'SPACE' && e.code === 'Space');
      if (pressed && !resolvedRef.current) {
        e.preventDefault();
        resolvedRef.current = true;
        window.clearInterval(timer);
        onSuccessRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [active]);

  if (!active) return null;

  const triggerSuccess = () => {
    if (resolvedRef.current) return;
    resolvedRef.current = true;
    onSuccessRef.current();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#121118] border-2 border-rose-500 w-full max-w-md rounded-2xl p-6 flex flex-col items-center text-center shadow-[0_0_40px_rgba(244,63,94,0.4)] font-mono text-slate-200">
        <ShieldAlert className="w-11 h-11 text-rose-500 animate-bounce mb-2" />
        <h2 className="text-lg font-extrabold text-white tracking-widest uppercase">
          STEALTH QTE DARURAT!
        </h2>
        <p className="text-xs text-rose-200 mt-1 leading-relaxed">
          {contextLabel ||
            'Patroli mendekat! Tekan tombol atau ketuk tombol reaksi cepat sebelum tertangkap.'}
        </p>

        <div className="my-5 px-8 py-4 rounded-xl bg-rose-950/60 border-2 border-rose-500 text-rose-300 text-3xl font-black tracking-widest animate-pulse">
          [{targetKey}]
        </div>

        {/* Timer Bar */}
        <div className="w-full bg-slate-900 border border-slate-700 rounded-full h-3 mb-4 overflow-hidden">
          <div
            className="bg-rose-500 h-full transition-all duration-100"
            style={{ width: `${timeLeft}%` }}
          />
        </div>

        <button
          onClick={triggerSuccess}
          type="button"
          className="w-full min-h-[48px] rounded-xl py-3 bg-rose-600 hover:bg-rose-500 active:scale-[0.98] text-white font-bold text-sm tracking-wider border border-rose-400 flex items-center justify-center gap-2 transition-transform"
        >
          <Zap className="w-4 h-4" />
          <span>REAKSI CEPAT (TAP / KLIK)</span>
        </button>
      </div>
    </div>
  );
};
