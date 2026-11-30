import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  GitBranch,
  KeyRound,
  RotateCcw,
  Shield,
  Sparkles,
} from 'lucide-react';
import {
  STEALTH_SKILL_TREE_NODES,
  StealthSkillTree,
} from '../types/studioGameSchema';

type DartTabId = 'model' | 'riverpod' | 'flame';

interface GraphNodeDef {
  key: keyof StealthSkillTree;
  x: number;
  y: number;
  branch: 'lockpick' | 'stealth';
  prereq?: keyof StealthSkillTree;
  accent: string;
}

const GRAPH_LAYOUT: GraphNodeDef[] = [
  { key: 'lockpickMastery', x: 150, y: 120, branch: 'lockpick', accent: '#f59e0b' },
  { key: 'quickHands', x: 150, y: 245, branch: 'lockpick', prereq: 'lockpickMastery', accent: '#fb923c' },
  { key: 'shadowStep', x: 430, y: 120, branch: 'stealth', accent: '#38bdf8' },
  { key: 'silentShutter', x: 430, y: 245, branch: 'stealth', prereq: 'shadowStep', accent: '#34d399' },
];

export const SkillTreeFlameGenerator: React.FC = () => {
  const [skills, setSkills] = useState<StealthSkillTree>({
    lockpickMastery: 1,
    quickHands: 0,
    shadowStep: 1,
    silentShutter: 1,
  });
  const [selectedKey, setSelectedKey] = useState<keyof StealthSkillTree>('lockpickMastery');
  const [skillPoints, setSkillPoints] = useState<number>(6);
  const [activeTab, setActiveTab] = useState<DartTabId>('model');
  const [copied, setCopied] = useState(false);

  const selectedMeta =
    STEALTH_SKILL_TREE_NODES.find((n) => n.key === selectedKey) ?? STEALTH_SKILL_TREE_NODES[0];
  const selectedLayout = GRAPH_LAYOUT.find((g) => g.key === selectedKey) ?? GRAPH_LAYOUT[0];

  const isPrereqMet = (key: keyof StealthSkillTree): boolean => {
    const g = GRAPH_LAYOUT.find((n) => n.key === key);
    if (!g?.prereq) return true;
    return skills[g.prereq] >= 1;
  };

  const handleUpgrade = (key: keyof StealthSkillTree) => {
    const node = STEALTH_SKILL_TREE_NODES.find((n) => n.key === key);
    if (!node) return;
    if (!isPrereqMet(key)) return;
    const cur = skills[key];
    if (cur >= node.maxLevel || skillPoints < node.costSpPerLevel) return;
    setSkills((prev) => ({ ...prev, [key]: cur + 1 }));
    setSkillPoints((sp) => sp - node.costSpPerLevel);
  };

  const handleDowngrade = (key: keyof StealthSkillTree) => {
    const node = STEALTH_SKILL_TREE_NODES.find((n) => n.key === key);
    if (!node) return;
    const cur = skills[key];
    if (cur <= 0) return;
    // Prevent breaking dependent node prerequisite if cur goes 1 -> 0
    const child = GRAPH_LAYOUT.find((g) => g.prereq === key);
    if (cur === 1 && child && skills[child.key] > 0) return;
    setSkills((prev) => ({ ...prev, [key]: cur - 1 }));
    setSkillPoints((sp) => sp + node.costSpPerLevel);
  };

  const handleReset = () => {
    setSkills({ lockpickMastery: 0, quickHands: 0, shadowStep: 0, silentShutter: 0 });
    setSkillPoints(9);
  };

  const metrics = useMemo(() => {
    const lockpickZonePct = 22 + skills.lockpickMastery * 14;
    const needleSpeedMult = Number((1 - skills.lockpickMastery * 0.12).toFixed(2));
    const suspicionMult = Number(Math.max(0.35, 1 - skills.shadowStep * 0.14).toFixed(2));
    const noiseRadiusPx = Math.max(30, 68 - skills.shadowStep * 9);
    const shutterBatteryCost = Math.max(4, Math.round(12 * (1 - skills.silentShutter * 0.15)));
    const quickHandsBonusPct = skills.quickHands * 15;
    return {
      lockpickZonePct,
      needleSpeedMult,
      suspicionMult,
      noiseRadiusPx,
      shutterBatteryCost,
      quickHandsBonusPct,
    };
  }, [skills]);

  const dartFiles = useMemo(() => {
    const modelCode = `// lib/models/stealth_skill_tree.dart
enum SkillBranch { lockpick, stealth }

class SkillNodeSpec {
  final String id;
  final String title;
  final SkillBranch branch;
  final int maxLevel;
  final String? prerequisiteId;
  final int spCost;

  const SkillNodeSpec({
    required this.id,
    required this.title,
    required this.branch,
    this.maxLevel = 3,
    this.prerequisiteId,
    this.spCost = 1,
  });
}

class StealthSkillTreeData {
  final int lockpickMastery; // Lv.${skills.lockpickMastery}/3
  final int quickHands;      // Lv.${skills.quickHands}/3
  final int shadowStep;      // Lv.${skills.shadowStep}/3
  final int silentShutter;   // Lv.${skills.silentShutter}/3

  const StealthSkillTreeData({
    this.lockpickMastery = ${skills.lockpickMastery},
    this.quickHands = ${skills.quickHands},
    this.shadowStep = ${skills.shadowStep},
    this.silentShutter = ${skills.silentShutter},
  });

  static const List<SkillNodeSpec> nodes = [
    SkillNodeSpec(id: 'lockpickMastery', title: 'Ahli Pembobol Kunci', branch: SkillBranch.lockpick),
    SkillNodeSpec(
      id: 'quickHands',
      title: 'Tangan Cekatan',
      branch: SkillBranch.lockpick,
      prerequisiteId: 'lockpickMastery',
    ),
    SkillNodeSpec(id: 'shadowStep', title: 'Langkah Bayangan', branch: SkillBranch.stealth),
    SkillNodeSpec(
      id: 'silentShutter',
      title: 'Rana Kamera Senyap',
      branch: SkillBranch.stealth,
      prerequisiteId: 'shadowStep',
    ),
  ];

  int levelOf(String id) {
    switch (id) {
      case 'lockpickMastery': return lockpickMastery;
      case 'quickHands': return quickHands;
      case 'shadowStep': return shadowStep;
      case 'silentShutter': return silentShutter;
      default: return 0;
    }
  }

  bool canUpgrade(SkillNodeSpec spec, int availableSp) {
    if (levelOf(spec.id) >= spec.maxLevel || availableSp < spec.spCost) return false;
    if (spec.prerequisiteId != null && levelOf(spec.prerequisiteId!) < 1) return false;
    return true;
  }

  /// Gameplay modifiers injected straight into Flame components
  double get lockpickSuccessZoneWidth => 0.22 + (lockpickMastery * 0.14);
  double get lockpickNeedleSpeedScale => 1.0 - (lockpickMastery * 0.12);
  double get suspicionGainMultiplier => (1.0 - shadowStep * 0.14).clamp(0.35, 1.0);
  double get footstepNoiseRadius => (68.0 - shadowStep * 9.0).clamp(30.0, 68.0);
  int get cameraShutterBatteryCost => (12 * (1.0 - silentShutter * 0.15)).round().clamp(4, 12);
  double get pickpocketCoinBonus => 1.0 + (quickHands * 0.15);

  StealthSkillTreeData copyWithLevel(String id, int nextLevel) => StealthSkillTreeData(
        lockpickMastery: id == 'lockpickMastery' ? nextLevel : lockpickMastery,
        quickHands: id == 'quickHands' ? nextLevel : quickHands,
        shadowStep: id == 'shadowStep' ? nextLevel : shadowStep,
        silentShutter: id == 'silentShutter' ? nextLevel : silentShutter,
      );
}`;

    const riverpodCode = `// lib/providers/skill_tree_riverpod.dart
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../models/stealth_skill_tree.dart';

class SkillTreeState {
  final StealthSkillTreeData tree;
  final int skillPoints;

  const SkillTreeState({required this.tree, required this.skillPoints});

  SkillTreeState copyWith({StealthSkillTreeData? tree, int? skillPoints}) =>
      SkillTreeState(tree: tree ?? this.tree, skillPoints: skillPoints ?? this.skillPoints);
}

class SkillTreeNotifier extends StateNotifier<SkillTreeState> {
  SkillTreeNotifier()
      : super(
          const SkillTreeState(
            tree: StealthSkillTreeData(),
            skillPoints: ${skillPoints},
          ),
        );

  bool upgradeNode(String nodeId) {
    final spec = StealthSkillTreeData.nodes.firstWhere((n) => n.id == nodeId);
    if (!state.tree.canUpgrade(spec, state.skillPoints)) return false;
    final nextLevel = state.tree.levelOf(nodeId) + 1;
    state = state.copyWith(
      tree: state.tree.copyWithLevel(nodeId, nextLevel),
      skillPoints: state.skillPoints - spec.spCost,
    );
    return true;
  }

  void grantSkillPoints(int delta) {
    state = state.copyWith(skillPoints: (state.skillPoints + delta).clamp(0, 99));
  }
}

final skillTreeProvider = StateNotifierProvider<SkillTreeNotifier, SkillTreeState>(
  (ref) => SkillTreeNotifier(),
);`;

    const flameCode = `// lib/game/mixins/flame_stealth_skill_mixin.dart
import 'package:flame/components.dart';
import '../../models/stealth_skill_tree.dart';

/// Attach ke PlayerAgentComponent atau GuardDetectionSystem di FlameGame
mixin FlameStealthSkillMixin on Component {
  StealthSkillTreeData activeSkills = const StealthSkillTreeData();

  void syncSkillsFromRiverpod(StealthSkillTreeData nextTree) {
    activeSkills = nextTree;
  }

  double computeEffectiveNoiseRadius({required bool isSneaking, required double weatherNoiseMult}) {
    final base = isSneaking ? 22.0 : activeSkills.footstepNoiseRadius;
    return (base * weatherNoiseMult).clamp(16.0, 72.0);
  }

  double computeSuspicionDelta({
    required double baseRatePerSec,
    required double dt,
    required double envDetectionMult,
  }) {
    return baseRatePerSec * activeSkills.suspicionGainMultiplier * envDetectionMult * dt;
  }

  bool evaluateLockpickAttempt(double needleNormalized, double targetCenter) {
    final halfWidth = activeSkills.lockpickSuccessZoneWidth / 2;
    return (needleNormalized - targetCenter).abs() <= halfWidth;
  }
}`;

    return {
      model: { filename: 'stealth_skill_tree.dart', content: modelCode },
      riverpod: { filename: 'skill_tree_riverpod.dart', content: riverpodCode },
      flame: { filename: 'flame_stealth_skill_mixin.dart', content: flameCode },
    };
  }, [skills, skillPoints]);

  const currentFile = dartFiles[activeTab];

  const handleCopy = () => {
    navigator.clipboard.writeText(currentFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const blob = new Blob([currentFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = currentFile.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div id="skill-tree-flame-generator" className="mt-8 pt-6 border-t border-[#1e2638] space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center gap-2 font-['Plus_Jakarta_Sans']">
            <GitBranch className="w-5 h-5 text-amber-400" />
            <span>Pohon Skill Interaktif (Lockpicking &amp; Stealth) + Generator Flame</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Klik node graf untuk mengatur level skill, simulasi parameter stealth &amp; lockpick di Flame, lalu ekspor kode Dart + Riverpod.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="px-3 py-1.5 rounded-lg bg-[#121722] border border-[#1e2638] text-xs font-mono text-amber-300 tabular-nums">
            SP Tersedia: <span className="font-bold">{skillPoints}</span>
          </div>
          <button
            onClick={handleReset}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1a2233] hover:bg-[#25324b] text-slate-200 border border-[#2a3854] text-xs font-medium whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
            <span>Reset Graf</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Interactive SVG Skill Graph & Inspector (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl bg-[#0d121c] border border-[#1e2638] p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Graf Cabang Skill Agent
              </span>
              <div className="flex items-center gap-3 text-[11px] font-mono">
                <span className="flex items-center gap-1 text-amber-300">
                  <KeyRound className="w-3 h-3" /> Lockpick
                </span>
                <span className="flex items-center gap-1 text-sky-300">
                  <Shield className="w-3 h-3" /> Stealth
                </span>
              </div>
            </div>

            <svg viewBox="0 0 580 310" className="w-full h-auto rounded-lg bg-[#080c14] border border-[#1a2335]">
              {/* Root Core Node */}
              <line x1="290" y1="44" x2="150" y2="120" stroke="#f59e0b" strokeOpacity="0.45" strokeWidth="2.5" strokeDasharray="5 4" />
              <line x1="290" y1="44" x2="430" y2="120" stroke="#38bdf8" strokeOpacity="0.45" strokeWidth="2.5" strokeDasharray="5 4" />

              {/* Prerequisite Edges */}
              {GRAPH_LAYOUT.filter((g) => g.prereq).map((g) => {
                const parent = GRAPH_LAYOUT.find((p) => p.key === g.prereq)!;
                const unlocked = skills[parent.key] >= 1;
                return (
                  <line
                    key={`edge_${g.key}`}
                    x1={parent.x}
                    y1={parent.y}
                    x2={g.x}
                    y2={g.y}
                    stroke={unlocked ? g.accent : '#334155'}
                    strokeWidth={unlocked ? 3.5 : 2}
                    strokeDasharray={unlocked ? undefined : '4 4'}
                  />
                );
              })}

              {/* Root Badge */}
              <g transform="translate(290, 44)">
                <rect x="-86" y="-18" width="172" height="36" rx="8" fill="#161f30" stroke="#475569" strokeWidth="1.5" />
                <text x="0" y="4" textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="700" fontFamily="monospace">
                  INTI OPERASI MALAM
                </text>
              </g>

              {/* Skill Nodes */}
              {GRAPH_LAYOUT.map((g) => {
                const meta = STEALTH_SKILL_TREE_NODES.find((n) => n.key === g.key)!;
                const lv = skills[g.key];
                const isSelected = selectedKey === g.key;
                const met = isPrereqMet(g.key);

                return (
                  <g
                    key={g.key}
                    transform={`translate(${g.x}, ${g.y})`}
                    onClick={() => setSelectedKey(g.key)}
                    className="cursor-pointer"
                  >
                    <rect
                      x="-106"
                      y="-34"
                      width="212"
                      height="68"
                      rx="10"
                      fill={isSelected ? '#1a2538' : '#111827'}
                      stroke={isSelected ? g.accent : met ? '#334155' : '#1e293b'}
                      strokeWidth={isSelected ? 2.5 : 1.5}
                      opacity={met ? 1 : 0.6}
                    />
                    <text x="0" y="-10" textAnchor="middle" fill="#f8fafc" fontSize="11.5" fontWeight="700">
                      {meta.title}
                    </text>
                    <text x="0" y="7" textAnchor="middle" fill={g.accent} fontSize="10" fontFamily="monospace">
                      {g.branch === 'lockpick' ? 'CABANG LOCKPICK' : 'CABANG STEALTH'} · LV {lv}/{meta.maxLevel}
                    </text>
                    {/* Level Pip Bars */}
                    {[0, 1, 2].map((pip) => (
                      <rect
                        key={pip}
                        x={-42 + pip * 30}
                        y="16"
                        width="24"
                        height="6"
                        rx="2"
                        fill={pip < lv ? g.accent : '#1e293b'}
                      />
                    ))}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Node Inspector & Live Modifiers */}
          <div className="rounded-xl bg-[#121722] border border-[#1e2638] p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: selectedLayout.accent }}
                  />
                  <h4 className="text-sm font-bold text-white">{selectedMeta.title}</h4>
                </div>
                <p className="text-xs text-slate-400 mt-1">{selectedMeta.effectPerLevel}</p>
                {selectedLayout.prereq && !isPrereqMet(selectedKey) && (
                  <p className="text-[11px] text-rose-400 mt-1 font-medium">
                    Prasyarat belum aktif: naikkan node induk minimal Lv.1 dahulu.
                  </p>
                )}
              </div>
              <span className="text-xs font-mono font-bold text-slate-200 tabular-nums shrink-0">
                Lv.{skills[selectedKey]}/{selectedMeta.maxLevel}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => handleUpgrade(selectedKey)}
                disabled={
                  !isPrereqMet(selectedKey) ||
                  skills[selectedKey] >= selectedMeta.maxLevel ||
                  skillPoints < selectedMeta.costSpPerLevel
                }
                className="flex-1 py-1.5 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap"
              >
                + Upgrade ({selectedMeta.costSpPerLevel} SP)
              </button>
              <button
                onClick={() => handleDowngrade(selectedKey)}
                disabled={skills[selectedKey] <= 0}
                className="py-1.5 px-3 rounded-lg bg-[#1a2233] hover:bg-[#25324b] disabled:opacity-40 text-slate-200 border border-[#2a3854] text-xs font-medium whitespace-nowrap"
              >
                - Turunkan
              </button>
            </div>

            {/* Live Flame Engine Output Telemetry */}
            <div className="pt-3 border-t border-[#1e2638]">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                <span>Output Runtime ke Flame Engine</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
                <div className="p-2 rounded-lg bg-[#0d121c] border border-[#1a2335]">
                  <span className="text-[10px] text-slate-400 block">Zona Pin Lockpick</span>
                  <span className="text-amber-300 font-bold">{metrics.lockpickZonePct}%</span>
                </div>
                <div className="p-2 rounded-lg bg-[#0d121c] border border-[#1a2335]">
                  <span className="text-[10px] text-slate-400 block">Skala Jarum Pin</span>
                  <span className="text-amber-300 font-bold">{metrics.needleSpeedMult}x</span>
                </div>
                <div className="p-2 rounded-lg bg-[#0d121c] border border-[#1a2335]">
                  <span className="text-[10px] text-slate-400 block">Laju Curiga Patroli</span>
                  <span className="text-sky-300 font-bold">{Math.round(metrics.suspicionMult * 100)}%</span>
                </div>
                <div className="p-2 rounded-lg bg-[#0d121c] border border-[#1a2335]">
                  <span className="text-[10px] text-slate-400 block">Daya Shutter DSLR</span>
                  <span className="text-emerald-300 font-bold">-{metrics.shutterBatteryCost}% / jepret</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Dart/Riverpod/Flame Code Output (7 cols) */}
        <div className="lg:col-span-7 rounded-xl overflow-hidden border border-[#1e2638] bg-[#0c1018]">
          <div className="px-3 py-2 bg-[#141b27] border-b border-[#1e2638] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {(
                [
                  { id: 'model', label: 'stealth_skill_tree.dart' },
                  { id: 'riverpod', label: 'skill_tree_riverpod.dart' },
                  { id: 'flame', label: 'flame_stealth_skill_mixin.dart' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition-colors whitespace-nowrap ${
                    activeTab === tab.id
                      ? 'bg-amber-500 text-slate-950 font-bold'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-[#1e283a]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={handleCopy}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1a2233] hover:bg-[#25324b] text-slate-200 border border-[#2a3854] text-[11px] font-mono whitespace-nowrap"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3 text-sky-400" />}
                <span>{copied ? 'Tersalin' : 'Copy'}</span>
              </button>
              <button
                onClick={handleDownload}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-bold whitespace-nowrap"
              >
                <Download className="w-3 h-3" />
                <span>Unduh .dart</span>
              </button>
            </div>
          </div>
          <pre className="p-4 text-xs font-mono text-slate-200 overflow-x-auto max-h-[460px] leading-relaxed">
            <code>{currentFile.content}</code>
          </pre>
        </div>
      </div>
    </div>
  );
};
