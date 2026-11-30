/**
 * ObjectiveBanner: Floating HUD widget displaying active mission objectives
 * and mystery chapter status with one-click access to CaseMapOverlay.
 */

import React from 'react';
import { Crosshair, Sparkles } from 'lucide-react';
import { RomanceProgressDao } from '../types/studioGameSchema';
import { getActiveStoryObjective } from '../engine/RecLifeCycleManager';

export interface ObjectiveBannerProps {
  progress: RomanceProgressDao;
  onOpenCaseMap: () => void;
  className?: string;
}

export const ObjectiveBanner: React.FC<ObjectiveBannerProps> = ({
  progress,
  onOpenCaseMap,
  className = '',
}) => {
  const objective = getActiveStoryObjective(progress);

  return (
    <button
      type="button"
      onClick={onOpenCaseMap}
      className={`group flex items-center justify-between gap-3 rounded-xl border border-sky-400/50 bg-[#0a0f1d]/90 px-3.5 py-2 text-left backdrop-blur-md hover:border-sky-300 hover:bg-[#12182b] transition-all shadow-xl ${className}`}
      title="Klik untuk membuka Peta Kasus Interaktif"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="rounded-lg bg-sky-500/20 border border-sky-400/40 p-1.5 text-sky-300 shrink-0">
          <Crosshair className="w-4 h-4 group-hover:rotate-45 transition-transform" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-wider text-sky-300">
            <span>{objective.tag}</span>
            <span className="text-slate-500">·</span>
            <span className="text-amber-300 tabular-nums">{objective.progressText}</span>
          </div>
          <p className="text-xs font-bold text-white truncate">
            {objective.title} <span className="font-normal text-slate-300">· {objective.detail}</span>
          </p>
        </div>
      </div>
      <span className="shrink-0 whitespace-nowrap rounded-lg border border-sky-400/40 bg-sky-950/60 px-2.5 py-1 font-mono text-[10px] text-sky-200 group-hover:bg-sky-900/60">
        Peta Kasus
      </span>
    </button>
  );
};
