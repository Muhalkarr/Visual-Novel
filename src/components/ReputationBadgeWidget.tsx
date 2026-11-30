import React from 'react';
import { Award, ShieldAlert, Sparkles, TrendingUp, Zap } from 'lucide-react';
import { RomanceProgressDao } from '../types/studioGameSchema';

export type ReputationTierId = 'newbie' | 'viral' | 'infamous';

export interface ReputationTierDef {
  id: ReputationTierId;
  name: string;
  minCoins: number;
  campusTubeBoostPct: number;
  nightVisionBatteryBonusPct: number;
  guardSuspicionReductionPct: number;
  badgeColor: string;
  badgeBg: string;
  borderClass: string;
  description: string;
}

export const REPUTATION_TIERS: ReputationTierDef[] = [
  {
    id: 'newbie',
    name: 'Newbie Paparazzi',
    minCoins: 0,
    campusTubeBoostPct: 0,
    nightVisionBatteryBonusPct: 0,
    guardSuspicionReductionPct: 0,
    badgeColor: 'text-slate-300',
    badgeBg: 'bg-slate-800/80',
    borderClass: 'border-slate-600/50',
    description: 'Fotografer pemula kampus · Standar operasional.',
  },
  {
    id: 'viral',
    name: 'Viral Scoop Master',
    minCoins: 251,
    campusTubeBoostPct: 15,
    nightVisionBatteryBonusPct: 20,
    guardSuspicionReductionPct: 10,
    badgeColor: 'text-sky-300',
    badgeBg: 'bg-sky-950/80',
    borderClass: 'border-sky-500/50',
    description: 'Klip unggahan mulai trending · +15% Payout & +20% Durasi Baterai.',
  },
  {
    id: 'infamous',
    name: 'Infamous Ghost Legend',
    minCoins: 1000,
    campusTubeBoostPct: 30,
    nightVisionBatteryBonusPct: 40,
    guardSuspicionReductionPct: 25,
    badgeColor: 'text-rose-300',
    badgeBg: 'bg-rose-950/80',
    borderClass: 'border-rose-500/50',
    description: 'Legenda bayangan kampus · +30% Payout, +40% Baterai & -25% Heat.',
  },
];

export function getPlayerReputationTier(
  totalCoins: number,
  stealthActionsCount: number
): ReputationTierDef {
  if (totalCoins >= 1000 || stealthActionsCount >= 15) {
    return REPUTATION_TIERS[2]; // Infamous
  }
  if (totalCoins >= 251 || stealthActionsCount >= 5) {
    return REPUTATION_TIERS[1]; // Viral
  }
  return REPUTATION_TIERS[0]; // Newbie
}

interface ReputationBadgeWidgetProps {
  progress: RomanceProgressDao;
  stealthActionsCount?: number;
  compact?: boolean;
}

export const ReputationBadgeWidget: React.FC<ReputationBadgeWidgetProps> = ({
  progress,
  stealthActionsCount = 0,
  compact = false,
}) => {
  const coins = progress.allowanceCoins + Math.round(progress.totalCampusTubeViews / 120);
  const tier = getPlayerReputationTier(coins, stealthActionsCount);

  if (compact) {
    return (
      <div
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg ${tier.badgeBg} border ${tier.borderClass} ${tier.badgeColor} text-xs font-mono font-bold shadow-sm`}
        title={`${tier.name} · ${tier.description}`}
      >
        <Award className="w-3.5 h-3.5" />
        <span>{tier.name}</span>
        {tier.id !== 'newbie' && (
          <span className="text-[10px] px-1 py-0.2 rounded bg-white/10">
            +{tier.campusTubeBoostPct}%
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className={`p-3.5 rounded-xl ${tier.badgeBg} border ${tier.borderClass} space-y-2 shadow-lg backdrop-blur-sm`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className={`p-2 rounded-lg bg-black/40 border ${tier.borderClass} ${tier.badgeColor}`}>
            <Award className="w-4 h-4" />
          </div>
          <div>
            <div className={`text-xs font-bold uppercase tracking-wider ${tier.badgeColor}`}>
              {tier.name}
            </div>
            <div className="text-[11px] text-slate-300">{tier.description}</div>
          </div>
        </div>
        <div className="text-right font-mono text-xs tabular-nums text-slate-200">
          <div>¢{coins} Koin</div>
          <div className="text-[10px] text-slate-400">{stealthActionsCount} Aksi</div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-[10px] font-mono text-slate-300 text-center">
        <div className="p-1.5 rounded bg-black/30 border border-white/5">
          <div className="text-emerald-400 font-bold">+{tier.campusTubeBoostPct}%</div>
          <div>Bonus Payout</div>
        </div>
        <div className="p-1.5 rounded bg-black/30 border border-white/5">
          <div className="text-sky-400 font-bold">+{tier.nightVisionBatteryBonusPct}%</div>
          <div>Durasi Baterai</div>
        </div>
        <div className="p-1.5 rounded bg-black/30 border border-white/5">
          <div className="text-purple-400 font-bold">-{tier.guardSuspicionReductionPct}%</div>
          <div>Suspicion Rate</div>
        </div>
      </div>
    </div>
  );
};
