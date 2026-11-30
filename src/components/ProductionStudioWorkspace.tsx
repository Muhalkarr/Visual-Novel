import React, { useState, useEffect } from 'react';
import {
  Clapperboard,
  GitFork,
  Grid,
  Volume2,
  SunMedium,
  Layers,
  Map,
  Heart,
  RotateCcw,
  Download,
  User,
  Users,
  ShieldCheck,
  HeartHandshake,
  TrendingUp,
  TrendingDown,
  Minus,
} from 'lucide-react';
import { LineChart, Line, ResponsiveContainer, Tooltip, YAxis } from 'recharts';
import { CutsceneDirector } from './CutsceneDirector';
import { ReplayDebugger } from './ReplayDebugger';
import { BehaviorTreeEditor } from './BehaviorTreeEditor';
import { SpriteSheetAutoSlicer } from './SpriteSheetAutoSlicer';
import { LocalizationCsvImporter } from './LocalizationCsvImporter';
import { AudioMixerSequencer } from './AudioMixerSequencer';
import { AndroidIconSlicer } from './AndroidIconSlicer';
import { TiledHitboxImporter } from './TiledHitboxImporter';
import { FlameTestGenerator } from './FlameTestGenerator';
import { GlslShaderPlayground } from './GlslShaderPlayground';
import { GradleKeystoreConfigurator } from './GradleKeystoreConfigurator';
import { AdbLogcatProfilerHelper } from './AdbLogcatProfilerHelper';
import { ParticleVfxComposer } from './ParticleVfxComposer';
import { CameraDeadzoneDesigner } from './CameraDeadzoneDesigner';
import { VnPortraitSyncPreviewer } from './VnPortraitSyncPreviewer';
import { AndroidTierStressSimulator } from './AndroidTierStressSimulator';
import { WorldMapQuestFlowGraph } from './WorldMapQuestFlowGraph';
import { SaveLoadInventoryBuilder } from './SaveLoadInventoryBuilder';
import { VirtualJoystickHudDesigner } from './VirtualJoystickHudDesigner';
import { FullProjectZipExporter } from './FullProjectZipExporter';
import { CharacterAffinityRadar } from './CharacterAffinityRadar';
import { CapturedReplaySession } from '../types/replaySession';
import {
  AFFINITY_TIER_LABELS,
  AffinityHistoryPoint,
  DEFAULT_WORLD_CHARACTER_AFFINITY,
  DEFAULT_WORLD_SCHEMA,
  ROMANCE_CHARACTERS,
  SaveDaoSchema,
  WorldQuestSchema,
  computeAffinityTier,
} from '../types/studioGameSchema';

export type ProductionCategory =
  | 'cutscene_replay'
  | 'behavior_tree'
  | 'world_save_hud'
  | 'sprite_l10n'
  | 'audio_ikon_tilemap'
  | 'shader_test_adb';

interface ProductionStudioWorkspaceProps {
  initialCategory?: ProductionCategory;
  replaySessions: CapturedReplaySession[];
  activeReplaySessionId: string;
  onSelectReplaySession: (id: string) => void;
  onImportReplaySession: (session: CapturedReplaySession) => void;
  worldSchema?: WorldQuestSchema;
  onChangeWorldSchema?: (next: WorldQuestSchema) => void;
  saveSchema?: SaveDaoSchema;
  onChangeSaveSchema?: (next: SaveDaoSchema) => void;
}

