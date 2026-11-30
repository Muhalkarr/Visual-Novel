import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  CloudFog,
  CloudRain,
  Crosshair,
  Eye,
  Flame,
  Heart,
  HeartHandshake,
  MapPin,
  Moon,
  Radio,
  Sliders,
} from 'lucide-react';
import {
  applyApologyGift,
  applyPeaceDate,
  DynamicEnvironmentState,
  getActiveStoryObjective,
} from '../engine/RecLifeCycleManager';
import {
  DIARY_CLUES_CATALOG,
  NightRumorDef,
  ROMANCE_CAMPUS_SCHEMA,
  ROMANCE_CHARACTERS,
  RomanceCharacterId,
  RomanceProgressDao,
  StudioModulePrefs,
  VANTAGE_SPOTS_CATALOG,
} from '../types/studioGameSchema';
import {
  calculateNightRumorProbability,
  computeStaminaStakeSuccessPct,
  resolveNightRumorStaminaStake,
  rollNightRumorEvent,
} from '../engine/NightRumorEngine';
import { MiniGameMode } from '../engine/MiniGameModule';
import {
  CHIPTUNE_TRACKS,
  ChiptuneTrackId,
  RetroAudioController,
  RetroAudioSnapshot,
} from '../engine/RetroAudioController';
import { VisualNovelPortraitManager } from '../engine/VisualNovelPortraitManager';
import {
  RelationshipSnapshot,
  TimeSlotKey,
  VisualNovelRelationshipEngine,
} from '../engine/VisualNovelRelationshipEngine';
import { ActiveEmergentEvent } from '../engine/EmergentEventsEngine';
import {
  CampusGossipEntry,
  evaluateSocialPressureGating,
  generateCampusGossip,
} from '../engine/SocialPressureEngine';
import { WEATHER_SYSTEM_CONFIGS } from '../engine/WeatherSystem';
import { PixelDialogueOverlay } from './PixelDialogueOverlay';

interface PixelVnStageProps {
  relEngine: VisualNovelRelationshipEngine;
  relSnapshot: RelationshipSnapshot;
  portraitManager?: VisualNovelPortraitManager;
  audioController?: RetroAudioController;
  activeRoomId: string;
  slotKey: TimeSlotKey;
  studioPrefs: StudioModulePrefs;
  environment?: DynamicEnvironmentState;
  photoCount: number;
  show2dDebugDrawer: boolean;
  activeEmergentEvent?: ActiveEmergentEvent | null;
  onCompleteEmergentEvent?: (event: ActiveEmergentEvent) => void;
  onSelectRoom: (roomId: string) => void;
  onLaunchMiniGame: (mode: MiniGameMode, charId: RomanceCharacterId) => void;
  onOpenRelationshipDashboard: () => void;
  onOpenHistoryLog: () => void;
  onOpenJournalModal?: () => void;
  onOpenArchivesModal?: () => void;
  onOpenAliasModal?: () => void;
  onOpenWeekendCalendar: () => void;
  onOpenGiftShop: () => void;
  onOpenGallery: () => void;
  onOpenCgMemoryGallery?: () => void;
  onOpenChiptuneMixer?: () => void;
  onOpenCampusLifeHub?: () => void;
  onOpenNightCameraHub?: () => void;
  onOpenJoggingCombat?: () => void;
  onOpenCloudSave?: () => void;
  offlineQueueCount?: number;
  onOpenStudioSettings: () => void;
  onToggle2dDebugDrawer: () => void;
  onSwitchToStealth: () => void;
  onRestNextDay: () => void;
  onSnapMemoryPhoto: () => void;
  onUpdateProgress?: (next: RomanceProgressDao) => void;
  onToast?: (title: string, detail: string, tone: 'info' | 'success' | 'warning') => void;
  studioModeEnabled?: boolean;
  onOpenPhone?: () => void;
  onOpenCaseBoard?: () => void;
  onOpenCaseMap?: () => void;
  unreadPhoneCount?: number;
  autoSaveLabel?: string | null;
  onLaunchConsequenceScene?: () => void;
}

