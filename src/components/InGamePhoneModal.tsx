import React, { useEffect, useState } from 'react';
import {
  AFFINITY_TIER_LABELS,
  CASE_BOARD_LINKS,
  DIARY_CLUES_CATALOG,
  MYSTERY_CHAPTERS,
  ROMANCE_CHARACTERS,
  RomanceCharacterId,
  RomanceProgressDao,
  WORKSHOP_UPGRADES_CATALOG,
  WorkshopUpgradeKey,
  computeAffinityTier,
} from '../types/studioGameSchema';
import {
  applyWorkshopUpgrade,
  getCameraEffectiveSpecs,
  getEffectiveOnboardingTier,
  getWorkshopEffectiveBonuses,
  getWorkshopUpgradeCost,
  isPlayerFeatureUnlocked,
  resolveConsequencePenalty,
} from '../engine/RecLifeCycleManager';

import {
  evaluateSocialPressureGating,
  generateCampusGossip,
} from '../engine/SocialPressureEngine';
import { MEMORY_FRAGMENTS_CATALOG } from '../engine/MemoryFragmentsCatalog';
import { ARCHIVE_DATABASE } from './MidnightArchivesModal';
import { RetroAudioController } from '../engine/RetroAudioController';

export type PhoneTabId =
  | 'mystery'
  | 'gazette'
  | 'fragments'
  | 'archives'
  | 'workshop'
  | 'contacts'
  | 'clues'
  | 'apps'
  | 'rent';

export interface InGamePhoneModalProps {
  open: boolean;
  initialTab?: PhoneTabId;
  onClose: () => void;
  progress: RomanceProgressDao;
  audioController?: RetroAudioController;
  onUpdateProgress: (next: RomanceProgressDao, toastTitle?: string, toastDetail?: string) => void;
  onStartDialogue: (charId: RomanceCharacterId) => void;
  onLaunchMysteryChapter: (chapter: 1 | 2 | 3 | 4) => void;
  onLaunchConsequenceScene: () => void;
  onOpenCampusHub: () => void;
  onOpenNightHub: () => void;
  onOpenJoggingCombat: () => void;
  onOpenGallery: () => void;
  onOpenGiftShop: () => void;
  onOpenChatQuiz: () => void;
  onOpenCafeMemory: () => void;
  onOpenJournal: () => void;
  onOpenArchives: () => void;
  onOpenAliasModal?: () => void;
  onOpenCloudSave: () => void;
  onEnterNightInfiltration: () => void;
}

