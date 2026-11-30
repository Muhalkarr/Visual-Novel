import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BatteryCharging,
  Footprints,
  Heart,
  Shield,
  Sparkles,
  Swords,
  Zap,
  X,
} from 'lucide-react';
import { RetroAudioController } from '../engine/RetroAudioController';
import { getEffectiveStudentStats } from '../engine/RecLifeCycleManager';
import {
  ActivityMode,
  COMBAT_ENEMY_POOL,
  JOGGING_ROUTES,
  JoggingRouteDef,
  PlayerCombatAction,
  TurnCombatSession,
  createTurnCombatSession,
  getEnemyNextIntent,
  resolveEnemyCombatTurn,
  resolvePlayerCombatAction,
} from '../engine/TurnCombatEngine';
import {
  DAILY_SUPPLY_ITEMS,
  DailySupplyId,
  RomanceProgressDao,
} from '../types/studioGameSchema';

interface JoggingTurnCombatModalProps {
  isOpen: boolean;
  progress: RomanceProgressDao;
  slotKey: 'morning' | 'afternoon' | 'evening' | 'night';
  audioController?: RetroAudioController;
  initialEnemyId?: string | null;
  onUpdateProgress: (next: RomanceProgressDao) => void;
  onToast: (title: string, detail: string, tone: 'info' | 'success' | 'warning') => void;
  onClose: () => void;
}

