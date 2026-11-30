/**
 * CaseMapOverlay: Interactive dashboard connecting 5 character mystery nodes,
 * investigation status, stealth evidence progress, and clue linking.
 */

import React, { useState } from 'react';
import { Camera, CheckCircle2, Crosshair, Lock, MapPin, Sparkles, X } from 'lucide-react';
import {
  CASE_BOARD_LINKS,
  DIARY_CLUES_CATALOG,
  ROMANCE_CHARACTERS,
  RomanceCharacterId,
  RomanceProgressDao,
} from '../types/studioGameSchema';

export interface CaseMapOverlayProps {
  open: boolean;
  onClose: () => void;
  progress: RomanceProgressDao;
  onStartDialogue: (charId: RomanceCharacterId) => void;
  onOpenNightInfiltration: () => void;
}

export const CaseMapOverlay: React.FC<CaseMapOverlayProps> = ({
  open,
  onClose,
  progress,
  onStartDialogue,
  onOpenNightInfiltration,
}) => {
  const [selectedCharId, setSelectedCharId] = useState<RomanceCharacterId>('yuna_pixel');

  if (!open) return null;

  const mystery = progress.mysteryArc ?? {
    currentChapter: 1,
    cluesFound: ['clue_yuna_delivery'],
    climaxUnlocked: false,
    resolvedEnding: null,
  };

  const selectedLink =
    CASE_BOARD_LINKS.find((l) => l.charId === selectedCharId) ?? CASE_BOARD_LINKS[0];
  const selectedChar = ROMANCE_CHARACTERS.find((c) => c.id === selectedCharId);
  const selectedClue = DIARY_CLUES_CATALOG.find((c) => c.id === selectedLink.clueId);
  const clueFound = Boolean(
    selectedClue &&
      (progress.unlockedDiaryClues.includes(selectedClue.id) ||
        mystery.cluesFound.includes(selectedClue.id))
  );
  const affinity = progress.affectionMap[selectedCharId] ?? 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border-2 border-sky-500/60 bg-[#080c16] text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/90 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Crosshair className="w-5 h-5 text-sky-400" />
            <div>
              <h3 className="text-base font-bold text-white">Peta Kasus &amp; Investigasi Kampus</h3>
              <p className="text-[11px] text-sky-300">
                Hubungkan petunjuk stealth malam dengan dialog VN interaktif
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs tabular-nums text-amber-300">
              Clue: {mystery.cluesFound.length}/5 · Bab {mystery.currentChapter}/4
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 md:grid-cols-12 flex-1 overflow-hidden">
          {/* Left: SVG Evidence Map */}
          <div className="relative md:col-span-7 bg-[#05080e] p-4 flex flex-col justify-between border-r border-slate-800/80">
            <div className="relative flex-1 rounded-xl border border-slate-800 bg-[#080e1b] overflow-hidden min-h-[260px]">
              <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
                {CASE_BOARD_LINKS.map((node) => {
                  const nextNode = CASE_BOARD_LINKS.find((n) => n.charId === node.linkedToCharId);
                  if (!nextNode) return null;
                  const fA = mystery.cluesFound.includes(node.clueId) || progress.unlockedDiaryClues.includes(node.clueId);
                  const fB = mystery.cluesFound.includes(nextNode.clueId) || progress.unlockedDiaryClues.includes(nextNode.clueId);
                  return (
                    <line
                      key={`${node.charId}_${nextNode.charId}`}
                      x1={node.xPct}
                      y1={node.yPct}
                      x2={nextNode.xPct}
                      y2={nextNode.yPct}
                      stroke={fA && fB ? '#38bdf8' : '#334155'}
                      strokeWidth="1.5"
                      strokeDasharray={fA ? undefined : '2.5 2'}
                    />
                  );
                })}
                {/* Center Observatory Climax link */}
                <line
                  x1={72}
                  y1={74}
                  x2={50}
                  y2={50}
                  stroke={mystery.climaxUnlocked ? '#f59e0b' : '#334155'}
                  strokeWidth="1.5"
                  strokeDasharray={mystery.climaxUnlocked ? undefined : '2 2'}
                />
              </svg>

              {/* Center Climax Marker */}
              <div
                className={`absolute -translate-x-1/2 -translate-y-1/2 rounded border px-2 py-1 text-[10px] font-mono font-bold shadow ${
                  mystery.climaxUnlocked
                    ? 'border-amber-400 bg-amber-500/25 text-amber-200 animate-pulse'
                    : 'border-slate-700 bg-slate-900/90 text-slate-400'
                }`}
                style={{ left: '50%', top: '50%' }}
              >
                OBSERVATORIUM (KLIMAKS)
              </div>

              {/* Character Nodes */}
              {CASE_BOARD_LINKS.map((link) => {
                const cDef = ROMANCE_CHARACTERS.find((c) => c.id === link.charId);
                const found =
                  mystery.cluesFound.includes(link.clueId) ||
                  progress.unlockedDiaryClues.includes(link.clueId);
                const isSel = selectedCharId === link.charId;
                const aff = progress.affectionMap[link.charId] ?? 0;
                return (
                  <button
                    key={link.charId}
                    type="button"
                    onClick={() => setSelectedCharId(link.charId)}
                    style={{ left: `${link.xPct}%`, top: `${link.yPct}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-xl border p-2.5 text-left transition-transform shadow-lg ${
                      isSel
                        ? 'scale-110 border-amber-400 bg-slate-800 ring-2 ring-amber-400/50'
                        : found
                          ? 'border-emerald-400/80 bg-slate-900/95 hover:border-sky-300'
                          : 'border-slate-700 bg-slate-950/90 opacity-85 hover:border-slate-500'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: cDef?.color ?? '#38bdf8' }}
                      />
                      <span className="text-white">{cDef?.name}</span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-2 font-mono text-[9px]">
                      <span className={found ? 'text-emerald-300' : 'text-slate-400'}>
                        {found ? 'CLUE VALID' : 'TERKUNCI'}
                      </span>
                      <span className="text-rose-300">{aff}%</span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>Klik node untuk inspeksi mendalam</span>
              <button
                type="button"
                onClick={onOpenNightInfiltration}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/20 border border-amber-400/50 px-3 py-1 text-amber-200 hover:bg-amber-500/30"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Misi Infiltrasi Malam</span>
              </button>
            </div>
          </div>

          {/* Right: Selected Character Details & Clue Link */}
          <div className="md:col-span-5 bg-slate-900/90 p-4 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                <div>
                  <h4 className="font-bold text-white text-base">{selectedChar?.name}</h4>
                  <p className="text-xs text-sky-300">{selectedLink.codename}</p>
                </div>
                <div className="text-right">
                  <span className="font-mono text-xs font-bold text-rose-300">{affinity}% Afinitas</span>
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 space-y-1">
                  <span className="font-bold text-sky-400">Motivasi Tokoh:</span>
                  <p className="text-slate-300 leading-relaxed">{selectedLink.motive}</p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 space-y-1">
                  <span className="font-bold text-amber-300">Koneksi Misteri:</span>
                  <p className="text-slate-300 leading-relaxed">{selectedLink.connectionToMystery}</p>
                </div>

                <div
                  className={`rounded-xl border p-3 space-y-1 ${
                    clueFound
                      ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                      : 'border-slate-800 bg-slate-950/80 text-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>Status Petunjuk (Clue):</span>
                    <span>{clueFound ? 'TERUNGKAP' : 'BELUM DITEMUKAN'}</span>
                  </div>
                  <p className="text-[11px] leading-relaxed">
                    {clueFound && selectedClue
                      ? selectedClue.secretFact
                      : `Lokasi target malam: ${selectedLink.targetRoomLabel}. Lakukan infiltrasi untuk memotret bukti rahasia.`}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartDialogue(selectedCharId);
                }}
                className="rounded-xl bg-sky-600 py-2.5 text-xs font-bold text-white hover:bg-sky-500 transition-colors"
              >
                Temui {selectedChar?.name}
              </button>
              <button
                type="button"
                onClick={onOpenNightInfiltration}
                className="rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-700 transition-colors"
              >
                Susup Kamar Malam
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
