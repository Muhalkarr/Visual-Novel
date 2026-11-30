import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CloudFog, CloudRain, Lock, Monitor, ShieldAlert, Sun, UserCheck, Volume2 } from 'lucide-react';
import {
  AFFINITY_TIER_LABELS,
  ROMANCE_CAMPUS_SCHEMA,
  ROMANCE_CHARACTERS,
  RomanceCharacterId,
  ShaderMode,
  WeatherCondition,
  computeAffinityTier,
} from '../types/studioGameSchema';
import {
  EmotionAlias,
  EmotionKey,
  PortraitManagerSnapshot,
  SUPPORTED_EMOTIONS,
  VisualNovelPortraitManager,
  normalizeEmotionKey,
} from '../engine/VisualNovelPortraitManager';
import { RetroAudioController } from '../engine/RetroAudioController';
import { SFXManager } from '../engine/SFXManager';
import {
  RelationshipSnapshot,
  TimeSlotKey,
  VisualNovelRelationshipEngine,
} from '../engine/VisualNovelRelationshipEngine';
import { evaluateCharacterExpression } from '../engine/ExpressionEngine';
import {
  StressState,
  createDialogueStressTimer,
  getDialogueStressRate,
  isChoiceLockedByRisk,
  isRiskyDialogueOption,
  stepDialogueStress,
} from '../engine/DialogueRiskManager';
import { WEATHER_SYSTEM_CONFIGS } from '../engine/WeatherSystem';
import { playRetroUiSfx } from '../utils/retroUiSfx';
import { ALIAS_IDENTITIES } from './AliasIdentityModal';
import { ManagedPixelPortrait, PixelSceneBackdrop } from './PixelVnSprites';

export interface PixelDialogueOverlayProps {
  relEngine: VisualNovelRelationshipEngine;
  relSnapshot: RelationshipSnapshot;
  portraitManager: VisualNovelPortraitManager;
  audioController?: RetroAudioController;
  sfxManager?: SFXManager;
  activeRoomId: string;
  slotKey: TimeSlotKey;
  weather?: WeatherCondition;
  shaderEnabled: boolean;
  shaderMode: ShaderMode;
  vfxEnabled: boolean;
  typingSpeedMs?: number;
  autoSaveLabel?: string | null;
  onOpenAliasModal?: () => void;
}

