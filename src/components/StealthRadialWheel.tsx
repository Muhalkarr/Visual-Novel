import React from 'react';

export type StealthRadialGadgetAction =
  | 'emp'
  | 'decoy'
  | 'smoke'
  | 'viewfinder'
  | 'spy_cam'
  | 'ghost_replay';

export interface StealthRadialWheelProps {
  open: boolean;
  onClose: () => void;
  onSelect: (action: StealthRadialGadgetAction) => void;
  empCount: number;
  decoyCount: number;
  smokeCount: number;
  viewfinderActive: boolean;
  spyCamUnlocked: boolean;
  ghostReplayUnlocked: boolean;
  ghostReplayActive: boolean;
}

interface RadialSliceDef {
  id: StealthRadialGadgetAction;
  label: string;
  hotkey: string;
  detail: string;
  angleDeg: number;
  disabled?: boolean;
  active?: boolean;
}

export const StealthRadialWheel: React.FC<StealthRadialWheelProps> = ({
  open,
  onClose,
  onSelect,
  empCount,
  decoyCount,
  smokeCount,
  viewfinderActive,
  spyCamUnlocked,
  ghostReplayUnlocked,
  ghostReplayActive,
}) => {
  if (!open) return null;

  const slices: RadialSliceDef[] = [
    {
      id: 'viewfinder',
      label: viewfinderActive ? 'Keluar Lensa' : 'Viewfinder',
      hotkey: 'V',
      detail: 'Mode Bidik REC',
      angleDeg: -90,
      active: viewfinderActive,
    },
    {
      id: 'emp',
      label: 'EMP Pulse',
      hotkey: 'Q',
      detail: `${empCount}x muatan`,
      angleDeg: -30,
      disabled: empCount <= 0,
    },
    {
      id: 'decoy',
      label: 'Audio Decoy',
      hotkey: 'G',
      detail: `${decoyCount}x muatan`,
      angleDeg: 30,
      disabled: decoyCount <= 0,
    },
    {
      id: 'smoke',
      label: 'Bom Asap',
      hotkey: 'F',
      detail: `${smokeCount}x muatan`,
      angleDeg: 90,
      disabled: smokeCount <= 0,
    },
    {
      id: 'spy_cam',
      label: 'Kamera Intai',
      hotkey: 'C',
      detail: spyCamUnlocked ? 'Pasang di Posisi' : 'Buka Hari #3',
      angleDeg: 150,
      disabled: !spyCamUnlocked,
    },
    {
      id: 'ghost_replay',
      label: ghostReplayActive ? 'Stop Hantu' : 'Replay Hantu',
      hotkey: 'R',
      detail: ghostReplayUnlocked ? 'Jejak Rute Terbaik' : 'Buka Hari #3',
      angleDeg: 210,
      disabled: !ghostReplayUnlocked,
      active: ghostReplayActive,
    },
  ];

  const radius = 122;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/65 backdrop-blur-[2px] transition-opacity duration-200"
      onClick={onClose}
    >
      <div
        className="relative h-[340px] w-[340px] select-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Outer Ring Guide */}
        <div className="pointer-events-none absolute inset-6 rounded-full border border-dashed border-sky-400/35 bg-slate-950/40" />

        {/* Center Hub */}
        <button
          type="button"
          onClick={onClose}
          className="absolute left-1/2 top-1/2 flex h-24 w-24 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-2 border-slate-600 bg-slate-900/95 text-center shadow-xl transition-transform duration-150 hover:scale-105"
        >
          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-sky-400">
            Gadget
          </span>
          <span className="mt-0.5 text-xs font-bold text-white">Roda Taktis</span>
          <span className="mt-0.5 font-mono text-[9px] text-slate-400">[Tab] Tutup</span>
        </button>

        {/* Radial Nodes */}
        {slices.map((s) => {
          const rad = (s.angleDeg * Math.PI) / 180;
          const x = Math.cos(rad) * radius;
          const y = Math.sin(rad) * radius;
          return (
            <button
              key={s.id}
              type="button"
              disabled={s.disabled}
              onClick={() => {
                onSelect(s.id);
                onClose();
              }}
              style={{
                transform: `translate(calc(-50% + ${x}px), calc(-50% + ${y}px))`,
              }}
              className={`absolute left-1/2 top-1/2 flex w-[108px] flex-col items-center rounded-xl border px-2.5 py-2 text-center shadow-lg transition-all duration-150 ${
                s.disabled
                  ? 'cursor-not-allowed border-slate-800 bg-slate-900/75 text-slate-500 opacity-65'
                  : s.active
                    ? 'border-amber-400 bg-amber-950/90 text-amber-200 hover:scale-105'
                    : 'border-slate-700 bg-slate-900/95 text-slate-100 hover:scale-105 hover:border-sky-400'
              }`}
            >
              <span className="font-mono text-[10px] font-bold text-sky-400">[{s.hotkey}]</span>
              <span className="mt-0.5 whitespace-nowrap text-[11px] font-bold">{s.label}</span>
              <span className="font-mono text-[9px] tabular-nums text-slate-400">{s.detail}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
