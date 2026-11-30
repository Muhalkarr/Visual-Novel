import React from 'react';
import { Clock, Heart, KeyRound, ShieldAlert, Sparkles, UserCheck, X } from 'lucide-react';
import {
  AFFINITY_TIER_LABELS,
  CASE_BOARD_LINKS,
  ROMANCE_CHARACTERS,
  RomanceProgressDao,
  computeAffinityTier,
} from '../types/studioGameSchema';
import { ALIAS_IDENTITIES } from './AliasIdentityModal';

interface RelationshipJournalModalProps {
  open: boolean;
  progress: RomanceProgressDao;
  onClose: () => void;
}

export const RelationshipJournalModal: React.FC<RelationshipJournalModalProps> = ({
  open,
  progress,
  onClose,
}) => {
  if (!open) return null;

  const history = progress.interactionHistory ?? [];
  const activeAlias =
    ALIAS_IDENTITIES.find((a) => a.id === (progress.activeAliasId ?? 'casual_student')) ??
    ALIAS_IDENTITIES[0];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-[#121118] border-2 border-sky-500/40 rounded-2xl w-full max-w-3xl max-h-[88vh] flex flex-col shadow-[0_0_30px_rgba(56,189,248,0.2)] font-mono text-slate-200 overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 bg-[#181622] border-b border-sky-500/30 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Heart className="w-6 h-6 text-rose-500 animate-pulse shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-lg font-bold text-white tracking-wider truncate">
                Jurnal Hubungan &amp; Linimasa Risiko
              </h2>
              <p className="text-[11px] text-sky-300 flex items-center gap-1.5 truncate">
                <UserCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Alias: {activeAlias.name} · 5 Target Investigasi</span>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white bg-slate-800/80 border border-slate-700 shrink-0"
            aria-label="Tutup Jurnal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5">
          {/* Character Affinity Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {ROMANCE_CHARACTERS.map((ch) => {
              const aff = progress.affectionMap[ch.id] ?? 30;
              const jeal = progress.jealousyMap?.[ch.id] ?? 0;
              const tierInfo = AFFINITY_TIER_LABELS[computeAffinityTier(aff)];
              const link = CASE_BOARD_LINKS.find((l) => l.charId === ch.id);
              const clueUnlocked =
                Boolean(link) &&
                ((progress.unlockedDiaryClues ?? []).includes(link!.clueId) ||
                  (progress.mysteryArc?.cluesFound ?? []).includes(link!.clueId));
              const isAngry = Boolean(progress.angryCharacters?.[ch.id]);

              return (
                <div
                  key={ch.id}
                  className={`rounded-xl border p-3 flex flex-col items-center text-center transition-colors ${
                    isAngry
                      ? 'bg-rose-950/25 border-rose-500/50'
                      : 'bg-[#181622] border-slate-800'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-full bg-slate-900 border flex items-center justify-center font-bold mb-1.5 ${
                      isAngry
                        ? 'border-rose-500 text-rose-300 animate-bounce'
                        : aff >= 65
                          ? 'border-amber-400 text-amber-300'
                          : 'border-sky-500/40 text-sky-300'
                    }`}
                  >
                    {ch.name[0]}
                  </div>
                  <h3 className="text-xs font-bold text-white truncate w-full">{ch.name}</h3>
                  <div className="text-[11px] font-semibold tabular-nums mt-1 flex items-center gap-1 text-rose-400">
                    <Heart
                      className={`w-3 h-3 fill-rose-500 text-rose-500 ${
                        aff >= 65 ? 'animate-ping' : ''
                      }`}
                    />
                    <span>{aff}%</span>
                  </div>
                  <span className="text-[10px] mt-0.5" style={{ color: tierInfo.color }}>
                    {tierInfo.label}
                  </span>
                  {clueUnlocked && (
                    <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-emerald-300">
                      <KeyRound className="w-3 h-3" /> Clue Terkait
                    </span>
                  )}
                  {jeal > 0 && (
                    <span className="text-[10px] text-amber-400 mt-0.5">Cemburu {jeal}%</span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Timeline / Interaction History */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-widest text-sky-400 mb-3 flex items-center gap-2">
              <Clock className="w-4 h-4" /> Linimasa Pilihan &amp; Konsekuensi Nyata
            </h3>
            {history.length === 0 ? (
              <div className="p-8 rounded-xl text-center text-slate-500 border border-dashed border-slate-800 text-xs">
                Belum ada catatan interaksi atau pilihan dialog tercatat. Mulai berbicara dengan karakter!
              </div>
            ) : (
              <div className="space-y-2">
                {history.map((entry) => {
                  const isNegative = entry.affectionDelta < 0;
                  const isRisky =
                    isNegative ||
                    /CURIGA|TUDUH|PAKSA|DESAK|GERTAK|ABAIKAN|RISIKO/i.test(entry.actionLabel);
                  return (
                    <div
                      key={entry.id}
                      className={`p-3 rounded-xl border flex items-start justify-between gap-3 ${
                        isRisky
                          ? 'border-rose-500/40 bg-rose-950/20'
                          : 'border-slate-800 bg-[#181622]'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`p-2 rounded-lg mt-0.5 border shrink-0 ${
                            isRisky
                              ? 'border-rose-500 text-rose-400 bg-rose-950/50 animate-pulse'
                              : 'border-sky-500/60 text-sky-400 bg-sky-950/50'
                          }`}
                        >
                          {isRisky ? (
                            <ShieldAlert className="w-4 h-4" />
                          ) : (
                            <Sparkles className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-white">{entry.characterName}</span>
                            {isRisky && (
                              <span className="text-[10px] font-bold text-rose-300">
                                · Pilihan Berisiko
                              </span>
                            )}
                            <span className="text-[10px] text-slate-400 tabular-nums">
                              Hari #{entry.dayCount} · {entry.timestamp}
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 mt-1 break-words">{entry.actionLabel}</p>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-bold tabular-nums shrink-0 ${
                          isNegative ? 'text-rose-400' : 'text-emerald-400'
                        }`}
                      >
                        {entry.affectionDelta > 0 ? `+${entry.affectionDelta}%` : `${entry.affectionDelta}%`}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