export const JoggingTurnCombatModal: React.FC<JoggingTurnCombatModalProps> = ({
  isOpen,
  progress,
  slotKey,
  audioController,
  initialEnemyId,
  onUpdateProgress,
  onToast,
  onClose,
}) => {
  const [activityMode, setActivityMode] = useState<ActivityMode>('jogging');
  const [selectedRouteId, setSelectedRouteId] = useState<string>(JOGGING_ROUTES[0].id);
  const [jogProgressPct, setJogProgressPct] = useState<number>(0);
  const [combatSession, setCombatSession] = useState<TurnCombatSession | null>(null);
  const [selectedSupplyId, setSelectedSupplyId] = useState<DailySupplyId>('energy_drink');
  const enemyTurnTimerRef = useRef<number | null>(null);

  const effStats = useMemo(() => getEffectiveStudentStats(progress), [progress]);

  useEffect(() => {
    return () => {
      if (enemyTurnTimerRef.current !== null) {
        window.clearTimeout(enemyTurnTimerRef.current);
        enemyTurnTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      if (enemyTurnTimerRef.current !== null) {
        window.clearTimeout(enemyTurnTimerRef.current);
        enemyTurnTimerRef.current = null;
      }
      setCombatSession(null);
      setJogProgressPct(0);
      return;
    }
    if (initialEnemyId) {
      setActivityMode('patroli');
      setCombatSession(
        createTurnCombatSession(progress, 'Patroli Kampus', initialEnemyId, 'patroli')
      );
    }
    // Only initialize on modal open or initialEnemyId change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialEnemyId]);

  // Execute ENEMY_TURN reliably for both Turn-1 rival ambush (speedRating > DEX+INT) and mid-combat turns
  useEffect(() => {
    if (!isOpen || !combatSession || combatSession.phase !== 'ENEMY_TURN') return;

    if (enemyTurnTimerRef.current !== null) {
      window.clearTimeout(enemyTurnTimerRef.current);
    }

    enemyTurnTimerRef.current = window.setTimeout(() => {
      enemyTurnTimerRef.current = null;
      setCombatSession((current) => {
        if (!current || current.phase !== 'ENEMY_TURN') return current;
        const afterEnemy = resolveEnemyCombatTurn(current);
        if (afterEnemy.phase === 'DEFEAT') {
          audioController?.playMenuSelect('back');
          onToast(
            'Kelelahan di Arena',
            'HP habis! Istirahat atau minum kopi sebelum bertanding lagi.',
            'warning'
          );
        } else {
          audioController?.playMenuSelect('hover');
        }
        return afterEnemy;
      });
    }, 550);

    return () => {
      if (enemyTurnTimerRef.current !== null) {
        window.clearTimeout(enemyTurnTimerRef.current);
        enemyTurnTimerRef.current = null;
      }
    };
  }, [isOpen, combatSession?.phase, combatSession?.turnNumber, audioController, onToast]);

  if (!isOpen) return null;

  const filteredRoutes = JOGGING_ROUTES.filter((r) => r.activityType === activityMode);
  const selectedRoute =
    filteredRoutes.find((r) => r.id === selectedRouteId) ??
    filteredRoutes[0] ??
    JOGGING_ROUTES[0];

  const handleRunActivity = (route: JoggingRouteDef) => {
    if (progress.stamina < route.staminaCost) {
      audioController?.playMenuSelect('back');
      onToast(
        'Stamina Terlalu Rendah',
        `Butuh ${route.staminaCost}⚡ Stamina untuk ${route.activityType === 'patroli' ? 'patroli' : 'lari'} di ${route.name}.`,
        'warning'
      );
      return;
    }

    const coinBonus =
      route.baseCoinReward +
      Math.floor(effStats.dexterity * 0.2 + effStats.intelligence * 0.15);
    const nextProgress: RomanceProgressDao = {
      ...progress,
      stamina: Math.max(0, progress.stamina - route.staminaCost),
      allowanceCoins: progress.allowanceCoins + coinBonus,
      studentStats: {
        ...progress.studentStats,
        dexterity: Math.min(100, progress.studentStats.dexterity + route.dexGain),
        intelligence: Math.min(100, progress.studentStats.intelligence + route.intGain),
      },
    };
    onUpdateProgress(nextProgress);

    const nextPct = Math.min(100, jogProgressPct + 50);
    setJogProgressPct(nextPct);

    const roll = Math.random() * 100;
    const triggered = roll <= route.encounterChancePct;

    if (triggered) {
      audioController?.playMenuSelect('confirm');
      const enemyPool =
        route.activityType === 'patroli'
          ? ['rival_paparazzi', 'strict_night_guard', 'dorm_delinquent']
          : slotKey === 'night' || route.id === 'dorm_night_sprint'
            ? ['dorm_delinquent', 'strict_night_guard', 'rival_paparazzi']
            : ['rival_paparazzi', 'guard_dog', 'dorm_delinquent'];
      const chosenId = enemyPool[Math.floor(Math.random() * enemyPool.length)];
      const session = createTurnCombatSession(
        nextProgress,
        route.name,
        chosenId,
        route.activityType
      );
      setCombatSession(session);
      onToast(
        route.activityType === 'patroli'
          ? 'Rival Ditemukan Saat Patroli!'
          : 'Hadangan di Lintasan Jogging!',
        `${session.enemy.name} menghadang! ${session.turnOrder.reason}`,
        'warning'
      );
    } else {
      audioController?.playEventFanfare();
      onToast(
        `${route.activityType === 'patroli' ? 'Patroli' : 'Jogging'} Selesai: ${route.name}`,
        `+${route.dexGain} DEX, +${route.intGain} INT, +¢${coinBonus} & progres ${nextPct}%.`,
        'success'
      );
    }
  };

  const handleManualEncounter = (enemyId?: string) => {
    if (enemyTurnTimerRef.current !== null) {
      window.clearTimeout(enemyTurnTimerRef.current);
      enemyTurnTimerRef.current = null;
    }
    audioController?.playMenuSelect('confirm');
    setCombatSession(
      createTurnCombatSession(progress, selectedRoute.name, enemyId, activityMode)
    );
  };

  const handleCombatAction = (action: PlayerCombatAction) => {
    if (!combatSession || combatSession.phase !== 'PLAYER_TURN') return;

    const res = resolvePlayerCombatAction(combatSession, progress, action);
    if (!res.ok) {
      audioController?.playMenuSelect('back');
      if (res.errorMsg) {
        onToast('Aksi Tidak Bisa Dipakai', res.errorMsg, 'warning');
      }
      return;
    }

    onUpdateProgress(res.nextProgress);
    setCombatSession(res.nextSession);

    if (res.nextSession.phase === 'VICTORY') {
      audioController?.playEventFanfare();
      onToast(
        `Menang vs ${res.nextSession.enemy.name}!`,
        `+¢${res.nextSession.enemy.rewardCoins}, +${res.nextSession.enemy.rewardStatGain} ${res.nextSession.enemy.rewardStat.toUpperCase()} & +1 Skill Point!`,
        'success'
      );
      return;
    }

    if (res.nextSession.phase === 'ESCAPED') {
      audioController?.playMenuSelect('back');
      onToast('Mundur Aman', 'Kamu berhasil menghindar dari konfrontasi.', 'info');
      return;
    }

    audioController?.playMenuSelect('confirm');
  };

  const enemyIntent = combatSession ? getEnemyNextIntent(combatSession) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col bg-[#111520] border-2 border-[#2a354d] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-[#0a0d14] border-b border-[#243048]">
          <div className="flex items-center gap-2.5">
            <Swords className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="text-sm font-bold text-white font-pixel tracking-wide">
                LINTASAN JOGGING &amp; ARENA KOMBAT TURN-BASED
              </h3>
              <p className="text-[11px] font-mono text-slate-400 tabular-nums">
                Stamina {progress.stamina}/100⚡ · DEX {effStats.dexterity} · INT {effStats.intelligence} · CHM {effStats.charm} · Baterai DSLR {progress.cameraGear.currentBattery}%
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 border border-[#2a354d] bg-[#161c2c] text-slate-300 hover:text-white hover:border-emerald-400"
            aria-label="Tutup Arena Jogging & Kombat"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {!combatSession ? (
            <div className="space-y-4">
              {/* Activity Mode Toggle: Jogging vs Patroli */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-[#0b0f18] border border-[#243048]">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      audioController?.playMenuSelect('tab');
                      setActivityMode('jogging');
                    }}
                    className={`px-3 py-1.5 text-xs font-mono border whitespace-nowrap transition-colors ${
                      activityMode === 'jogging'
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 font-bold'
                        : 'bg-[#121826] border-[#263147] text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    Jogging Kampus (Fokus DEX)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      audioController?.playMenuSelect('tab');
                      setActivityMode('patroli');
                    }}
                    className={`px-3 py-1.5 text-xs font-mono border whitespace-nowrap transition-colors ${
                      activityMode === 'patroli'
                        ? 'bg-purple-500/20 border-purple-400 text-purple-200 font-bold'
                        : 'bg-[#121826] border-[#263147] text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    Patroli Malam (Fokus INT &amp; Rival)
                  </button>
                </div>
                <span className="text-[11px] font-mono text-sky-300 tabular-nums">
                  Inisiatif Saat Ini: {Math.round(effStats.dexterity * 1.45 + effStats.intelligence * 0.95)} (DEX×1.45 + INT×0.95)
                </span>
              </div>

              {/* Jogging / Patrol Track Progress */}
              <div className="p-4 bg-[#0b0f18] border border-[#243048] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-emerald-300 inline-flex items-center gap-1.5">
                    <Footprints className="w-4 h-4" />
                    {activityMode === 'patroli'
                      ? 'Progres Patroli Pengintaian Malam'
                      : 'Progres Lari Kampus Hari Ini'}
                  </span>
                  <span className="font-mono text-slate-300 tabular-nums">
                    {jogProgressPct}% Selesai
                  </span>
                </div>
                <div className="h-2.5 bg-[#161d2b] border border-[#243048] overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-all"
                    style={{ width: `${jogProgressPct}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-400">
                  Aktivitas <span className="text-emerald-300">Jogging</span> &amp; <span className="text-purple-300">Patroli</span> melatih <span className="text-emerald-300">Dexterity</span> + <span className="text-sky-300">Intelligence</span> yang menentukan urutan giliran pertama saat bertemu Rival.
                </p>
              </div>

              {/* Filtered Activity Routes */}
              <div className={`grid grid-cols-1 gap-3 ${filteredRoutes.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'}`}>
                {filteredRoutes.map((route) => {
                  const selected = route.id === selectedRoute.id;
                  return (
                    <div
                      key={route.id}
                      onClick={() => setSelectedRouteId(route.id)}
                      className={`p-4 border cursor-pointer flex flex-col justify-between gap-3 transition-colors ${
                        selected
                          ? 'bg-[#131b2b] border-emerald-400'
                          : 'bg-[#0b0f18] border-[#243048] hover:border-slate-500'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                          <span className="px-2 py-0.5 border border-emerald-500/40 bg-emerald-500/10 text-emerald-300">
                            {route.slotHint}
                          </span>
                          <span className="text-amber-300 tabular-nums">
                            -{route.staminaCost}⚡ Stamina
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-white">{route.name}</h4>
                        <p className="text-[11px] text-slate-400 leading-snug">
                          {route.description}
                        </p>
                        <div className="pt-1 text-[10px] font-mono text-sky-300 tabular-nums space-y-0.5">
                          <div>Hadiah: +{route.dexGain} DEX · +{route.intGain} INT · +¢{route.baseCoinReward}+</div>
                          <div className="text-rose-300">
                            Peluang Encounter Rival: {route.encounterChancePct}%
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedRouteId(route.id);
                          handleRunActivity(route);
                        }}
                        className="w-full py-2 px-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                      >
                        <Activity className="w-3.5 h-3.5" />
                        {route.activityType === 'patroli'
                          ? `Mulai Patroli (-${route.staminaCost}⚡)`
                          : `Mulai Jogging (-${route.staminaCost}⚡)`}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Manual Patrol / Rival Combat Selection */}
              <div className="p-4 bg-[#0b0f18] border border-[#243048] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1e283b] pb-2">
                  <span className="text-xs font-bold text-white inline-flex items-center gap-1.5">
                    <Swords className="w-4 h-4 text-rose-400" />
                    Tantang Lawan Patroli / Rival Langsung (Turn-Based RPG)
                  </span>
                  <button
                    type="button"
                    onClick={() => handleManualEncounter()}
                    className="px-3 py-1 bg-rose-500 hover:bg-rose-400 text-slate-950 text-[11px] font-bold"
                  >
                    Pertemuan Acak Sekarang
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {COMBAT_ENEMY_POOL.map((enemy) => (
                    <button
                      key={enemy.id}
                      type="button"
                      onClick={() => handleManualEncounter(enemy.id)}
                      className="p-3 bg-[#121826] hover:bg-[#1a2236] border border-[#263147] hover:border-rose-400 text-left space-y-1 transition-colors"
                    >
                      <div className="text-xs font-bold" style={{ color: enemy.accentColor }}>
                        {enemy.name}
                      </div>
                      <div className="text-[10px] text-slate-400">{enemy.roleTitle}</div>
                      <div className="text-[10px] font-mono text-slate-300 tabular-nums">
                        HP {enemy.maxHp} · Lemah: {enemy.weaknessStat.toUpperCase()}
                      </div>
                      <div className="text-[10px] font-mono text-emerald-300">
                        Reward: +¢{enemy.rewardCoins} · +1 SP
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* Turn-Based RPG Battle Stage */
            <div className="space-y-4">
              {/* DEX + INT Turn Order Evaluation Banner */}
              <div className="p-3 bg-[#0b0f18] border border-[#243048] flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2 py-0.5 border font-bold ${
                      combatSession.turnOrder.firstActor === 'player'
                        ? 'bg-emerald-500/15 border-emerald-400 text-emerald-300'
                        : 'bg-rose-500/15 border-rose-400 text-rose-300'
                    }`}
                  >
                    {combatSession.activityType === 'patroli' ? 'ENCOUNTER PATROLI' : 'ENCOUNTER JOGGING'}
                  </span>
                  <span className="text-slate-200">{combatSession.turnOrder.reason}</span>
                </div>
                <div className="flex items-center gap-2 text-[11px]">
                  <span className="text-sky-300">
                    Inisiatifmu: {combatSession.turnOrder.playerInitiative} vs Lawan: {combatSession.turnOrder.enemyInitiative}
                  </span>
                  {combatSession.turnOrder.bonusTacticalTurn && (
                    <span className="px-2 py-0.5 bg-amber-500/20 border border-amber-400 text-amber-200">
                      Bonus Giliran Taktis (+15 Focus)
                    </span>
                  )}
                </div>
              </div>

              {/* Arena Fighters Row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Player Card */}
                <div className="p-4 bg-[#0b0f18] border-2 border-sky-500/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[10px] font-mono text-sky-400 uppercase">
                        Penantang · {combatSession.routeName}
                      </div>
                      <h4 className="text-sm font-bold text-white">{progress.playerName}</h4>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                      {combatSession.lastPlayerDelta && (
                        <span className="px-2 py-0.5 bg-sky-500/20 border border-sky-400 text-sky-200 text-[10px]">
                          {combatSession.lastPlayerDelta}
                        </span>
                      )}
                      {combatSession.guardActive && (
                        <span className="px-2 py-0.5 bg-emerald-500/20 border border-emerald-400 text-emerald-200 text-[10px]">
                          GUARD
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs font-mono tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-emerald-300 inline-flex items-center gap-1">
                        <Heart className="w-3.5 h-3.5" /> HP
                      </span>
                      <span className="text-white">
                        {combatSession.playerHp}/{combatSession.playerMaxHp}
                      </span>
                    </div>
                    <div className="h-2.5 bg-[#161d2b] overflow-hidden">
                      <div
                        className="h-full bg-emerald-400 transition-all"
                        style={{
                          width: `${Math.round(
                            (combatSession.playerHp / combatSession.playerMaxHp) * 100
                          )}%`,
                        }}
                      />
                    </div>

                    <div className="flex justify-between pt-1">
                      <span className="text-amber-300 inline-flex items-center gap-1">
                        <Zap className="w-3.5 h-3.5" /> Focus Taktik
                      </span>
                      <span className="text-amber-200">{combatSession.playerFocus}/100</span>
                    </div>
                    <div className="h-2 bg-[#161d2b] overflow-hidden">
                      <div
                        className="h-full bg-amber-400 transition-all"
                        style={{ width: `${combatSession.playerFocus}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 pt-1 border-t border-[#1e283b]">
                    <span>DEX:{effStats.dexterity} · INT:{effStats.intelligence} · CHM:{effStats.charm}</span>
                    <span className="inline-flex items-center gap-1 text-sky-300">
                      <BatteryCharging className="w-3 h-3" />
                      {progress.cameraGear.currentBattery}%
                    </span>
                  </div>
                </div>

                {/* Enemy Card */}
                <div
                  className="p-4 bg-[#0b0f18] border-2 space-y-3"
                  style={{ borderColor: combatSession.enemy.accentColor }}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[10px] font-mono text-rose-300 uppercase">
                        Giliran #{combatSession.turnNumber} · {combatSession.enemy.roleTitle}
                      </div>
                      <h4
                        className="text-sm font-bold"
                        style={{ color: combatSession.enemy.accentColor }}
                      >
                        {combatSession.enemy.name}
                      </h4>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono text-[10px]">
                      {combatSession.enemy.stunnedTurns > 0 && (
                        <span className="px-2 py-0.5 bg-amber-500/20 border border-amber-400 text-amber-200">
                          SILAU ({combatSession.enemy.stunnedTurns}t)
                        </span>
                      )}
                      {combatSession.enemy.atkDebuffTurns > 0 && (
                        <span className="px-2 py-0.5 bg-purple-500/20 border border-purple-400 text-purple-200">
                          ATK -35% ({combatSession.enemy.atkDebuffTurns}t)
                        </span>
                      )}
                      {combatSession.lastEnemyDelta && (
                        <span className="px-2 py-0.5 bg-rose-500/20 border border-rose-400 text-rose-200">
                          {combatSession.lastEnemyDelta}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs font-mono tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-rose-300">HP Lawan</span>
                      <span className="text-white">
                        {combatSession.enemy.hp}/{combatSession.enemy.maxHp}
                      </span>
                    </div>
                    <div className="h-2.5 bg-[#161d2b] overflow-hidden">
                      <div
                        className="h-full bg-rose-500 transition-all"
                        style={{
                          width: `${Math.round(
                            (combatSession.enemy.hp / combatSession.enemy.maxHp) * 100
                          )}%`,
                        }}
                      />
                    </div>
                  </div>

                  {enemyIntent && (
                    <div className="p-2.5 bg-[#121826] border border-[#243048] flex items-center justify-between text-[11px] font-mono">
                      <span className="text-slate-300">
                        Niat Lawan: <strong className="text-amber-300">{enemyIntent.label}</strong>
                      </span>
                      <span className="text-rose-300 tabular-nums">
                        {enemyIntent.isStunned ? '0 DMG' : `~${enemyIntent.estimatedDamage} DMG`}
                      </span>
                    </div>
                  )}

                  <div className="text-[10px] font-mono text-slate-400">
                    Kelemahan Taktik: <span className="text-amber-300">{combatSession.enemy.weaknessStat.toUpperCase()}</span>
                  </div>
                </div>
              </div>

              {/* Action Controls or Resolution */}
              {combatSession.phase === 'PLAYER_TURN' || combatSession.phase === 'ENEMY_TURN' ? (
                <div className="p-4 bg-[#0b0f18] border border-[#243048] space-y-3">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-sky-300 font-bold">
                      {combatSession.phase === 'PLAYER_TURN'
                        ? 'GILIRANMU — PILIH AKSI KOMBAT'
                        : 'GILIRAN LAWAN SEDANG BERLANGSUNG...'}
                    </span>
                    <button
                      type="button"
                      disabled={combatSession.phase !== 'PLAYER_TURN'}
                      onClick={() => handleCombatAction({ type: 'retreat' })}
                      className="px-2.5 py-1 bg-[#161c2c] border border-[#2f3d59] text-slate-300 hover:border-rose-400 text-[11px] disabled:opacity-50"
                    >
                      Kabur Aman
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                    <button
                      type="button"
                      disabled={combatSession.phase !== 'PLAYER_TURN'}
                      onClick={() => handleCombatAction({ type: 'quick_strike' })}
                      className="p-3 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/60 text-left disabled:opacity-50"
                    >
                      <div className="text-xs font-bold text-emerald-200 flex items-center gap-1.5">
                        <Footprints className="w-3.5 h-3.5" />
                        Serang Cepat (DEX)
                      </div>
                      <div className="text-[10px] font-mono text-slate-300 mt-0.5">
                        Damage fisik +18 Focus
                      </div>
                    </button>

                    <button
                      type="button"
                      disabled={combatSession.phase !== 'PLAYER_TURN'}
                      onClick={() => handleCombatAction({ type: 'dslr_flash' })}
                      className="p-3 bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/60 text-left disabled:opacity-50"
                    >
                      <div className="text-xs font-bold text-sky-200 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" />
                        Kilatan Flash DSLR (INT)
                      </div>
                      <div className="text-[10px] font-mono text-slate-300 mt-0.5">
                        -20 Focus · -8% Baterai · Stun 1t
                      </div>
                    </button>

                    <button
                      type="button"
                      disabled={combatSession.phase !== 'PLAYER_TURN'}
                      onClick={() => handleCombatAction({ type: 'charm_negotiate' })}
                      className="p-3 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/60 text-left disabled:opacity-50"
                    >
                      <div className="text-xs font-bold text-rose-200 flex items-center gap-1.5">
                        <Heart className="w-3.5 h-3.5" />
                        Negosiasi / Pesona (CHM)
                      </div>
                      <div className="text-[10px] font-mono text-slate-300 mt-0.5">
                        Turunkan ATK lawan -35% (2t)
                      </div>
                    </button>

                    <button
                      type="button"
                      disabled={combatSession.phase !== 'PLAYER_TURN'}
                      onClick={() => handleCombatAction({ type: 'guard_focus' })}
                      className="p-3 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/60 text-left disabled:opacity-50"
                    >
                      <div className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5" />
                        Bertahan &amp; Fokus
                      </div>
                      <div className="text-[10px] font-mono text-slate-300 mt-0.5">
                        -65% DMG masuk · +8 HP · +28 Focus
                      </div>
                    </button>
                  </div>

                  {/* Tactical Daily Supplies */}
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1e283b]">
                    <span className="text-[11px] font-mono text-slate-400">Bekal Ransel:</span>
                    <select
                      value={selectedSupplyId}
                      onChange={(e) => setSelectedSupplyId(e.target.value as DailySupplyId)}
                      className="bg-[#121826] border border-[#2a364f] px-2.5 py-1.5 text-xs font-mono text-slate-200"
                    >
                      {DAILY_SUPPLY_ITEMS.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} (Stok: x{progress.dailySuppliesInventory[item.id] ?? 0})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={
                        combatSession.phase !== 'PLAYER_TURN' ||
                        (progress.dailySuppliesInventory[selectedSupplyId] ?? 0) <= 0
                      }
                      onClick={() =>
                        handleCombatAction({ type: 'use_supply', supplyId: selectedSupplyId })
                      }
                      className="px-3 py-1.5 bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-xs font-bold"
                    >
                      Gunakan Bekal
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-4 bg-[#0b0f18] border border-emerald-500/50 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-sm font-bold text-white">
                      {combatSession.phase === 'VICTORY'
                        ? `Kemenangan! ${combatSession.enemy.name} Berhasil Dikalahkan`
                        : combatSession.phase === 'ESCAPED'
                          ? 'Berhasil Mundur dari Pertemuan'
                          : 'Kalah di Lintasan — Pulihkan Diri Dulu'}
                    </div>
                    <p className="text-xs text-slate-300">
                      {combatSession.logs[0]}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCombatSession(null)}
                      className="px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
                    >
                      Kembali ke Lintasan Jogging
                    </button>
                    <button
                      type="button"
                      onClick={() => handleManualEncounter(combatSession.enemy.id)}
                      className="px-3.5 py-2 bg-[#161c2c] border border-sky-400 text-sky-200 text-xs font-mono"
                    >
                      Tanding Ulang
                    </button>
                  </div>
                </div>
              )}

              {/* Combat Logs */}
              <div className="p-3.5 bg-[#090d14] border border-[#1f293d] space-y-1.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  Log Pertarungan Turn-Based
                </div>
                <div className="space-y-1 text-xs font-mono text-slate-200">
                  {combatSession.logs.map((entry, idx) => (
                    <div
                      key={`${idx}_${entry.slice(0, 12)}`}
                      className={idx === 0 ? 'text-amber-200 font-semibold' : 'text-slate-400'}
                    >
                      {idx === 0 ? '▸ ' : '• '}
                      {entry}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-2.5 bg-[#0a0d14] border-t border-[#243048] flex items-center justify-between text-[11px] font-mono text-slate-400">
          <span>
            Stat DEX, INT, CHM &amp; Upgrade Lensa DSLR langsung memperkuat damage &amp; pertahanan kombat.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 bg-[#161c2c] border border-[#2f3d59] text-slate-200 hover:border-emerald-400"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