export const PixelVnStage: React.FC<PixelVnStageProps> = ({
  relEngine,
  relSnapshot,
  portraitManager: externalPortraitManager,
  audioController,
  activeRoomId,
  slotKey,
  studioPrefs,
  environment,
  photoCount,
  show2dDebugDrawer,
  activeEmergentEvent = null,
  autoSaveLabel = null,
  onCompleteEmergentEvent,
  onSelectRoom,
  onLaunchMiniGame,
  onOpenRelationshipDashboard,
  onOpenHistoryLog,
  onOpenJournalModal,
  onOpenArchivesModal,
  onOpenAliasModal,
  onOpenWeekendCalendar,
  onOpenGiftShop,
  onOpenGallery,
  onOpenCgMemoryGallery,
  onOpenChiptuneMixer,
  onOpenCampusLifeHub,
  onOpenNightCameraHub,
  onOpenJoggingCombat,
  onOpenCloudSave,
  offlineQueueCount = 0,
  onOpenStudioSettings,
  onToggle2dDebugDrawer,
  onSwitchToStealth,
  onRestNextDay,
  onSnapMemoryPhoto,
  onUpdateProgress,
  onToast,
  studioModeEnabled = false,
  onOpenPhone,
  onOpenCaseBoard,
  onOpenCaseMap,
  unreadPhoneCount = 0,
  onLaunchConsequenceScene,
}) => {
  const { progress } = relSnapshot;
  const [showScheduleDrawer, setShowScheduleDrawer] = useState(false);
  const [showDiaryDrawer, setShowDiaryDrawer] = useState(false);
  const [gossipEntry, setGossipEntry] = useState<CampusGossipEntry | null>(null);
  const [activeRumorEvent, setActiveRumorEvent] = useState<{
    rumor: NightRumorDef;
    openerLine: string;
  } | null>(null);
  const [rumorOutcomeText, setRumorOutcomeText] = useState<string | null>(null);
  const [audioSnap, setAudioSnap] = useState<RetroAudioSnapshot>(() =>
    audioController
      ? audioController.getSnapshot()
      : {
          bgmPlaying: false,
          currentTrackId: 'campus_morning',
          currentTrackTitle: CHIPTUNE_TRACKS.campus_morning.title,
          playlistIndex: 0,
          playlistLength: 5,
          playlistAutoAdvance: true,
          crossfading: false,
          muted: false,
          bgmVolume: 0.75,
          sfxVolume: 0.8,
          masterVolume: 0.75,
        }
  );

  useEffect(() => {
    if (!audioController) return;
    return audioController.subscribe(setAudioSnap);
  }, [audioController]);

  useEffect(() => {
    audioController?.syncTrackToContext(activeRoomId, slotKey);
  }, [audioController, activeRoomId, slotKey]);

  const activeWeather = environment?.weather ?? progress.weatherPreference ?? 'clear';
  useEffect(() => {
    const weatherCfg = WEATHER_SYSTEM_CONFIGS[activeWeather] ?? WEATHER_SYSTEM_CONFIGS.clear;
    audioController?.syncWeatherAmbient(activeWeather, true, weatherCfg.ambientIntensity);
  }, [audioController, activeWeather]);

  const activeObjective = useMemo(() => getActiveStoryObjective(progress), [progress]);
  const pressureStatus = useMemo(() => evaluateSocialPressureGating(progress), [progress]);

  const fallbackPortraitManager = useMemo(
    () => (externalPortraitManager ? null : new VisualNovelPortraitManager(true)),
    [externalPortraitManager]
  );
  const portraitManager = externalPortraitManager ?? fallbackPortraitManager!;

  const rumorProb = useMemo(
    () => calculateNightRumorProbability(progress, slotKey),
    [progress, slotKey]
  );

  useEffect(() => {
    if (slotKey !== 'night' && slotKey !== 'evening') return;
    const rolled = rollNightRumorEvent(progress, slotKey, activeRoomId);
    if (rolled.triggered && rolled.rumor) {
      setActiveRumorEvent({ rumor: rolled.rumor, openerLine: rolled.openerLine });
      setRumorOutcomeText(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRoomId, slotKey]);

  const handleTriggerManualRumor = () => {
    const rolled = rollNightRumorEvent(progress, slotKey, activeRoomId, { forceTrigger: true });
    if (rolled.rumor) {
      audioController?.playMenuSelect('confirm');
      setActiveRumorEvent({ rumor: rolled.rumor, openerLine: rolled.openerLine });
      setRumorOutcomeText(null);
    }
  };

  const handleResolveRumorStake = (rumorId: string, stakeOptionId: string) => {
    const res = resolveNightRumorStaminaStake(progress, rumorId, stakeOptionId);
    if (!res.ok) {
      audioController?.playMenuSelect('back');
      onToast?.('Stamina Tidak Cukup', res.message, 'warning');
      return;
    }

    onUpdateProgress?.(res.nextProgress);
    setActiveRumorEvent(null);
    setRumorOutcomeText(res.message);

    if (res.succeeded) {
      audioController?.playEventFanfare();
      onToast?.(
        'Rumor Malam Terverifikasi!',
        `${res.message} · Jadwal patroli target kini melambat di mode Stealth!`,
        'success'
      );
    } else {
      audioController?.playMenuSelect('hover');
      onToast?.('Taruhan Rumor Gagal', res.message, 'info');
    }
  };

  const handleRollGossip = () => {
    audioController?.playMenuSelect('confirm');
    const nextGossip = generateCampusGossip(progress);
    setGossipEntry(nextGossip);
  };

  return (
    <div className="pixel-brick-bg border border-[#2b2738] rounded-b-xl shadow-2xl overflow-hidden select-none">
      {/* Single-Row Scrollable Campus Location Selector + Compact Schedule/Studio Toggle */}
      <div className="px-2 sm:px-5 py-2 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
        {ROMANCE_CAMPUS_SCHEMA.rooms.map((rm) => {
          const active = rm.id === activeRoomId;
          const charsHere = ROMANCE_CHARACTERS.filter(
            (c) => c.schedule[slotKey].roomId === rm.id
          );
          return (
            <button
              key={rm.id}
              type="button"
              onClick={() => {
                audioController?.playMenuSelect('confirm');
                onSelectRoom(rm.id);
              }}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-mono transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#2a253a] border-amber-400 text-amber-200 font-bold'
                  : 'bg-[#16141d] border-[#302c3d] text-slate-300 hover:text-white'
              }`}
            >
              <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: rm.accent }} />
              <span>{rm.name}</span>
              {charsHere.length > 0 && (
                <span className="text-[10px] text-rose-300">
                  ({charsHere.map((c) => c.name).join(', ')})
                </span>
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setShowScheduleDrawer((v) => !v)}
          className={`min-h-[40px] px-2.5 py-1.5 rounded-lg border text-xs font-mono inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
            showScheduleDrawer
              ? 'bg-sky-500/20 border-sky-400 text-sky-200'
              : 'bg-[#16141d] border-[#302c3d] text-slate-300 hover:text-white'
          }`}
          title="Lihat Jadwal 24 Jam 5 Karakter"
        >
          <Calendar className="w-3.5 h-3.5 text-sky-300" />
          <span>Jadwal</span>
        </button>

        {studioModeEnabled && (
          <>
            <button
              type="button"
              onClick={() => setShowDiaryDrawer((v) => !v)}
              className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-[#181524] border border-purple-400/50 text-[11px] font-mono text-purple-200 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Clue ({(progress.unlockedDiaryClues ?? []).length}/{DIARY_CLUES_CATALOG.length})</span>
            </button>
            <button
              type="button"
              onClick={handleTriggerManualRumor}
              className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-[#181524] border border-purple-400/50 text-[11px] font-mono text-purple-200 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Rumor ({rumorProb.totalProbabilityPct}%)</span>
            </button>
            {audioController && (
              <select
                aria-label="Pilih Track Chiptune BGM"
                value={audioSnap.currentTrackId}
                onChange={(e) => {
                  const nextId = e.target.value as ChiptuneTrackId;
                  if (!audioSnap.bgmPlaying) audioController.startBgm(nextId);
                  else audioController.crossfadeTo(nextId, 1.2);
                }}
                className="min-h-[40px] bg-[#09080c] border border-[#3e3a4d] rounded-lg px-2 py-1 text-[11px] font-mono text-emerald-200 shrink-0"
              >
                {audioController.getAvailableTracks().map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.title}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={onOpenStudioSettings}
              className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-[#181524] border border-sky-400/50 text-[11px] font-mono text-sky-200 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Studio</span>
            </button>
            <button
              type="button"
              onClick={onToggle2dDebugDrawer}
              className="min-h-[40px] px-2.5 py-1.5 rounded-lg bg-[#181524] border border-sky-400/50 text-[11px] font-mono text-sky-200 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{show2dDebugDrawer ? 'Tutup 2D' : 'Debug 2D'}</span>
            </button>
          </>
        )}
      </div>

      {/* Optional 24h Schedule Matrix Drawer */}
      {showScheduleDrawer && (
        <div className="mx-2 sm:mx-6 mb-2 bg-[#09080c] border-2 border-[#3e3a4d] rounded-xl p-3 grid grid-cols-1 sm:grid-cols-5 gap-2">
          {ROMANCE_CHARACTERS.map((ch) => {
            const slot = ch.schedule[slotKey];
            const room = ROMANCE_CAMPUS_SCHEMA.rooms.find((r) => r.id === slot.roomId);
            const aff = progress.affectionMap[ch.id] ?? 0;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  audioController?.playMenuSelect('confirm');
                  setActiveRumorEvent(null);
                  onSelectRoom(slot.roomId);
                  relEngine.startCharacterRoute(ch.id, slotKey, slot.roomId);
                  setShowScheduleDrawer(false);
                }}
                className="p-2 bg-[#16141f] hover:bg-[#232032] border border-[#3e3a4d] hover:border-amber-400 rounded-lg text-left space-y-1 transition-colors"
              >
                <div className="flex items-center justify-between text-xs font-pixel">
                  <span style={{ color: ch.color }}>{ch.name}</span>
                  <span className="text-rose-300 text-[10px] tabular-nums">{aff}%</span>
                </div>
                <div className="text-[10px] font-mono text-amber-200 truncate">
                  {room?.name ?? slot.roomId}
                </div>
                <div className="text-[10px] text-slate-400 line-clamp-2 leading-tight">
                  {slot.activity}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Secret Diary Clues Drawer */}
      {showDiaryDrawer && (
        <div className="mx-2 sm:mx-6 mb-2 bg-[#09080c] border-2 border-purple-500/60 rounded-xl p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2b263c] pb-2">
            <div className="flex items-center gap-2 text-xs font-pixel text-purple-200">
              <BookOpen className="w-4 h-4 text-purple-300" />
              <span>Buku Harian Rahasia &amp; Clue Peta Kampus</span>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums">
              <span className="inline-flex items-center gap-1 text-sky-300">
                <Crosshair className="w-3.5 h-3.5" />
                Titik Intai: {(progress.discoveredVantageIds ?? []).length}/{VANTAGE_SPOTS_CATALOG.length}
              </span>
              <span className="text-purple-300">
                Clue: {(progress.unlockedDiaryClues ?? []).length}/{DIARY_CLUES_CATALOG.length}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {DIARY_CLUES_CATALOG.map((clue) => {
              const unlocked = (progress.unlockedDiaryClues ?? []).includes(clue.id);
              const targetChar = ROMANCE_CHARACTERS.find((c) => c.id === clue.charId);
              const angryInfo = progress.angryCharacters?.[clue.charId];
              const jeal = progress.jealousyMap?.[clue.charId] ?? 0;
              const apologyCost = angryInfo ? 25 + angryInfo.severity * 10 : 30;
              return (
                <div
                  key={clue.id}
                  className={`p-2.5 border rounded-lg text-[11px] space-y-1.5 ${
                    unlocked
                      ? 'bg-[#161422] border-purple-400/50 text-slate-100'
                      : 'bg-[#100e17] border-[#262235] text-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold" style={{ color: targetChar?.color ?? '#e2e8f0' }}>
                      {clue.title}
                    </span>
                    <span className="text-[10px] font-mono text-amber-300">
                      {unlocked ? 'TERBUKA' : 'TERKUNCI'}
                    </span>
                  </div>
                  <p className="text-[11px] leading-snug">
                    {unlocked
                      ? clue.secretFact
                      : 'Rekam atau intai kamar malam karakter ini untuk membuka petunjuk.'}
                  </p>
                  <div className="text-[10px] font-mono text-sky-300">
                    Clue: {unlocked ? `${clue.locationHint} · ${clue.scheduleHint}` : '???'}
                  </div>
                  {(angryInfo || jeal >= 25) && (
                    <div className="pt-1 border-t border-[#262235] flex flex-wrap items-center gap-1.5">
                      {angryInfo && (
                        <span className="px-1.5 py-0.5 bg-rose-950/70 border border-rose-400/60 text-[10px] font-mono text-rose-200">
                          MARAH Lv.{angryInfo.severity}
                        </span>
                      )}
                      {jeal >= 25 && (
                        <span className="px-1.5 py-0.5 bg-amber-950/70 border border-amber-400/60 text-[10px] font-mono text-amber-200">
                          Cemburu {jeal}%
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const res = applyApologyGift(progress, clue.charId);
                          if (!res.ok) {
                            onToast?.('Gagal Hadiah Maaf', res.message, 'warning');
                            return;
                          }
                          relEngine.syncExternalProgress(res.nextProgress);
                          onUpdateProgress?.(res.nextProgress);
                          onToast?.('Hadiah Maaf Terkirim', res.message, 'success');
                        }}
                        className="px-2 py-0.5 bg-emerald-500/20 border border-emerald-400/60 text-[10px] font-mono text-emerald-200 hover:bg-emerald-500/30"
                      >
                        Hadiah Maaf (¢{apologyCost})
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const res = applyPeaceDate(progress, clue.charId);
                          if (!res.ok) {
                            onToast?.('Gagal Kencan Damai', res.message, 'warning');
                            return;
                          }
                          relEngine.syncExternalProgress(res.nextProgress);
                          onUpdateProgress?.(res.nextProgress);
                          onToast?.('Kencan Damai Selesai', res.message, 'success');
                        }}
                        className="px-2 py-0.5 bg-rose-500/20 border border-rose-400/60 text-[10px] font-mono text-rose-200 hover:bg-rose-500/30 inline-flex items-center gap-1"
                      >
                        <HeartHandshake className="w-3 h-3" />
                        Damai (¢45)
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Active Dynamic Patrol Override Banner from Rumor */}
      {progress.rumorPatrolOverride && (
        <div className="mx-2 sm:mx-6 mb-1.5 px-3 py-1.5 rounded-lg bg-purple-950/55 border border-purple-400/60 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-purple-100">
          <span className="inline-flex items-center gap-1.5">
            <Moon className="w-3.5 h-3.5 text-purple-300 shrink-0" />
            <strong>Patroli Dinamis:</strong> {progress.rumorPatrolOverride.label}
          </span>
          <span className="text-amber-300 tabular-nums">
            x{progress.rumorPatrolOverride.speedMult.toFixed(2)} Speed
          </span>
        </div>
      )}

      {/* Night Rumor Event HUD Card */}
      {activeRumorEvent && (
        <div className="mx-2 sm:mx-6 mb-2 p-3 bg-[#110e1c] border-2 border-purple-400/80 rounded-xl shadow-xl space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Moon className="w-4 h-4 text-purple-300" />
              <span className="text-xs font-pixel text-purple-200 tracking-wide">
                RUMOR MALAM · {activeRumorEvent.rumor.title}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveRumorEvent(null)}
              className="px-2 py-0.5 bg-[#1b1729] border border-[#3c3457] text-[10px] font-mono text-slate-300 hover:text-white"
            >
              Lewati
            </button>
          </div>
          <p className="text-xs text-slate-200 leading-relaxed">{activeRumorEvent.openerLine}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {activeRumorEvent.rumor.staminaStakeOptions.map((opt) => {
              const chancePct = computeStaminaStakeSuccessPct(
                progress,
                opt.statFocus,
                opt.baseChancePct
              );
              const canAfford = progress.stamina >= opt.staminaCost;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={!canAfford}
                  onClick={() => handleResolveRumorStake(activeRumorEvent.rumor.id, opt.id)}
                  className={`p-2 border rounded-lg text-left transition-colors ${
                    canAfford
                      ? 'bg-purple-500/15 hover:bg-purple-500/25 border-purple-400/70 text-slate-100'
                      : 'bg-[#14121d] border-[#282438] text-slate-500 opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                    <span>{opt.label}</span>
                    <span className="font-mono text-amber-300 shrink-0 tabular-nums">
                      -{opt.staminaCost}⚡ · {chancePct}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {rumorOutcomeText && !activeRumorEvent && (
        <div className="mx-2 sm:mx-6 mb-2 px-3 py-1.5 rounded-lg bg-[#121624] border border-sky-400/60 flex items-center justify-between gap-2 text-xs text-sky-100">
          <span>{rumorOutcomeText}</span>
          <button
            type="button"
            onClick={() => setRumorOutcomeText(null)}
            className="text-[10px] font-mono text-slate-300 hover:text-white shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Compact Objective + Social Pressure Gossip Strip */}
      <div className="px-2.5 sm:px-6 pb-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <button
          type="button"
          onClick={() => {
            audioController?.playMenuSelect('confirm');
            (onOpenCaseMap ?? onOpenCaseBoard ?? onOpenPhone)?.();
          }}
          className="flex-1 min-w-0 flex items-center justify-between gap-2 bg-[#12101c] hover:bg-[#1a1728] border border-sky-400/45 rounded-lg px-3 py-1.5 text-left transition-colors"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-sky-300">
              <span>{activeObjective.tag}</span>
              <span className="text-slate-500">·</span>
              <span className="text-amber-300 tabular-nums">{activeObjective.progressText}</span>
            </div>
            <p className="text-xs font-semibold text-white truncate">{activeObjective.title}</p>
          </div>
          <span className="shrink-0 whitespace-nowrap font-mono text-[10px] text-sky-300 border border-sky-400/40 rounded px-2 py-0.5 bg-sky-950/50">
            Peta Kasus
          </span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleRollGossip}
            className={`min-h-[40px] px-2.5 py-1 rounded-lg border text-[11px] font-mono inline-flex items-center gap-1.5 whitespace-nowrap ${
              pressureStatus.missionRestricted
                ? 'bg-rose-950/50 border-rose-500/60 text-rose-200'
                : 'bg-[#14121f] hover:bg-[#1e1b2d] border-amber-500/40 text-amber-200'
            }`}
            title="Dengarkan Gosip Kampus terbaru berdasarkan Reputasi & Tekanan Sosial"
          >
            <Radio className="w-3.5 h-3.5 text-amber-400" />
            <span>Gosip ({pressureStatus.pressureScore}%)</span>
          </button>

          {environment && activeWeather !== 'clear' && (
            <span className="hidden md:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#121624] border border-sky-400/40 text-[10px] font-mono text-sky-200 whitespace-nowrap">
              {activeWeather === 'rain' ? (
                <CloudRain className="w-3.5 h-3.5 text-sky-400" />
              ) : (
                <CloudFog className="w-3.5 h-3.5 text-slate-300" />
              )}
              <span>{environment.weatherLabel}</span>
            </span>
          )}
        </div>
      </div>

      {/* Campus Gossip Feedback Card (when clicked) */}
      {gossipEntry && (
        <div
          className={`mx-2.5 sm:mx-6 mb-2 px-3 py-2 rounded-lg border flex items-start justify-between gap-2 text-xs font-mono ${
            gossipEntry.isHelpfulClue
              ? 'bg-emerald-950/40 border-emerald-500/45 text-emerald-100'
              : 'bg-rose-950/40 border-rose-500/45 text-rose-100'
          }`}
        >
          <div className="min-w-0">
            <div className="font-bold text-[11px]">{gossipEntry.headline}</div>
            <p className="text-[11px] opacity-90 leading-snug">{gossipEntry.message}</p>
          </div>
          <button
            type="button"
            onClick={() => setGossipEntry(null)}
            className="text-[10px] text-slate-300 hover:text-white shrink-0 px-1.5 py-0.5"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Retro CRT Dialogue Overlay + VisualNovelPortraitManager Stage */}
      <PixelDialogueOverlay
        relEngine={relEngine}
        relSnapshot={relSnapshot}
        portraitManager={portraitManager}
        audioController={audioController}
        sfxManager={audioController?.sfx}
        activeRoomId={activeRoomId}
        slotKey={slotKey}
        weather={activeWeather}
        shaderEnabled={studioPrefs.shaderEnabled}
        shaderMode={studioPrefs.shaderMode}
        vfxEnabled={studioPrefs.vfxEnabled}
        autoSaveLabel={autoSaveLabel}
        onOpenAliasModal={onOpenAliasModal}
      />

      {/* 5-Character Responsive Affinity Strip */}
      <div className="px-2 sm:px-5 pb-3 pt-1">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
          {ROMANCE_CHARACTERS.map((ch) => {
            const aff = progress.affectionMap[ch.id] ?? 0;
            const slot = ch.schedule[slotKey];
            const isHere = slot.roomId === activeRoomId;
            const angryInfo = progress.angryCharacters?.[ch.id];
            const jeal = progress.jealousyMap?.[ch.id] ?? 0;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  audioController?.playMenuSelect('confirm');
                  setActiveRumorEvent(null);
                  onSelectRoom(slot.roomId);
                  relEngine.startCharacterRoute(ch.id, slotKey, slot.roomId);
                }}
                className={`p-2 rounded-lg bg-[#09080c] border text-left transition-colors ${
                  angryInfo
                    ? 'border-rose-500/80 hover:border-rose-400'
                    : isHere
                      ? 'border-amber-400/80 hover:border-amber-300'
                      : 'border-[#302c3d] hover:border-[#4b4560]'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-pixel">
                  <span style={{ color: ch.color }}>{ch.name}</span>
                  <span className="inline-flex items-center gap-1 text-rose-300 text-[10px] font-mono tabular-nums">
                    <Heart className="w-2.5 h-2.5 fill-rose-400/40" />
                    {aff}%
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full bg-[#1b1924] rounded-full overflow-hidden">
                  <div
                    className="h-full transition-all"
                    style={{ width: `${aff}%`, backgroundColor: ch.color }}
                  />
                </div>
                <div className="mt-1 flex items-center justify-between gap-1 text-[10px] font-mono">
                  <span className="text-slate-400 truncate">
                    {ROMANCE_CAMPUS_SCHEMA.rooms.find((r) => r.id === slot.roomId)?.name}
                  </span>
                  {(angryInfo || jeal >= 25) && (
                    <span className="inline-flex items-center gap-1 shrink-0 tabular-nums">
                      {angryInfo && (
                        <span className="px-1 bg-rose-950/90 border border-rose-400/70 text-rose-200 text-[9px]">
                          MARAH
                        </span>
                      )}
                      {jeal >= 25 && (
                        <span className="inline-flex items-center gap-0.5 text-amber-300 text-[9px]">
                          <Flame className="w-2.5 h-2.5" />
                          {jeal}%
                        </span>
                      )}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