export const InGamePhoneModal: React.FC<InGamePhoneModalProps> = ({
  open,
  initialTab,
  onClose,
  progress,
  audioController,
  onUpdateProgress,
  onStartDialogue,
  onLaunchMysteryChapter,
  onLaunchConsequenceScene,
  onOpenCampusHub,
  onOpenNightHub,
  onOpenJoggingCombat,
  onOpenGallery,
  onOpenGiftShop,
  onOpenChatQuiz,
  onOpenCafeMemory,
  onOpenJournal,
  onOpenArchives,
  onOpenAliasModal,
  onOpenCloudSave,
  onEnterNightInfiltration,
}) => {
  const [activeTab, setActiveTab] = useState<PhoneTabId>(
    initialTab ?? (progress.consequenceState?.activePenalty ? 'rent' : 'mystery')
  );
  const [selectedCaseCharId, setSelectedCaseCharId] = useState<RomanceCharacterId>('yuna_pixel');
  const [latestGossip, setLatestGossip] = useState(() => generateCampusGossip(progress));

  useEffect(() => {
    if (!open) return;
    if (initialTab) {
      setActiveTab(initialTab);
    } else if (progress.consequenceState?.activePenalty) {
      setActiveTab('rent');
    }
  }, [open, initialTab, progress.consequenceState?.activePenalty]);

  if (!open) return null;

  const tier = getEffectiveOnboardingTier(progress);
  const penalty = progress.consequenceState?.activePenalty ?? null;
  const mystery = progress.mysteryArc ?? {
    currentChapter: 1,
    cluesFound: ['clue_yuna_delivery'],
    climaxUnlocked: false,
    resolvedEnding: null,
  };
  const alibiUnlock = isPlayerFeatureUnlocked(progress, 'daytime_alibi');
  const shopUnlock = isPlayerFeatureUnlocked(progress, 'campus_shop_jobs');
  const nightUnlock = isPlayerFeatureUnlocked(progress, 'night_infiltration');
  const portalUnlock = isPlayerFeatureUnlocked(progress, 'campustube_upload');

  const workshopBonuses = getWorkshopEffectiveBonuses(progress);
  const effectiveCamSpecs = getCameraEffectiveSpecs(
    progress.cameraGear,
    progress.stealthSkills,
    progress.rentState.vipTier,
    progress.workshopUpgrades
  );
  const stealthPoints = progress.stealthPoints ?? 0;

  const handleResolveQuick = (method: 'pay_debt' | 'alibi_scrub' | 'bail_recovery') => {
    const res = resolveConsequencePenalty(progress, method);
    onUpdateProgress(res.nextProgress, res.ok ? 'Pemulihan Berhasil' : 'Pemulihan Gagal', res.message);
  };

  const handleWorkshopUpgrade = (key: WorkshopUpgradeKey) => {
    const res = applyWorkshopUpgrade(progress, key);
    onUpdateProgress(
      res.nextProgress,
      res.ok ? 'Upgrade Workshop Berhasil!' : 'Upgrade Belum Bisa Dilakukan',
      res.message
    );
  };

  const tabs: Array<{ id: PhoneTabId; label: string; alert?: boolean }> = [
    { id: 'mystery', label: 'Kasus' },
    { id: 'gazette', label: 'Gazette' },
    { id: 'fragments', label: 'Memory Fragments' },
    { id: 'archives', label: 'Midnight Archives' },
    { id: 'workshop', label: 'Workshop' },
    { id: 'contacts', label: 'Kontak' },
    { id: 'clues', label: 'Clue' },
    { id: 'apps', label: 'Kampus' },
    { id: 'rent', label: 'Sewa', alert: Boolean(penalty || progress.rentState.overdue) },
  ];

  const selectedCaseLink =
    CASE_BOARD_LINKS.find((l) => l.charId === selectedCaseCharId) ?? CASE_BOARD_LINKS[0];
  const selectedCaseClue = DIARY_CLUES_CATALOG.find((c) => c.id === selectedCaseLink.clueId);
  const selectedCaseClueFound = Boolean(
    selectedCaseClue &&
      (progress.unlockedDiaryClues.includes(selectedCaseClue.id) ||
        mystery.cluesFound.includes(selectedCaseClue.id))
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm transition-opacity duration-200"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-[460px] flex-col overflow-hidden rounded-[26px] border-2 border-slate-700 bg-[#0c111d] text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Smartphone Notch & Status Bar */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/90 px-5 py-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-wider text-sky-400">
              CampusOS v4 · Hari #{progress.dayCount} · Tahap {tier}/3
            </p>
            <h3 className="text-sm font-bold text-white">Ponsel {progress.playerName}</h3>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-xs tabular-nums text-emerald-300" title="Stealth Points Workshop">
              {stealthPoints} SP
            </span>
            <span className="font-mono text-xs tabular-nums text-amber-300" title="Koin Saku">
              ¢{progress.allowanceCoins}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              Tutup
            </button>
          </div>
        </div>

        {/* Emergency Penalty Strip */}
        {penalty && (
          <div className="flex items-center justify-between gap-2 border-b border-rose-500/40 bg-rose-950/70 px-4 py-2 text-xs text-rose-100">
            <div>
              <p className="font-bold text-rose-300">
                Status Darurat: {penalty === 'rent_overdue' ? 'Sewa Menunggak' : penalty === 'heat_raid' ? 'Razia Heat 100%' : 'Tertangkap Patroli'}
              </p>
              <p className="text-[11px] text-rose-200/90">{progress.consequenceState.recoveryObjective}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onLaunchConsequenceScene();
              }}
              className="shrink-0 whitespace-nowrap rounded bg-rose-500 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-400"
            >
              Adegan Darurat
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex items-center overflow-x-auto border-b border-slate-800 bg-slate-900/70 scrollbar-none">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative min-h-[44px] px-3 py-2 text-center text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'border-b-2 border-sky-400 bg-slate-800/80 text-sky-300'
                  : tab.alert
                    ? 'text-rose-300 hover:text-rose-200'
                    : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.alert ? `! ${tab.label}` : tab.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
          {activeTab === 'mystery' && (
            <>
              {/* Interactive 5-Character Case Evidence Board */}
              <div className="rounded-xl border border-sky-500/35 bg-slate-950/90 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-sky-300">Peta Kasus Interaktif (5 Karakter)</h4>
                    <p className="text-[10px] text-slate-400">
                      Klik node tokoh untuk memeriksa motivasi &amp; koneksi ke Dewan Pengawas
                    </p>
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-amber-300 shrink-0">
                    {mystery.cluesFound.length}/5 Clue
                  </span>
                </div>

                {/* SVG Evidence Thread Graph */}
                <div className="relative h-44 w-full rounded-lg border border-slate-800 bg-[#080c15] overflow-hidden">
                  <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
                    {CASE_BOARD_LINKS.map((node) => {
                      const nextNode = CASE_BOARD_LINKS.find((n) => n.charId === node.linkedToCharId);
                      if (!nextNode) return null;
                      const foundA = mystery.cluesFound.includes(node.clueId) || progress.unlockedDiaryClues.includes(node.clueId);
                      const foundB = mystery.cluesFound.includes(nextNode.clueId) || progress.unlockedDiaryClues.includes(nextNode.clueId);
                      return (
                        <line
                          key={`${node.charId}_${nextNode.charId}`}
                          x1={node.xPct}
                          y1={node.yPct}
                          x2={nextNode.xPct}
                          y2={nextNode.yPct}
                          stroke={foundA && foundB ? '#38bdf8' : '#334155'}
                          strokeWidth="1.2"
                          strokeDasharray={foundA ? undefined : '2.2 2'}
                        />
                      );
                    })}
                    {/* Center link from Kaito to Observatory Climax */}
                    <line
                      x1={72}
                      y1={74}
                      x2={50}
                      y2={50}
                      stroke={mystery.climaxUnlocked ? '#f59e0b' : '#334155'}
                      strokeWidth="1.3"
                      strokeDasharray={mystery.climaxUnlocked ? undefined : '2 2'}
                    />
                  </svg>

                  {/* Center Mystery Climax Core */}
                  <div
                    className={`absolute -translate-x-1/2 -translate-y-1/2 rounded border px-1.5 py-0.5 text-[9px] font-mono font-bold ${
                      mystery.climaxUnlocked
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-slate-700 bg-slate-900/90 text-slate-400'
                    }`}
                    style={{ left: '50%', top: '50%' }}
                  >
                    KLIMAKS
                  </div>

                  {/* 5 Character Nodes */}
                  {CASE_BOARD_LINKS.map((node) => {
                    const ch = ROMANCE_CHARACTERS.find((c) => c.id === node.charId);
                    const found =
                      mystery.cluesFound.includes(node.clueId) ||
                      progress.unlockedDiaryClues.includes(node.clueId);
                    const isSelected = selectedCaseCharId === node.charId;
                    return (
                      <button
                        key={node.charId}
                        type="button"
                        onClick={() => setSelectedCaseCharId(node.charId)}
                        style={{ left: `${node.xPct}%`, top: `${node.yPct}%` }}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-lg border px-2 py-1 text-left transition-transform ${
                          isSelected
                            ? 'scale-105 border-amber-300 bg-slate-800 shadow-lg'
                            : found
                              ? 'border-emerald-400/70 bg-slate-900/95 hover:border-sky-300'
                              : 'border-slate-700 bg-slate-950/90 opacity-85 hover:border-slate-500'
                        }`}
                      >
                        <div className="flex items-center gap-1 text-[10px] font-bold">
                          <span
                            className="inline-block h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: ch?.color ?? '#38bdf8' }}
                          />
                          <span className="text-white">{ch?.name ?? node.charId}</span>
                        </div>
                        <div className={`font-mono text-[8px] ${found ? 'text-emerald-300' : 'text-slate-400'}`}>
                          {found ? 'BUKTI SAH' : 'TERKUNCI'}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Character Case Detail Card */}
                {(() => {
                  const selChar = ROMANCE_CHARACTERS.find((c) => c.id === selectedCaseLink.charId);
                  return (
                    <div className="rounded-lg border border-slate-800 bg-slate-900/85 p-2.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-white">
                          {selChar?.name} ·{' '}
                          <span className="font-normal text-slate-400">{selectedCaseLink.codename}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onStartDialogue(selectedCaseLink.charId);
                          }}
                          className="shrink-0 whitespace-nowrap rounded bg-sky-600 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-sky-500"
                        >
                          Temui {selChar?.name}
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-snug">
                        <strong className="text-sky-300">Motivasi:</strong> {selectedCaseLink.motive}
                      </p>
                      <p className="text-[11px] leading-snug text-amber-200/90">
                        <strong className="text-amber-300">Benang Kasus:</strong>{' '}
                        {selectedCaseClueFound && selectedCaseClue
                          ? selectedCaseClue.secretFact
                          : `${selectedCaseLink.connectionToMystery} (Target: ${selectedCaseLink.targetRoomLabel})`}
                      </p>
                    </div>
                  );
                })()}
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-300">Alur Pengenalan Kampus</span>
                  <span className="font-mono text-[11px] tabular-nums text-emerald-300">
                    Tahap {tier}/3
                  </span>
                </div>
                <ul className="mt-2 space-y-1.5 text-[11px] text-slate-300">
                  <li className="flex justify-between">
                    <span>Hari #1 · Kisah &amp; Dialog Kampus</span>
                    <span className="text-emerald-400">Aktif</span>
                  </li>
                  <li className="flex justify-between">
                    <span>Hari #2 · Alibi Siang, Toko &amp; Lensa</span>
                    <span className={tier >= 2 ? 'text-emerald-400' : 'text-slate-500'}>
                      {tier >= 2 ? 'Terbuka' : 'Buka Hari #2'}
                    </span>
                  </li>
                  <li className="flex justify-between">
                    <span>Hari #3 · Infiltrasi Malam &amp; CampusTube</span>
                    <span className={tier >= 3 ? 'text-emerald-400' : 'text-slate-500'}>
                      {tier >= 3 ? 'Terbuka' : 'Buka Hari #3'}
                    </span>
                  </li>
                </ul>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-100">Bab Misteri Kampus</h4>
                  <span className="font-mono text-[11px] tabular-nums text-sky-300">
                    Bab {mystery.currentChapter}/4
                  </span>
                </div>

                {MYSTERY_CHAPTERS.map((ch) => {
                  const unlocked =
                    mystery.currentChapter >= ch.chapter ||
                    (mystery.cluesFound.length >= ch.requiredClues && progress.dayCount >= ch.requiredDay);
                  const isClimax = ch.chapter === 4;
                  const canPlayClimax = isClimax && (mystery.climaxUnlocked || unlocked);
                  return (
                    <div
                      key={ch.chapter}
                      className={`rounded-xl border p-3 ${
                        unlocked
                          ? 'border-sky-500/35 bg-slate-900/90'
                          : 'border-slate-800/80 bg-slate-950/60 opacity-75'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-white">{ch.title}</p>
                          <p className="text-[10px] text-slate-400">{ch.subtitle}</p>
                        </div>
                        <span className="shrink-0 font-mono text-[10px] text-amber-300">
                          {unlocked ? 'TERBUKA' : `Butuh ${ch.requiredClues} Clue · H#${ch.requiredDay}`}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">{ch.summary}</p>
                      {unlocked && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onLaunchMysteryChapter(ch.chapter);
                          }}
                          className={`mt-2.5 w-full rounded-lg py-1.5 text-[11px] font-bold transition-colors ${
                            isClimax
                              ? canPlayClimax
                                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                                : 'bg-slate-800 text-slate-400'
                              : 'bg-sky-600 text-white hover:bg-sky-500'
                          }`}
                        >
                          {isClimax
                            ? mystery.resolvedEnding
                              ? 'Putar Ulang Bab Klimaks'
                              : 'Mulai Bab Klimaks (Observatorium)'
                            : `Lihat Adegan Bab ${ch.chapter}`}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {activeTab === 'workshop' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-emerald-500/35 bg-slate-900/90 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-emerald-300">Workshop Gadget Stealth</h4>
                    <p className="text-[10px] text-slate-400">
                      Gunakan Stealth Points (SP) hasil foto bukti &amp; infiltrasi malam
                    </p>
                  </div>
                  <div className="rounded-lg border border-emerald-400/50 bg-emerald-950/60 px-2.5 py-1 text-right">
                    <div className="font-mono text-xs font-bold tabular-nums text-emerald-200">
                      {stealthPoints} SP
                    </div>
                    <div className="text-[9px] text-emerald-400">Saldo Tersedia</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-slate-800 bg-slate-950/70 p-2 font-mono text-[10px] tabular-nums">
                  <div className="text-sky-200">
                    Viewfinder: {workshopBonuses.viewfinderMaxDurationSec.toFixed(1)}d
                  </div>
                  <div className="text-emerald-200">
                    Zona Fokus: ±{workshopBonuses.viewfinderTolerance}
                  </div>
                  <div className="text-amber-200">
                    Baterai Maks: {effectiveCamSpecs.maxBattery}%
                  </div>
                  <div className="text-purple-200">
                    Muatan Taktis: +{workshopBonuses.extraTacticalCharges}
                  </div>
                </div>
              </div>

              {WORKSHOP_UPGRADES_CATALOG.map((up) => {
                const curLv = progress.workshopUpgrades?.[up.key] ?? 0;
                const isMax = curLv >= up.maxLevel;
                const cost = getWorkshopUpgradeCost(up.key, curLv);
                const canAfford = !isMax && stealthPoints >= cost;
                return (
                  <div
                    key={up.key}
                    className="rounded-xl border border-slate-800 bg-slate-900/85 p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-white">{up.title}</p>
                        <p className="text-[11px] text-slate-300">{up.subtitle}</p>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] font-bold tabular-nums text-sky-300">
                        Lv.{curLv}/{up.maxLevel}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded bg-slate-950 overflow-hidden">
                      <div
                        className="h-full bg-emerald-400 transition-all duration-200"
                        style={{ width: `${(curLv / up.maxLevel) * 100}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 gap-y-1 pt-0.5">
                      <span className="font-mono text-[10px] text-emerald-300 leading-snug">
                        {up.effectPerLevel}
                      </span>
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => handleWorkshopUpgrade(up.key)}
                        className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-[11px] font-bold font-mono tabular-nums transition-colors ${
                          isMax
                            ? 'bg-slate-800 text-slate-400 cursor-default'
                            : canAfford
                              ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {isMax ? 'MAKSIMAL' : `Upgrade (-${cost} SP)`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'contacts' && (
            <div className="space-y-2.5">
              {ROMANCE_CHARACTERS.map((ch) => {
                const aff = progress.affectionMap[ch.id] ?? 0;
                const tierKey = computeAffinityTier(aff);
                const tierMeta = AFFINITY_TIER_LABELS[tierKey];
                const relEntry = progress.relationshipAffinity?.[ch.id];
                const isAngry = Boolean(progress.angryCharacters?.[ch.id]);
                return (
                  <div
                    key={ch.id}
                    className="rounded-xl border border-slate-800 bg-slate-900/80 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-white">
                          {ch.name} <span className="font-normal text-slate-400">· {ch.role}</span>
                        </p>
                        <p className="text-[11px]" style={{ color: tierMeta.color }}>
                          Afinitas: {tierMeta.label} ({aff}%){isAngry ? ' · Sedang Marah' : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onStartDialogue(ch.id);
                        }}
                        className="shrink-0 whitespace-nowrap rounded-lg bg-sky-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-sky-500"
                      >
                        Bicara
                      </button>
                    </div>
                    {relEntry && relEntry.memoryNotes.length > 0 && (
                      <p className="mt-1.5 rounded bg-slate-950/70 px-2.5 py-1.5 text-[11px] text-slate-300">
                        Kenangan: {relEntry.memoryNotes[0]}
                      </p>
                    )}
                    <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-slate-400">
                      <span>Interaksi: {relEntry?.totalInteractions ?? 0}</span>
                      <span>Hadiah: {relEntry?.giftCount ?? 0}</span>
                      <span>Rute Rahasia: {relEntry?.unlockedSecretRoutes.length ?? 0}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'clues' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/80 p-3">
                <div>
                  <p className="font-bold text-white">Arsip Petunjuk &amp; Riwayat</p>
                  <p className="text-[11px] text-slate-400">
                    Vantage: {progress.discoveredVantageIds.length} · Foto REC: {progress.capturedMediaQueue.length}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenJournal();
                  }}
                  className="shrink-0 whitespace-nowrap rounded-lg bg-slate-800 px-3 py-1.5 text-[11px] font-bold text-sky-300 hover:bg-slate-700"
                >
                  Buka Jurnal
                </button>
              </div>
              {DIARY_CLUES_CATALOG.map((clue) => {
                const found =
                  progress.unlockedDiaryClues.includes(clue.id) ||
                  mystery.cluesFound.includes(clue.id);
                return (
                  <div
                    key={clue.id}
                    className={`rounded-xl border p-3 ${
                      found ? 'border-emerald-500/35 bg-slate-900/85' : 'border-slate-800 bg-slate-950/60 opacity-65'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-white">{found ? clue.title : 'Petunjuk Terkunci'}</p>
                      <span className="font-mono text-[10px] text-slate-400">
                        {found ? 'TERUNGKAP' : 'BELUM'}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-300">
                      {found ? clue.secretFact : `Lokasi petunjuk: ${clue.locationHint}`}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'apps' && (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCampusHub();
                }}
                className="flex flex-col items-start rounded-xl border border-slate-700 bg-slate-900 p-3 text-left hover:border-sky-500/60"
              >
                <span className="font-bold text-white">Kampus &amp; Alibi</span>
                <span className="mt-1 text-[10px] text-slate-400">
                  {alibiUnlock.unlocked ? 'Alibi, Part-Time, Toko & Sewa' : 'Toko & Sewa (Alibi buka H#2)'}
                </span>
              </button>

              <button
                type="button"
                disabled={!nightUnlock.unlocked}
                onClick={() => {
                  onClose();
                  onEnterNightInfiltration();
                }}
                className={`flex flex-col items-start rounded-xl border p-3 text-left ${
                  nightUnlock.unlocked
                    ? 'border-amber-500/50 bg-amber-950/30 hover:border-amber-400'
                    : 'cursor-not-allowed border-slate-800 bg-slate-950/60 opacity-60'
                }`}
              >
                <span className="font-bold text-amber-300">Misi REC Malam</span>
                <span className="mt-1 text-[10px] text-slate-400">
                  {nightUnlock.unlocked ? 'Susup 5 ruangan target' : nightUnlock.reason}
                </span>
              </button>

              <button
                type="button"
                disabled={!portalUnlock.unlocked}
                onClick={() => {
                  onClose();
                  onOpenNightHub();
                }}
                className={`flex flex-col items-start rounded-xl border p-3 text-left ${
                  portalUnlock.unlocked
                    ? 'border-sky-500/40 bg-slate-900 hover:border-sky-400'
                    : 'cursor-not-allowed border-slate-800 bg-slate-950/60 opacity-60'
                }`}
              >
                <span className="font-bold text-sky-300">CampusTube &amp; DSLR</span>
                <span className="mt-1 text-[10px] text-slate-400">
                  {portalUnlock.unlocked ? 'Unggah foto & upgrade gear' : portalUnlock.reason}
                </span>
              </button>

              <button
                type="button"
                disabled={!shopUnlock.unlocked}
                onClick={() => {
                  onClose();
                  onOpenJoggingCombat();
                }}
                className={`flex flex-col items-start rounded-xl border p-3 text-left ${
                  shopUnlock.unlocked
                    ? 'border-emerald-500/40 bg-slate-900 hover:border-emerald-400'
                    : 'cursor-not-allowed border-slate-800 bg-slate-950/60 opacity-60'
                }`}
              >
                <span className="font-bold text-emerald-300">Jogging &amp; Kombat</span>
                <span className="mt-1 text-[10px] text-slate-400">
                  {shopUnlock.unlocked ? 'Latih Dexterity & Stamina' : shopUnlock.reason}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenGiftShop();
                }}
                className="flex flex-col items-start rounded-xl border border-slate-700 bg-slate-900 p-3 text-left hover:border-rose-400/60"
              >
                <span className="font-bold text-rose-300">Toko Hadiah</span>
                <span className="mt-1 text-[10px] text-slate-400">Beli hadiah favorit NPC</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenGallery();
                }}
                className="flex flex-col items-start rounded-xl border border-slate-700 bg-slate-900 p-3 text-left hover:border-indigo-400/60"
              >
                <span className="font-bold text-indigo-300">Galeri CG &amp; Foto</span>
                <span className="mt-1 text-[10px] text-slate-400">
                  {progress.unlockedEndings.length} Ending · {progress.capturedMediaQueue.length} Foto
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenChatQuiz();
                }}
                className="flex flex-col items-start rounded-xl border border-slate-700 bg-slate-900 p-3 text-left hover:border-sky-400/60"
              >
                <span className="font-bold text-slate-100">Kuis Obrolan</span>
                <span className="mt-1 text-[10px] text-slate-400">Tambah afeksi lewat dialog</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenJournal();
                }}
                className="flex flex-col items-start rounded-xl border border-sky-500/50 bg-sky-950/40 p-3 text-left hover:border-sky-400"
              >
                <span className="font-bold text-sky-300">Jurnal Hubungan</span>
                <span className="mt-1 text-[10px] text-slate-400">Linimasa risiko &amp; afeksi 5 NPC</span>
              </button>

              {onOpenAliasModal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAliasModal();
                  }}
                  className="flex flex-col items-start rounded-xl border border-amber-500/50 bg-amber-950/35 p-3 text-left hover:border-amber-400"
                >
                  <span className="font-bold text-amber-300">Alias &amp; Kostum</span>
                  <span className="mt-1 text-[10px] text-slate-400">
                    Ganti penyamaran sosial/stealth
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenArchives();
                }}
                className="flex flex-col items-start rounded-xl border border-indigo-500/50 bg-indigo-950/40 p-3 text-left hover:border-indigo-400"
              >
                <span className="font-bold text-indigo-300">Midnight Archives</span>
                <span className="mt-1 text-[10px] text-slate-400">
                  Log audio &amp; berkas terdekripsi
                </span>
              </button>
            </div>
          )}

          {activeTab === 'gazette' && (() => {
            const pressureStatus = evaluateSocialPressureGating(progress);
            const headlines = progress.campusGazetteLog ?? [];
            return (
              <div className="space-y-3 font-mono text-xs">
                <div className="bg-amber-950/30 border border-amber-500/40 p-3.5 rounded-xl space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-amber-300 font-extrabold text-xs uppercase tracking-wider">
                      Campus Gazette · Hari #{progress.dayCount}
                    </h3>
                    <span className="text-[11px] font-bold tabular-nums text-rose-300">
                      Tekanan {pressureStatus.pressureScore}%
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300">
                    Status Sosial: {pressureStatus.tierLabel} · Kecurigaan {progress.exposureRate ?? 0}%
                  </p>
                  {pressureStatus.restrictionReason && (
                    <p className="text-[11px] text-rose-300 font-semibold">
                      {pressureStatus.restrictionReason}
                    </p>
                  )}
                  {pressureStatus.socialPerkLabel && (
                    <p className="text-[11px] text-emerald-300">{pressureStatus.socialPerkLabel}</p>
                  )}
                </div>

                {/* Live Campus Gossip Widget */}
                <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-xl space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] text-sky-400 font-bold uppercase tracking-widest">
                      Bisikan Campus Gossip
                    </span>
                    <button
                      type="button"
                      onClick={() => setLatestGossip(generateCampusGossip(progress))}
                      className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-sky-300"
                    >
                      Segarkan Gosip
                    </button>
                  </div>
                  {latestGossip && (
                    <div>
                      <p
                        className={`font-bold text-xs ${
                          latestGossip.isHelpfulClue ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {latestGossip.headline}
                      </p>
                      <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                        {latestGossip.message}
                      </p>
                    </div>
                  )}
                </div>

                {/* Dynamic Action-Driven Headlines */}
                <div className="space-y-2">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest block">
                    Berita Aksi Terbaru ({headlines.length})
                  </span>
                  {headlines.map((item) => (
                    <div
                      key={item.id}
                      className={`border p-3 rounded-xl space-y-1 ${
                        item.category === 'blunder'
                          ? 'bg-rose-950/25 border-rose-500/40'
                          : item.category === 'heist'
                            ? 'bg-emerald-950/20 border-emerald-500/40'
                            : 'bg-slate-900 border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                        <span>
                          Hari #{item.dayCount} · {item.timestamp}
                        </span>
                        <span className="font-bold text-amber-300">{item.impactLabel}</span>
                      </div>
                      <h4 className="text-white font-bold text-xs">{item.headline}</h4>
                      <p className="text-slate-300 text-[11px] leading-snug">{item.summary}</p>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {activeTab === 'fragments' && (() => {
            const unlockedIds = progress.unlockedMemoryFragments ?? [];
            return (
              <div className="space-y-3 font-mono text-xs">
                <div className="rounded-xl border border-sky-500/35 bg-sky-950/25 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-sky-300">Memory Fragments</p>
                    <span className="tabular-nums font-bold text-amber-300">
                      {unlockedIds.length}/{MEMORY_FRAGMENTS_CATALOG.length} Terbuka
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-300 font-['DM_Sans']">
                    Potret karakter atau titik bukti [Space] di lokasi kampus untuk memulihkan potongan ingatan masa lalu.
                  </p>
                </div>
                {MEMORY_FRAGMENTS_CATALOG.map((frag) => {
                  const unlocked = unlockedIds.includes(frag.id);
                  return (
                    <div
                      key={frag.id}
                      className={`rounded-xl border p-3 space-y-2 ${
                        unlocked
                          ? 'border-amber-500/40 bg-slate-900'
                          : 'border-slate-800 bg-slate-950/60 opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-[10px] uppercase tracking-wider text-sky-400 block">
                            {frag.locationLabel}
                          </span>
                          <span className="font-bold text-white text-xs block truncate">
                            {unlocked ? frag.title : 'Fragmen Memori Terkunci'}
                          </span>
                        </div>
                        {unlocked && (
                          <button
                            type="button"
                            onClick={() => audioController?.playMemoryFragmentTone(frag.freqs)}
                            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold whitespace-nowrap shrink-0"
                          >
                            Putar Memori
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed font-['DM_Sans']">
                        {unlocked
                          ? frag.clueText
                          : `Ambil foto di ${frag.locationLabel} untuk menyingkap fragmen ini.`}
                      </p>
                      {unlocked && (
                        <p className="text-[10px] text-sky-300 border-t border-slate-800 pt-1.5">
                          Snipet Audio: {frag.audioPromptLabel}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })()}

          {activeTab === 'archives' && (() => {
            const decryptedIds = progress.decryptedArchiveIds ?? ['arch_1'];
            const unlockedCount = ARCHIVE_DATABASE.filter(
              (e) => decryptedIds.includes(e.id) || progress.dayCount >= e.unlockedDay
            ).length;
            return (
              <div className="space-y-3 font-mono text-xs">
                <div className="flex items-center justify-between gap-2 rounded-xl border border-indigo-500/40 bg-indigo-950/30 p-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-indigo-300">Midnight Archives</p>
                      <span className="tabular-nums text-[11px] text-amber-300 font-bold">
                        {unlockedCount}/{ARCHIVE_DATABASE.length}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 font-['DM_Sans']">
                      Catatan investigasi CaseMap, log audio &amp; berkas terdekripsi hasil penyusupan.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenArchives();
                    }}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-[11px] font-bold text-white whitespace-nowrap shrink-0"
                  >
                    Layar Penuh
                  </button>
                </div>
                {ARCHIVE_DATABASE.map((entry) => {
                  const unlocked =
                    decryptedIds.includes(entry.id) || progress.dayCount >= entry.unlockedDay;
                  return (
                    <div
                      key={entry.id}
                      className={`rounded-xl border p-3 space-y-2 ${
                        unlocked
                          ? 'border-indigo-500/40 bg-slate-900'
                          : 'border-slate-800 bg-slate-950/60 opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-[10px] uppercase tracking-wider text-indigo-300 block">
                            {entry.category === 'audio_log' ? 'LOG AUDIO' : 'BERKAS TERDEKRIPSI'} · H#{entry.unlockedDay}
                          </span>
                          <span className="font-bold text-white text-xs block truncate">
                            {entry.title}
                          </span>
                        </div>
                        {unlocked && entry.category === 'audio_log' && (
                          <button
                            type="button"
                            onClick={() => audioController?.playArchiveAudioLog(entry.audioSeed)}
                            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold whitespace-nowrap shrink-0"
                          >
                            Putar Log
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-300 whitespace-pre-wrap leading-relaxed font-['DM_Sans']">
                        {unlocked ? entry.transcript : `Terkunci: ${entry.unlockHint}`}
                      </p>
                    </div>
                  );
                })}
              </div>
            );
          })()}

          {activeTab === 'rent' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-800 bg-slate-900/85 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white">Tagihan Sewa Pekan #{progress.rentState.weekNumber}</span>
                  <span className="font-mono font-bold tabular-nums text-amber-300">
                    ¢{progress.rentState.rentAmount}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  Jatuh tempo: Hari #{progress.rentState.dueDayCount} · Heat Saat Ini: {progress.alibiHeatRisk ?? 0}%
                </p>
              </div>

              {penalty ? (
                <div className="space-y-2 rounded-xl border border-rose-500/40 bg-rose-950/30 p-3">
                  <p className="font-bold text-rose-300">Pemulihan Konsekuensi Darurat</p>
                  <p className="text-[11px] text-rose-100">{progress.consequenceState.recoveryObjective}</p>
                  <div className="grid grid-cols-1 gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleResolveQuick('pay_debt')}
                      className="rounded-lg bg-emerald-600 px-3 py-2 text-left text-[11px] font-bold text-white hover:bg-emerald-500"
                    >
                      {penalty === 'rent_overdue'
                        ? `Lunasi Sewa Sekarang (¢${progress.rentState.rentAmount})`
                        : 'Bayar Denda Pemulihan (¢35)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveQuick('alibi_scrub')}
                      className="rounded-lg bg-sky-600 px-3 py-2 text-left text-[11px] font-bold text-white hover:bg-sky-500"
                    >
                      Susun Alibi Pembelaan (-18⚡ Stamina, Heat -32%)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveQuick('bail_recovery')}
                      className="rounded-lg bg-slate-700 px-3 py-2 text-left text-[11px] font-bold text-slate-100 hover:bg-slate-600"
                    >
                      Ajukan Surat Pernyataan &amp; Tenggang (-15⚡ Stamina)
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3 text-[11px] text-emerald-200">
                  Status keamanan dan sewa asrama aman. Tidak ada segel akses aktif.
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCloudSave();
                }}
                className="w-full rounded-xl border border-sky-500/40 bg-sky-950/40 py-2.5 text-center font-bold text-sky-300 hover:bg-sky-900/50"
              >
                Sinkronkan CloudSave Firestore
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