export const ProductionStudioWorkspace: React.FC<ProductionStudioWorkspaceProps> = ({
  initialCategory = 'cutscene_replay',
  replaySessions,
  activeReplaySessionId,
  onSelectReplaySession,
  onImportReplaySession,
  worldSchema,
  onChangeWorldSchema,
  saveSchema,
  onChangeSaveSchema,
}) => {
  const [category, setCategory] = useState<ProductionCategory>(initialCategory);
  const [focusedCharId, setFocusedCharId] = useState<string | null>(null);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  const categories: {
    id: ProductionCategory;
    label: string;
    subtitle: string;
    Icon: React.ElementType;
  }[] = [
    {
      id: 'cutscene_replay',
      label: 'Cutscene, Kamera & VFX',
      subtitle: 'CutsceneDirector, Replay, Camera & VFX',
      Icon: Clapperboard,
    },
    {
      id: 'behavior_tree',
      label: 'Behavior Tree AI',
      subtitle: 'Drag-and-Drop Patrol / Chase Editor',
      Icon: GitFork,
    },
    {
      id: 'world_save_hud',
      label: 'Dunia, Save & HUD',
      subtitle: 'Quest Graph, Save Schema & Joystick HUD',
      Icon: Map,
    },
    {
      id: 'sprite_l10n',
      label: 'Sprite, Potret & L10n',
      subtitle: 'Auto-Slicer, VN Portrait & CSV',
      Icon: Grid,
    },
    {
      id: 'audio_ikon_tilemap',
      label: 'Audio, Ikon & Tilemap',
      subtitle: 'SFX Mixer, Mipmap ZIP & Tiled .tmx',
      Icon: Volume2,
    },
    {
      id: 'shader_test_adb',
      label: 'Build ZIP, Shader & Stress',
      subtitle: 'Full ZIP Export, GLSL, Logcat & Tier Sim',
      Icon: SunMedium,
    },
  ];

  const getMilestoneBadge = (score: number) => {
    if (score >= 80) return { label: 'Confidant', icon: HeartHandshake, color: '#fb7185' };
    if (score >= 55) return { label: 'Trusted', icon: ShieldCheck, color: '#f59e0b' };
    if (score >= 30) return { label: 'Friend', icon: Users, color: '#38bdf8' };
    return { label: 'Acquaintance', icon: User, color: '#94a3b8' };
  };

  const getAffinityTrend = (historyList?: AffinityHistoryPoint[]) => {
    if (!historyList || historyList.length < 2) {
      return { delta: 0, label: '0%', color: '#94a3b8', Icon: Minus };
    }
    const curr = historyList[historyList.length - 1].score;
    const prev = historyList[historyList.length - 2].score;
    const delta = curr - prev;
    if (delta > 0) return { delta, label: `+${delta}%`, color: '#34d399', Icon: TrendingUp };
    if (delta < 0) return { delta, label: `${delta}%`, color: '#fb7185', Icon: TrendingDown };
    return { delta: 0, label: '0%', color: '#94a3b8', Icon: Minus };
  };

  const handleExportCsv = () => {
    const schema = worldSchema ?? DEFAULT_WORLD_SCHEMA;
    const affinityMap = schema.characterAffinity ?? DEFAULT_WORLD_CHARACTER_AFFINITY;
    const historyMap = schema.characterAffinityHistory ?? {};

    let csv = '=== CHARACTER AFFINITY SNAPSHOT ===\n';
    csv += 'Character ID,Name,Role,Score,Tier,Milestone\n';
    ROMANCE_CHARACTERS.forEach((ch) => {
      const score = affinityMap[ch.id] ?? 30;
      const tier = computeAffinityTier(score);
      const milestone = getMilestoneBadge(score).label;
      csv += `"${ch.id}","${ch.name}","${ch.role}",${score},"${tier}","${milestone}"\n`;
    });

    csv += '\n=== AFFINITY HISTORY LOG ===\n';
    csv += 'Character ID,Character Name,Timestamp,Score,Source\n';
    ROMANCE_CHARACTERS.forEach((ch) => {
      const hist = historyMap[ch.id] ?? [];
      hist.forEach((pt) => {
        csv += `"${ch.id}","${ch.name}","${pt.timestamp}",${pt.score},"${pt.source}"\n`;
      });
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `character_affinity_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleBulkResetAffinity = () => {
    if (!onChangeWorldSchema) return;
    const baseSchema = worldSchema ?? DEFAULT_WORLD_SCHEMA;
    const nowStr = new Date().toLocaleTimeString('id-ID', { hour12: false });
    const nowMs = Date.now();
    const nextHistory = { ...(baseSchema.characterAffinityHistory ?? {}) };

    Object.keys(DEFAULT_WORLD_CHARACTER_AFFINITY).forEach((charId) => {
      const defScore = DEFAULT_WORLD_CHARACTER_AFFINITY[charId];
      const histList = nextHistory[charId] ? [...nextHistory[charId]] : [];
      histList.push({ timestamp: nowStr, recordedAtMs: nowMs, score: defScore, source: 'reset' });
      nextHistory[charId] = histList.slice(-24);
    });

    onChangeWorldSchema({
      ...baseSchema,
      characterAffinity: { ...DEFAULT_WORLD_CHARACTER_AFFINITY },
      characterAffinityHistory: nextHistory,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 pb-4 border-b border-[#1e2638]">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2 font-['Plus_Jakarta_Sans']">
            <Layers className="w-5 h-5 text-sky-400 shrink-0" />
            <span>Studio Produksi Lanjutan (20 Modul Terpadu)</span>
          </h2>
          <p className="text-sm text-slate-400 mt-1 max-w-3xl font-['DM_Sans']">
            Bengkel produksi game penuh: Multi-Room Camera Deadzone, Particle VFX gradien &amp; kurva, CutsceneDirector, ReplayDebugger, Behavior Tree AI, Quest Flow Graph, Save/Load Schema, Virtual Joystick HUD, hingga Full Flutter-Flame ZIP Exporter siap kompilasi APK.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {categories.map(({ id, label, subtitle, Icon }) => {
            const isActive = category === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setCategory(id)}
                className={`p-3 rounded-xl border text-left transition-colors space-y-1 ${
                  isActive
                    ? 'bg-[#182132] border-sky-500 text-white'
                    : 'bg-[#121722] border-[#1e2638] text-slate-300 hover:border-[#2a3854]'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold font-['Plus_Jakarta_Sans']">
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-sky-400' : 'text-slate-400'}`} />
                  <span className="whitespace-nowrap">{label}</span>
                </div>
                <div className="text-[11px] text-slate-400 font-['DM_Sans'] truncate">
                  {subtitle}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {category === 'cutscene_replay' && (
        <div className="space-y-6">
          <CameraDeadzoneDesigner />
          <ParticleVfxComposer />
          <CutsceneDirector />
          <ReplayDebugger
            sessions={replaySessions}
            activeSessionId={activeReplaySessionId}
            onSelectSession={onSelectReplaySession}
            onImportSession={onImportReplaySession}
          />
        </div>
      )}

      {category === 'behavior_tree' && (
        <div className="space-y-6">
          <BehaviorTreeEditor />
        </div>
      )}

      {category === 'world_save_hud' && (
        <div className="space-y-6">
          {/* Character Affinity Map Panel (WorldQuestSchema.characterAffinity) */}
          <div className="p-5 rounded-xl bg-[#121722] border border-[#1e2638] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#1e2638]">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400">
                  <Heart className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-white font-['Plus_Jakarta_Sans']">
                    Statistik Afeksi Karakter VN (WorldQuestSchema.characterAffinity)
                  </h3>
                  <p className="text-xs text-slate-400 font-['DM_Sans']">
                    Pelacakan nilai afeksi seluruh karakter Visual Novel yang tersinkronisasi antara Simulator dan skema dunia.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500/15 border border-sky-500/30 hover:border-sky-400 text-xs text-sky-200 whitespace-nowrap shrink-0 transition-colors font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh CSV</span>
                </button>
                {onChangeWorldSchema && (
                  <button
                    type="button"
                    onClick={handleBulkResetAffinity}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0c1018] border border-[#243048] hover:border-rose-400/50 text-xs text-slate-200 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Afeksi (Default)</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              <div className="lg:col-span-5 flex flex-col">
                <CharacterAffinityRadar
                  characters={ROMANCE_CHARACTERS}
                  affinityMap={worldSchema?.characterAffinity ?? DEFAULT_WORLD_CHARACTER_AFFINITY}
                  focusedCharId={focusedCharId}
                  onFocusChar={setFocusedCharId}
                />
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3 content-start">
                {ROMANCE_CHARACTERS.map((ch) => {
                  const activeMap =
                    worldSchema?.characterAffinity ?? DEFAULT_WORLD_CHARACTER_AFFINITY;
                  const score = Math.max(
                    0,
                    Math.min(100, activeMap[ch.id] ?? DEFAULT_WORLD_CHARACTER_AFFINITY[ch.id] ?? 30)
                  );
                  const tierInfo = AFFINITY_TIER_LABELS[computeAffinityTier(score)];
                  const milestone = getMilestoneBadge(score);
                  const MilestoneIcon = milestone.icon;
                  const historyPoints = worldSchema?.characterAffinityHistory?.[ch.id] ?? [];
                  const trend = getAffinityTrend(historyPoints);
                  const TrendIcon = trend.Icon;
                  const isHighlighted = focusedCharId === ch.id;

                  const handleSetScore = (nextScore: number) => {
                    if (!onChangeWorldSchema) return;
                    const clamped = Math.max(0, Math.min(100, Math.round(nextScore)));
                    const baseSchema = worldSchema ?? DEFAULT_WORLD_SCHEMA;
                    const nowStr = new Date().toLocaleTimeString('id-ID', { hour12: false });
                    const nowMs = Date.now();
                    const nextHistory = { ...(baseSchema.characterAffinityHistory ?? {}) };
                    const histList = nextHistory[ch.id] ? [...nextHistory[ch.id]] : [];
                    histList.push({ timestamp: nowStr, recordedAtMs: nowMs, score: clamped, source: 'studio' });
                    nextHistory[ch.id] = histList.slice(-24);

                    onChangeWorldSchema({
                      ...baseSchema,
                      characterAffinity: {
                        ...DEFAULT_WORLD_CHARACTER_AFFINITY,
                        ...(baseSchema.characterAffinity ?? {}),
                        [ch.id]: clamped,
                      },
                      characterAffinityHistory: nextHistory,
                    });
                  };

                  return (
                    <div
                      key={ch.id}
                      onMouseEnter={() => setFocusedCharId(ch.id)}
                      onMouseLeave={() => setFocusedCharId(null)}
                      className={`p-3.5 rounded-xl bg-[#0c1018] border transition-colors space-y-2.5 ${
                        isHighlighted ? 'border-rose-400/70 bg-[#111726]' : 'border-[#1e2638]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: ch.color }}
                            />
                            <span className="text-sm font-bold text-white font-['Plus_Jakarta_Sans']">
                              {ch.name}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{ch.role}</div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="flex items-center justify-end gap-1.5">
                            <span className="text-sm font-mono font-bold text-white tabular-nums">
                              {score}%
                            </span>
                            {TrendIcon && (
                              <span
                                className="inline-flex items-center text-[11px] font-mono font-bold"
                                style={{ color: trend.color }}
                                title={`Tren: ${trend.label}`}
                              >
                                <TrendIcon className="w-3 h-3 inline" />
                                <span>{trend.label}</span>
                              </span>
                            )}
                          </div>
                          <div
                            className="text-[10px] font-mono"
                            style={{ color: tierInfo.color }}
                          >
                            {tierInfo.label}
                          </div>
                        </div>
                      </div>

                      {/* Milestone Badge Row */}
                      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#141b2a] border border-[#202c44]">
                        <span className="text-[10px] font-mono text-slate-400">Milestone</span>
                        <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: milestone.color }}>
                          <MilestoneIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>{milestone.label}</span>
                        </div>
                      </div>

                      {/* Recharts History Sparkline */}
                      {historyPoints.length > 0 && (
                        <div className="h-14 w-full bg-[#0a0d14]/70 rounded-lg p-1 border border-[#182136]">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={historyPoints}>
                              <YAxis domain={[0, 100]} hide />
                              <Tooltip
                                content={({ payload }) => {
                                  if (!payload || payload.length === 0) return null;
                                  const data = payload[0].payload as AffinityHistoryPoint;
                                  return (
                                    <div className="px-2 py-1 rounded bg-[#0f172a] border border-[#232f48] text-[10px] font-mono text-slate-200 shadow-md">
                                      <div>{data.timestamp} ({data.source.toUpperCase()})</div>
                                      <div className="font-bold text-rose-400">{data.score}%</div>
                                    </div>
                                  );
                                }}
                              />
                              <Line
                                type="monotone"
                                dataKey="score"
                                stroke={ch.color}
                                strokeWidth={2}
                                dot={false}
                                isAnimationActive={false}
                              />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      )}

                      <div className="h-1.5 rounded-full bg-[#151c2b] overflow-hidden">
                        <div
                          className="h-full transition-all duration-200"
                          style={{ width: `${score}%`, backgroundColor: ch.color }}
                        />
                      </div>

                      {onChangeWorldSchema && (
                        <div className="flex items-center gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() => handleSetScore(score - 5)}
                            className="px-2 py-0.5 rounded bg-[#121722] border border-[#243048] text-[11px] font-mono text-slate-300 hover:text-white"
                            aria-label={`Kurangi afeksi ${ch.name}`}
                          >
                            -5
                          </button>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={score}
                            onChange={(e) => handleSetScore(Number(e.target.value))}
                            className="flex-1 accent-rose-400 cursor-pointer"
                            aria-label={`Slider afeksi ${ch.name}`}
                          />
                          <button
                            type="button"
                            onClick={() => handleSetScore(score + 5)}
                            className="px-2 py-0.5 rounded bg-[#121722] border border-[#243048] text-[11px] font-mono text-slate-300 hover:text-white"
                            aria-label={`Tambah afeksi ${ch.name}`}
                          >
                            +5
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <WorldMapQuestFlowGraph schema={worldSchema} onChangeSchema={onChangeWorldSchema} />
          <SaveLoadInventoryBuilder schema={saveSchema} onChangeSchema={onChangeSaveSchema} />
          <VirtualJoystickHudDesigner />
        </div>
      )}

      {category === 'sprite_l10n' && (
        <div className="space-y-6">
          <SpriteSheetAutoSlicer />
          <VnPortraitSyncPreviewer />
          <LocalizationCsvImporter />
        </div>
      )}

      {category === 'audio_ikon_tilemap' && (
        <div className="space-y-6">
          <AudioMixerSequencer />
          <AndroidIconSlicer />
          <TiledHitboxImporter />
        </div>
      )}

      {category === 'shader_test_adb' && (
        <div className="space-y-6">
          <FullProjectZipExporter />
          <AndroidTierStressSimulator />
          <GlslShaderPlayground />
          <FlameTestGenerator />
          <GradleKeystoreConfigurator />
          <AdbLogcatProfilerHelper />
        </div>
      )}
    </div>
  );
};
