import React, { useEffect, useRef, useState } from 'react';
import { ShieldAlert, Zap } from 'lucide-react';

interface GlitchedHeartOverlayProps {
  fxType: 'glitched_heart' | 'tense_shutter' | null;
  onDone?: () => void;
}

export const GlitchedHeartOverlay: React.FC<GlitchedHeartOverlayProps> = ({ fxType, onDone }) => {
  const [active, setActive] = useState(false);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    if (fxType) {
      setActive(true);
      const timer = window.setTimeout(() => {
        setActive(false);
        onDoneRef.current?.();
      }, 1400);
      return () => window.clearTimeout(timer);
    }
    setActive(false);
  }, [fxType]);

  if (!active || !fxType) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-50 flex items-center justify-center overflow-hidden animate-shake">
      {/* Red Vignette Distortion Border */}
      <div className="absolute inset-0 border-[12px] border-rose-600/70 shadow-[inset_0_0_80px_rgba(225,29,72,0.8)] pointer-events-none" />

      {fxType === 'glitched_heart' && (
        <div className="absolute inset-0 bg-rose-950/50 animate-pulse flex flex-col items-center justify-center backdrop-blur-[2px]">
          <div className="text-rose-400 font-mono text-2xl md:text-4xl font-extrabold tracking-widest uppercase flex items-center gap-3 drop-shadow-[0_0_20px_rgba(244,63,94,0.9)] animate-bounce">
            <Zap className="w-10 h-10 animate-spin text-rose-500" />
            GLITCHED HEART · RISKY CHOICE!
          </div>
          <p className="text-rose-200 font-mono text-sm mt-2">Kecurigaan NPC & Jealousy meningkat tajam.</p>
        </div>
      )}

      {fxType === 'tense_shutter' && (
        <div className="absolute inset-0 bg-amber-950/50 animate-pulse flex flex-col items-center justify-center backdrop-blur-[2px]">
          <div className="text-amber-400 font-mono text-2xl md:text-4xl font-extrabold tracking-widest uppercase flex items-center gap-3 drop-shadow-[0_0_20px_rgba(245,158,11,0.9)]">
            <ShieldAlert className="w-10 h-10 animate-ping text-amber-500" />
            TENSE SHUTTER · SCREEN SHAKE!
          </div>
          <p className="text-amber-200 font-mono text-sm mt-2">Pilihan dialog berisiko tinggi / deteksi stealth.</p>
        </div>
      )}
    </div>
  );
};