export const PixelDialogueOverlay: React.FC<PixelDialogueOverlayProps> = ({
  relEngine,
  relSnapshot,
  portraitManager,
  audioController,
  sfxManager,
  activeRoomId,
  slotKey,
  weather = 'clear',
  shaderEnabled,
  shaderMode,
  vfxEnabled,
  typingSpeedMs = 16,
  autoSaveLabel = null,
  onOpenAliasModal,
}) => {
  const activeSfx = sfxManager ?? audioController?.sfx;
  const { progress, activeNode, lastChoiceFeedback } = relSnapshot;
  const [portraitSnap, setPortraitSnap] = useState<PortraitManagerSnapshot>(() =>
    portraitManager.getSnapshot()
  );
  const [typedText, setTypedText] = useState('');
  const [isTypingDone, setIsTypingDone] = useState(false);
  const [focusedChoiceIdx, setFocusedChoiceIdx] = useState(0);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState(progress.playerName || 'Nita');
  const [crtEnabled, setCrtEnabled] = useState(true);
  const [stressState, setStressState] = useState<StressState>(() =>
    createDialogueStressTimer(false)
  );
  const stressTriggeredRef = useRef(false);

  useEffect(() => {
    return portraitManager.subscribe(setPortraitSnap);
  }, [portraitManager]);

  const scheduledCharsInRoom = ROMANCE_CHARACTERS.filter(
    (c) => c.schedule[slotKey].roomId === activeRoomId
  );

  const activeRoomName =
    ROMANCE_CAMPUS_SCHEMA.rooms.find((r) => r.id === activeRoomId)?.name ?? activeRoomId;

  const slotLabelId =
    slotKey === 'morning'
      ? 'Pagi'
      : slotKey === 'afternoon'
        ? 'Siang'
        : slotKey === 'evening'
          ? 'Senja'
          : 'Malam';

  const hasRiskyDialogueChoices = useMemo(() => {
    if (!activeNode?.choices || activeNode.choices.length === 0) return false;
    return activeNode.choices.some((c) => isRiskyDialogueOption(c));
  }, [activeNode]);

  const stressRatePerSec = useMemo(
    () =>
      getDialogueStressRate(
        hasRiskyDialogueChoices,
        weather,
        progress.exposureRate ?? 18
      ),
    [hasRiskyDialogueChoices, weather, progress.exposureRate]
  );

  const safeLockActiveOnNode = useMemo(() => {
    if (!activeNode?.choices || (progress.safeChoiceLockRemaining ?? 0) <= 0) return false;
    return activeNode.choices.some((c) => isChoiceLockedByRisk(c, activeNode.choices!, progress));
  }, [activeNode, progress]);

  // Reset Stress Gauge when dialogue node changes
  useEffect(() => {
    stressTriggeredRef.current = false;
    setStressState(createDialogueStressTimer(hasRiskyDialogueChoices));
  }, [activeNode?.id, hasRiskyDialogueChoices]);

  // Escalate Stress Gauge via DialogueRiskManager when lingering on high-risk dialogue paths
  useEffect(() => {
    if (!activeNode || !hasRiskyDialogueChoices || editingName) return;
    const timer = window.setInterval(() => {
      setStressState((prev) =>
        stepDialogueStress(
          prev,
          true,
          0.25,
          weather,
          progress.exposureRate ?? 18,
          false
        ).nextState
      );
    }, 250);
    return () => window.clearInterval(timer);
  }, [activeNode, hasRiskyDialogueChoices, editingName, weather, progress.exposureRate]);

  // Timeout auto-selects high-risk dialogue choice + triggers Tense Shutter
  useEffect(() => {
    if (!activeNode || !hasRiskyDialogueChoices || editingName) return;
    if (stressState.currentStress >= 100 && !stressTriggeredRef.current) {
      stressTriggeredRef.current = true;
      relEngine.triggerStressTimeoutChoice(slotKey, activeRoomId);
    }
  }, [
    stressState.currentStress,
    activeNode,
    hasRiskyDialogueChoices,
    editingName,
    relEngine,
    slotKey,
    activeRoomId,
  ]);

  // Sync displayed sprites & real-time affinity expressions via ExpressionEngine
  useEffect(() => {
    const resolveDynamicExpression = (
      charId: RomanceCharacterId,
      authored?: EmotionAlias
    ): EmotionAlias =>
      evaluateCharacterExpression({
        characterId: charId,
        progress,
        authoredExpression: authored,
        lastChoiceFeedback,
        weather,
        stressLevel: stressState.currentStress,
      });

    if (activeNode) {
      portraitManager.syncFromStageSprites(
        activeNode.sprites.map((sp) => ({
          characterId: sp.characterId,
          expression: resolveDynamicExpression(sp.characterId, sp.expression),
          position: sp.position,
        }))
      );
      return;
    }

    if (scheduledCharsInRoom.length > 0) {
      portraitManager.syncFromStageSprites(
        scheduledCharsInRoom.slice(0, 2).map((c, idx) => ({
          characterId: c.id,
          expression: resolveDynamicExpression(c.id),
          position:
            scheduledCharsInRoom.length > 1 ? (idx === 0 ? 'left' : 'right') : 'right',
        }))
      );
    } else {
      portraitManager.clearAllSlots();
    }
  }, [
    activeNode,
    activeRoomId,
    slotKey,
    portraitManager,
    scheduledCharsInRoom.length,
    progress,
    lastChoiceFeedback,
    weather,
    stressState.currentStress,
  ]);

  const displayNodeText = activeNode
    ? activeNode.text
    : scheduledCharsInRoom.length > 0
      ? `${scheduledCharsInRoom.map((c) => c.name).join(' & ')} sedang berada di ${activeRoomName} (${slotLabelId}). Klik karakter untuk memulai rute dialog!`
      : `Tidak ada karakter di ${activeRoomName} pada waktu ${slotLabelId}. Pindah lokasi kampus atau cek Jadwal 24 Jam.`;

  // Typewriter text animation
  useEffect(() => {
    setTypedText('');
    setIsTypingDone(false);
    setFocusedChoiceIdx(0);
    setEditingName(false);

    let idx = 0;
    const intervalMs = progress.autoSkip ? Math.max(6, Math.floor(typingSpeedMs / 2)) : typingSpeedMs;
    const timer = setInterval(() => {
      idx += 1;
      if (idx <= displayNodeText.length) {
        setTypedText(displayNodeText.slice(0, idx));
        const ch = displayNodeText[idx - 1];
        if (ch && ch !== ' ' && activeNode) {
          activeSfx?.playCharacterVoiceBleep(activeNode.speakerId);
        }
      } else {
        setIsTypingDone(true);
        clearInterval(timer);
      }
    }, intervalMs);

    return () => clearInterval(timer);
  }, [activeNode?.id, displayNodeText, progress.autoSkip, typingSpeedMs, activeNode, activeSfx]);

  // Auto-skip linear dialogue when enabled
  useEffect(() => {
    if (!progress.autoSkip || !isTypingDone || !activeNode) return;
    if (activeNode.choices && activeNode.choices.length > 0) return;
    const t = setTimeout(() => {
      relEngine.advanceOrClose();
    }, 1800);
    return () => clearTimeout(t);
  }, [progress.autoSkip, isTypingDone, activeNode, relEngine]);

  const handleBoxAdvance = () => {
    if (!isTypingDone) {
      setTypedText(displayNodeText);
      setIsTypingDone(true);
      return;
    }
    if (activeNode && (!activeNode.choices || activeNode.choices.length === 0)) {
      playRetroUiSfx('vn_confirm');
      relEngine.advanceOrClose();
    }
  };

  // Keyboard navigation inside PixelDialogueOverlay
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (editingName) return;
      if (!activeNode?.choices || activeNode.choices.length === 0) {
        if (e.key === 'Enter' && activeNode) {
          e.preventDefault();
          handleBoxAdvance();
        }
        return;
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        playRetroUiSfx('vn_hover');
        setFocusedChoiceIdx((i) =>
          (i - 1 + activeNode.choices!.length) % activeNode.choices!.length
        );
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        playRetroUiSfx('vn_hover');
        setFocusedChoiceIdx((i) => (i + 1) % activeNode.choices!.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const speakerChar = activeNode?.speakerId
    ? ROMANCE_CHARACTERS.find((c) => c.id === activeNode.speakerId)
    : undefined;
  const speakerAffection = activeNode?.speakerId
    ? progress.affectionMap[activeNode.speakerId] ?? 0
    : null;
  const speakerSlot = activeNode?.speakerId
    ? portraitSnap.slots.find((s) => s.characterId === activeNode.speakerId)
    : portraitSnap.slots[0];

  const handleSwitchActiveExpression = (emotion: EmotionKey) => {
    if (speakerSlot) {
      portraitManager.switchExpression(speakerSlot.characterId, emotion);
    } else if (portraitSnap.slots[0]) {
      portraitManager.switchExpression(portraitSnap.slots[0].characterId, emotion);
    }
  };

  /**
   * Branch-point logic handler: coordinates custom player naming, immediate
   * VisualNovelPortraitManager expression reaction, and VisualNovelRelationshipEngine state transitions.
   */
  const handleBranchPoint = (
    choice: NonNullable<NonNullable<typeof activeNode>['choices']>[number]
  ) => {
    if (choice.actionType === 'confirm_name_no') {
      playRetroUiSfx('vn_confirm');
      setDraftName(progress.playerName || 'Nita');
      setEditingName(true);
      return;
    }

    const riskyOption = isRiskyDialogueOption(choice) || (choice.affectionDelta ?? 0) < 0;
    playRetroUiSfx(riskyOption ? 'vn_choice_risky' : 'vn_choice_safe');

    if (choice.targetCharId && typeof choice.affectionDelta === 'number') {
      const nextEmotion: EmotionKey =
        choice.affectionDelta >= 8
          ? 'happy'
          : choice.affectionDelta > 0
            ? 'surprised'
            : choice.affectionDelta <= -4
              ? 'angry'
              : 'sad';
      portraitManager.switchExpression(choice.targetCharId, nextEmotion);
    }

    relEngine.selectChoice(choice.id, slotKey, activeRoomId);
  };

  return (
    <div className="px-2 sm:px-5 pb-3 relative">
      {/* Wide Scenic Retro CRT Stage Window */}
      <div
        className={`relative w-full h-64 sm:h-80 border-2 border-[#302c3d] bg-[#0b0a10] overflow-hidden ${
          crtEnabled ? 'crt-vignette' : ''
        }`}
      >
        <div
          key={`scene_${activeNode?.roomId ?? activeRoomId}_${slotKey}`}
          className="absolute inset-0 transition-opacity duration-300 ease-out"
        >
          <PixelSceneBackdrop
            roomId={activeNode?.roomId ?? activeRoomId}
            slotKey={slotKey}
            weather={weather}
            shaderEnabled={shaderEnabled}
            shaderMode={shaderMode}
            vfxEnabled={vfxEnabled}
          />
        </div>

        {/* Managed Pixel-Art Portraits from VisualNovelPortraitManager */}
        <div
          key={`portraits_${activeNode?.id ?? activeRoomId}`}
          className="absolute inset-0 flex items-end justify-center pointer-events-none px-4 sm:px-12 z-10 transition-all duration-300 ease-out"
        >
          {portraitSnap.slots.length === 1 && (
            <div
              className={`h-[86%] flex items-end ${
                portraitSnap.slots[0].slot === 'left'
                  ? 'mr-auto ml-6'
                  : portraitSnap.slots[0].slot === 'center'
                    ? 'mx-auto'
                    : 'ml-auto mr-4 sm:mr-10'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setEditingName(false);
                  activeSfx?.playUiSelect('confirm');
                  relEngine.startCharacterRoute(
                    portraitSnap.slots[0].characterId,
                    slotKey,
                    activeRoomId
                  );
                }}
                className="h-full pointer-events-auto cursor-pointer hover:scale-[1.02] transition-transform"
                title="Klik untuk memulai dialog"
              >
                <ManagedPixelPortrait
                  characterId={portraitSnap.slots[0].characterId}
                  expression={portraitSnap.slots[0].emotion}
                  highAffinity={(progress.affectionMap[portraitSnap.slots[0].characterId] ?? 0) >= 55}
                  assetUrl={portraitSnap.slots[0].url}
                  className="h-full w-auto"
                />
              </button>
            </div>
          )}

          {portraitSnap.slots.length >= 2 && (
            <div className="h-[86%] flex items-end justify-center gap-0 sm:gap-2 ml-auto mr-2 sm:mr-12">
              {portraitSnap.slots.slice(0, 2).map((sp) => (
                <button
                  key={`${sp.slot}_${sp.characterId}`}
                  type="button"
                  onClick={() => {
                    setEditingName(false);
                    activeSfx?.playUiSelect('confirm');
                    relEngine.startCharacterRoute(sp.characterId, slotKey, activeRoomId);
                  }}
                  className="h-full pointer-events-auto cursor-pointer hover:scale-[1.02] transition-transform"
                  title="Klik untuk berbicara"
                >
                  <ManagedPixelPortrait
                    characterId={sp.characterId}
                    expression={sp.emotion}
                    highAffinity={(progress.affectionMap[sp.characterId] ?? 0) >= 55}
                    assetUrl={sp.url}
                    className="h-full w-auto"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Room, Weather Mood & Alias Context Readout */}
        <div className="absolute top-2 left-2 z-20 flex flex-wrap items-center gap-1.5 max-w-[65%]">
          <div className="bg-[#09080c]/88 border border-[#3e3a4d] px-2 py-0.5 text-[10px] font-mono text-slate-200 truncate">
            {activeRoomName} · {progress.playerName}
          </div>
          <div
            className="bg-[#09080c]/88 border border-[#3e3a4d] px-2 py-0.5 text-[10px] font-mono text-sky-200 inline-flex items-center gap-1"
            title={WEATHER_SYSTEM_CONFIGS[weather].psychologicalState}
          >
            {weather === 'rain' ? (
              <CloudRain className="w-3 h-3 text-sky-400" />
            ) : weather === 'fog' ? (
              <CloudFog className="w-3 h-3 text-slate-300" />
            ) : (
              <Sun className="w-3 h-3 text-amber-300" />
            )}
            <span className="hidden sm:inline">{WEATHER_SYSTEM_CONFIGS[weather].moodLabel}</span>
          </div>
          {onOpenAliasModal && (
            <button
              type="button"
              onClick={onOpenAliasModal}
              className="bg-[#09080c]/88 border border-amber-500/40 hover:border-amber-400 px-2 py-0.5 text-[10px] font-mono text-amber-200 inline-flex items-center gap-1 whitespace-nowrap"
              title="Ganti Alias & Kostum Penyamaran"
            >
              <UserCheck className="w-3 h-3 text-amber-400" />
              <span>
                {
                  (
                    ALIAS_IDENTITIES.find(
                      (a) => a.id === (progress.activeAliasId ?? 'casual_student')
                    ) ?? ALIAS_IDENTITIES[0]
                  ).icon
                }
              </span>
            </button>
          )}
        </div>

        {/* Live Expression Switcher for Active Portrait Asset Pipeline */}
        {portraitSnap.slots.length > 0 && (
          <div className="hidden sm:flex absolute top-2 right-2 z-20 items-center gap-1 bg-[#09080c]/85 border border-[#3e3a4d] px-1.5 py-1">
            {SUPPORTED_EMOTIONS.map((emo) => {
              const active = normalizeEmotionKey(speakerSlot?.emotion) === emo;
              return (
                <button
                  key={emo}
                  type="button"
                  onClick={() => handleSwitchActiveExpression(emo)}
                  className={`px-1.5 py-0.5 font-mono text-[10px] transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-amber-400 text-slate-950 font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {emo}
                </button>
              );
            })}
          </div>
        )}

        {/* High-Risk Stress Gauge Bar */}
        {hasRiskyDialogueChoices && (
          <div className="absolute bottom-2 left-2 right-2 z-20 bg-[#09080c]/92 border border-rose-500/55 px-2.5 py-1.5 flex items-center gap-2 font-mono text-[10px]">
            <ShieldAlert
              className={`w-3.5 h-3.5 shrink-0 ${
                stressState.isHighStress ? 'text-rose-400' : 'text-amber-300'
              }`}
            />
            <span className="text-slate-200 shrink-0 whitespace-nowrap tabular-nums">
              STRESS {Math.round(stressState.currentStress)}%
            </span>
            <div className="flex-1 h-2 bg-slate-900 border border-slate-700 overflow-hidden">
              <div
                className={`h-full transition-all duration-200 ${
                  stressState.isHighStress
                    ? 'bg-rose-500'
                    : stressState.currentStress >= 45
                      ? 'bg-amber-400'
                      : 'bg-sky-400'
                }`}
                style={{ width: `${Math.min(100, stressState.currentStress)}%` }}
              />
            </div>
            <span className="text-[10px] text-rose-300 whitespace-nowrap tabular-nums shrink-0">
              {stressRatePerSec > 0
                ? `${Math.max(0, Math.ceil((100 - stressState.currentStress) / stressRatePerSec))}d`
                : 'KRITIS'}
            </span>
          </div>
        )}

        {/* Retro CRT Scanline Overlay */}
        {crtEnabled && (
          <div className="absolute inset-0 pointer-events-none z-20 crt-scanlines opacity-75" />
        )}
      </div>

      {/* Safe-Option Temporary Lock Notice */}
      {safeLockActiveOnNode && !editingName && (
        <div className="relative z-30 -mt-11 mb-2 mx-auto max-w-xl px-3 py-1.5 rounded-lg bg-rose-950/92 border border-rose-500/60 text-[11px] font-mono text-rose-100 flex items-center justify-center gap-2 shadow-lg">
          <Lock className="w-3.5 h-3.5 text-rose-300 shrink-0" />
          <span>
            Tense Shutter aktif · Opsi aman dikunci {progress.safeChoiceLockRemaining} giliran
          </span>
        </div>
      )}

      {/* Centered Stacked / Wrapped Branching Choices */}
      {activeNode?.choices && activeNode.choices.length > 0 && !editingName && (
        <div
          className={`relative z-30 ${safeLockActiveOnNode ? 'mt-1' : '-mt-10'} mb-2 mx-auto max-w-3xl ${
            activeNode.choices.length > 3
              ? 'flex flex-wrap items-center justify-center gap-2'
              : 'flex flex-col items-center gap-2'
          }`}
        >
          {activeNode.choices.map((ch, idx) => {
            const locked = isChoiceLockedByRisk(ch, activeNode.choices!, progress);
            const risky = isRiskyDialogueOption(ch);
            const isFocused =
              !locked &&
              (idx === focusedChoiceIdx || Boolean(ch.highlighted && focusedChoiceIdx === 0));
            return (
              <button
                key={ch.id}
                type="button"
                disabled={locked}
                data-sfx-handled="true"
                onMouseEnter={() => {
                  if (!locked) setFocusedChoiceIdx(idx);
                }}
                onClick={() => handleBranchPoint(ch)}
                className={`min-h-[44px] min-w-[180px] max-w-md w-full sm:w-auto px-4 py-2 border-2 font-pixel text-xs sm:text-sm tracking-wider transition-colors shadow-lg inline-flex items-center justify-center gap-2 ${
                  locked
                    ? 'bg-[#15121d]/90 border-rose-900/60 text-slate-500 cursor-not-allowed opacity-70'
                    : risky
                      ? 'bg-[#2a1822]/95 hover:bg-[#381d2b] border-rose-400/75 text-rose-100'
                      : isFocused
                        ? 'bg-[#23202e]/95 hover:bg-[#2d293b] border-amber-400 text-white'
                        : 'bg-[#23202e]/95 hover:bg-[#2d293b] border-[#3e3a4d] text-white'
                }`}
              >
                {locked && <Lock className="w-3.5 h-3.5 text-rose-400 shrink-0" />}
                <span>{locked ? `${ch.label} (Terkunci)` : ch.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Custom Player Name Editor */}
      {editingName && (
        <div className="relative z-30 -mt-14 mb-2 flex justify-center">
          <div className="bg-[#1b1924] border-2 border-amber-400 p-3 flex items-center gap-2 shadow-xl">
            <input
              type="text"
              maxLength={16}
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder="Nama panggilan..."
              className="bg-[#09080c] border border-[#3e3a4d] px-3 py-1.5 font-pixel text-xs text-white focus:outline-none focus:border-amber-400"
            />
            <button
              type="button"
              onClick={() => {
                relEngine.setPlayerName(draftName, true);
                setEditingName(false);
                relEngine.selectChoice('yes', slotKey, activeRoomId);
              }}
              className="px-3 py-1.5 bg-amber-400 text-slate-950 font-pixel text-xs font-bold"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* Speaker Nameplate Tag + CRT / AUTO-SKIP Controls */}
      <div
        className={`flex items-end justify-between gap-2 ${
          activeNode?.choices?.length ? 'mt-1' : 'mt-3'
        }`}
      >
        {activeNode?.speakerName ? (
          <div className="bg-[#1b1924] border-t-2 border-x-2 border-[#3e3a4d] px-4 py-1 flex items-center gap-2.5 translate-y-[2px] z-10">
            <span
              className="font-pixel-body text-xl sm:text-2xl leading-none"
              style={{ color: speakerChar?.color ?? '#f1f5f9' }}
            >
              {activeNode.speakerName}
            </span>
            {speakerSlot && (
              <span className="font-mono text-[10px] text-slate-400">
                · {speakerSlot.emotion}
              </span>
            )}
            {speakerAffection !== null && (
              <span
                className="font-mono text-[10px] tabular-nums"
                style={{ color: AFFINITY_TIER_LABELS[computeAffinityTier(speakerAffection)].color }}
              >
                · {AFFINITY_TIER_LABELS[computeAffinityTier(speakerAffection)].label} ({speakerAffection}%)
              </span>
            )}
          </div>
        ) : (
          <div />
        )}

        <div className="pb-1.5 flex items-center gap-3">
          <button
            type="button"
            onClick={() => setCrtEnabled((v) => !v)}
            className={`inline-flex items-center gap-1 font-pixel text-[11px] tracking-wider transition-colors whitespace-nowrap ${
              crtEnabled ? 'text-sky-300' : 'text-slate-500 hover:text-slate-300'
            }`}
            title="Toggle Retro CRT Scanline"
          >
            <Monitor className="w-3 h-3" />
            <span>CRT {crtEnabled ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={() => relEngine.toggleAutoSkip()}
            className={`inline-flex items-center gap-1.5 font-pixel text-[11px] tracking-wider transition-colors whitespace-nowrap ${
              progress.autoSkip ? 'text-amber-300' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span
              className={`inline-block w-2.5 h-2.5 border ${
                progress.autoSkip
                  ? 'bg-amber-400 border-amber-200'
                  : 'bg-slate-300 border-slate-500'
              }`}
            />
            <span>AUTO-SKIP</span>
          </button>
        </div>
      </div>

      {/* Retro CRT Dialogue Box */}
      <div
        onClick={handleBoxAdvance}
        className={`relative min-h-[126px] bg-[#09080c] border-2 border-[#3e3a4d] p-4 sm:p-5 cursor-pointer flex flex-col justify-between overflow-hidden ${
          crtEnabled ? 'crt-vignette' : ''
        }`}
      >
        {crtEnabled && (
          <div className="absolute inset-0 pointer-events-none crt-scanlines opacity-60" />
        )}

        <p
          className={`relative z-10 font-pixel-body text-2xl sm:text-[26px] leading-snug tracking-wide ${
            crtEnabled ? 'crt-phosphor-text' : ''
          } ${
            activeNode?.textColor === 'cyan'
              ? 'text-sky-200'
              : activeNode?.textColor === 'amber'
                ? 'text-amber-200'
                : 'text-white'
          }`}
        >
          {typedText}
          {!isTypingDone && (
            <span className="inline-block w-2.5 h-5 bg-amber-300 ml-1 align-middle animate-pulse" />
          )}
        </p>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pt-2">
          <div className="flex flex-wrap items-center gap-3 text-[10px] font-mono text-slate-400">
            {scheduledCharsInRoom.length > 0 && !activeNode && (
              <span className="inline-flex items-center gap-1">
                <Volume2 className="w-3 h-3 text-amber-300" />
                Klik sprite {scheduledCharsInRoom.map((c) => c.name).join(' / ')} di jendela untuk berbicara
              </span>
            )}
            {lastChoiceFeedback && (
              <span
                className={
                  lastChoiceFeedback.delta >= 0 ? 'text-emerald-300' : 'text-rose-300'
                }
              >
                {lastChoiceFeedback.charName}{' '}
                {lastChoiceFeedback.delta >= 0
                  ? `+${lastChoiceFeedback.delta}%`
                  : `${lastChoiceFeedback.delta}%`}{' '}
                · {lastChoiceFeedback.emotion}
              </span>
            )}
            {progress.unlockedAffectionEvents.length > 0 && (
              <span className="text-rose-300">
                ★ Affection Events: {progress.unlockedAffectionEvents.length} terbuka
              </span>
            )}
            <span className="text-slate-500">
              Sprites: {portraitSnap.loadedCount}/{portraitSnap.totalAssets}
            </span>
            {autoSaveLabel && (
              <span className="text-emerald-400/90 tabular-nums">
                · {autoSaveLabel}
              </span>
            )}
          </div>

          {isTypingDone && (!activeNode?.choices || activeNode.choices.length === 0) && (
            <span className="font-pixel text-base text-amber-300 animate-bounce leading-none">
              ▼
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
