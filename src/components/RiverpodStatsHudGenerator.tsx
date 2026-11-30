import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpCircle,
  BookOpen,
  Camera,
  Check,
  Coffee,
  Copy,
  Download,
  Sparkles,
  Utensils,
} from 'lucide-react';
import {
  StatLevelUpEvent,
  detectStatLevelUps,
  getStatLevel,
} from '../engine/RecLifeCycleManager';
import { StudentStats } from '../types/studioGameSchema';

type TabKey = 'notifier' | 'hud_overlay';

export const RiverpodStatsHudGenerator: React.FC = () => {
  const [stats, setStats] = useState<StudentStats>({
    intelligence: 16,
    dexterity: 18,
    charm: 17,
  });
  const [recentEvents, setRecentEvents] = useState<StatLevelUpEvent[]>([
    { stat: 'dexterity', label: 'Dexterity', prevLevel: 1, newLevel: 2, value: 18 },
  ]);
  const [activeTab, setActiveTab] = useState<TabKey>('notifier');
  const [copied, setCopied] = useState(false);

  const applyMiniGameAction = (
    title: string,
    delta: Partial<StudentStats>
  ) => {
    setStats((prev) => {
      const next: StudentStats = {
        intelligence: Math.min(100, prev.intelligence + (delta.intelligence ?? 0)),
        dexterity: Math.min(100, prev.dexterity + (delta.dexterity ?? 0)),
        charm: Math.min(100, prev.charm + (delta.charm ?? 0)),
      };
      const levelUps = detectStatLevelUps(prev, next);
      if (levelUps.length > 0) {
        setRecentEvents((ev) => [...levelUps, ...ev].slice(0, 4));
      }
      return next;
    });
    void title;
  };

  const handleReset = () => {
    setStats({ intelligence: 8, dexterity: 9, charm: 8 });
    setRecentEvents([]);
  };

  const dartFiles = useMemo(() => {
    const notifierCode = `// lib/state/student_stats_notifier.dart
import 'package:flutter_riverpod/flutter_riverpod.dart';

enum StudentStatType { intelligence, dexterity, charm }

class StatLevelUpEvent {
  final StudentStatType stat;
  final int prevLevel;
  final int newLevel;
  final int rawValue;
  final DateTime timestamp;

  const StatLevelUpEvent({
    required this.stat,
    required this.prevLevel,
    required this.newLevel,
    required this.rawValue,
    required this.timestamp,
  });
}

class StudentStatsState {
  final int intelligence;
  final int dexterity;
  final int charm;
  final StatLevelUpEvent? latestLevelUp;

  const StudentStatsState({
    this.intelligence = ${stats.intelligence},
    this.dexterity = ${stats.dexterity},
    this.charm = ${stats.charm},
    this.latestLevelUp,
  });

  static int levelOf(int value) => (value ~/ 10) + 1;

  int get intelligenceLevel => levelOf(intelligence);
  int get dexterityLevel => levelOf(dexterity);
  int get charmLevel => levelOf(charm);

  StudentStatsState copyWith({
    int? intelligence,
    int? dexterity,
    int? charm,
    StatLevelUpEvent? latestLevelUp,
    bool clearEvent = false,
  }) {
    return StudentStatsState(
      intelligence: intelligence ?? this.intelligence,
      dexterity: dexterity ?? this.dexterity,
      charm: charm ?? this.charm,
      latestLevelUp: clearEvent ? null : (latestLevelUp ?? this.latestLevelUp),
    );
  }
}

class StudentStatsNotifier extends StateNotifier<StudentStatsState> {
  StudentStatsNotifier() : super(const StudentStatsState());

  void applyMiniGameAction({
    int deltaInt = 0,
    int deltaDex = 0,
    int deltaCharm = 0,
  }) {
    final prev = state;
    final nextInt = (prev.intelligence + deltaInt).clamp(0, 100);
    final nextDex = (prev.dexterity + deltaDex).clamp(0, 100);
    final nextCharm = (prev.charm + deltaCharm).clamp(0, 100);

    StatLevelUpEvent? event;
    if (StudentStatsState.levelOf(nextInt) > prev.intelligenceLevel) {
      event = StatLevelUpEvent(
        stat: StudentStatType.intelligence,
        prevLevel: prev.intelligenceLevel,
        newLevel: StudentStatsState.levelOf(nextInt),
        rawValue: nextInt,
        timestamp: DateTime.now(),
      );
    } else if (StudentStatsState.levelOf(nextDex) > prev.dexterityLevel) {
      event = StatLevelUpEvent(
        stat: StudentStatType.dexterity,
        prevLevel: prev.dexterityLevel,
        newLevel: StudentStatsState.levelOf(nextDex),
        rawValue: nextDex,
        timestamp: DateTime.now(),
      );
    } else if (StudentStatsState.levelOf(nextCharm) > prev.charmLevel) {
      event = StatLevelUpEvent(
        stat: StudentStatType.charm,
        prevLevel: prev.charmLevel,
        newLevel: StudentStatsState.levelOf(nextCharm),
        rawValue: nextCharm,
        timestamp: DateTime.now(),
      );
    }

    state = state.copyWith(
      intelligence: nextInt,
      dexterity: nextDex,
      charm: nextCharm,
      latestLevelUp: event,
    );
  }

  void dismissLevelUpBanner() {
    state = state.copyWith(clearEvent: true);
  }
}

final studentStatsProvider =
    StateNotifierProvider<StudentStatsNotifier, StudentStatsState>(
  (ref) => StudentStatsNotifier(),
);`;

    const hudOverlayCode = `// lib/overlays/student_hud_overlay.dart
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../state/student_stats_notifier.dart';

class StudentHudOverlay extends ConsumerWidget {
  const StudentHudOverlay({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final stats = ref.watch(studentStatsProvider);
    final levelUp = stats.latestLevelUp;

    return SafeArea(
      child: Stack(
        children: [
          Positioned(
            top: 12,
            left: 12,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: const Color(0xE60D121C),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: const Color(0xFF243048)),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  _statBadge('INT', stats.intelligence, stats.intelligenceLevel, Colors.lightBlueAccent),
                  const SizedBox(width: 10),
                  _statBadge('DEX', stats.dexterity, stats.dexterityLevel, Colors.amberAccent),
                  const SizedBox(width: 10),
                  _statBadge('CHM', stats.charm, stats.charmLevel, Colors.pinkAccent),
                ],
              ),
            ),
          ),
          if (levelUp != null)
            Positioned(
              top: 64,
              left: 12,
              child: Material(
                color: Colors.transparent,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                  decoration: BoxDecoration(
                    color: const Color(0xFF064E3B),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: const Color(0xFF34D399)),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.arrow_circle_up, color: Color(0xFF6EE7B7), size: 18),
                      const SizedBox(width: 8),
                      Text(
                        'LEVEL UP! \${levelUp.stat.name.toUpperCase()} Lv.\${levelUp.newLevel} (\${levelUp.rawValue})',
                        style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 12),
                      ),
                      const SizedBox(width: 8),
                      GestureDetector(
                        onTap: () => ref.read(studentStatsProvider.notifier).dismissLevelUpBanner(),
                        child: const Icon(Icons.close, color: Colors.white70, size: 15),
                      ),
                    ],
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _statBadge(String label, int val, int level, Color accent) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          '\$label Lv.\$level',
          style: TextStyle(color: accent, fontSize: 10, fontWeight: FontWeight.bold),
        ),
        Text(
          '\$val/100',
          style: const TextStyle(color: Colors.white, fontSize: 11, fontFamily: 'monospace'),
        ),
      ],
    );
  }
}`;

    return {
      notifier: { filename: 'student_stats_notifier.dart', content: notifierCode },
      hud_overlay: { filename: 'student_hud_overlay.dart', content: hudOverlayCode },
    };
  }, [stats]);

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

  const statRows: Array<{
    key: keyof StudentStats;
    label: string;
    color: string;
    barClass: string;
  }> = [
    { key: 'intelligence', label: 'Intelligence (INT)', color: 'text-sky-300', barClass: 'bg-sky-500' },
    { key: 'dexterity', label: 'Dexterity (DEX)', color: 'text-amber-300', barClass: 'bg-amber-500' },
    { key: 'charm', label: 'Charm (CHM)', color: 'text-rose-300', barClass: 'bg-rose-500' },
  ];

  return (
    <div id="riverpod-stats-hud-generator" className="mt-8 pt-6 border-t border-[#1e2638] space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center gap-2 font-['Plus_Jakarta_Sans']">
            <Activity className="w-5 h-5 text-emerald-400" />
            <span>Riverpod StateNotifier Stat Mahasiswa &amp; HUD Level-Up Overlay</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Simulasikan aksi mini-game siang/malam, lihat notifikasi level-up otomatis tiap kelipatan 10 poin, dan ekspor kode Flutter Riverpod + HUD Overlay.
          </p>
        </div>
        <button
          onClick={handleReset}
          className="px-3 py-1.5 rounded-lg bg-[#1a2233] hover:bg-[#25324b] text-slate-200 border border-[#2a3854] text-xs font-medium self-start md:self-auto whitespace-nowrap"
        >
          Reset ke Lv.1
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Simulator & Live HUD Preview (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl bg-[#121722] border border-[#1e2638] p-4 space-y-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Simulasi Aksi Mini-Game REC
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => applyMiniGameAction('Shift Kafe', { dexterity: 4, charm: 3 })}
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#182132] hover:bg-[#222f46] border border-[#2a3854] text-xs text-slate-200 text-left"
              >
                <Coffee className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Shift Kafe (+4 DEX, +3 CHM)</span>
              </button>
              <button
                onClick={() => applyMiniGameAction('Masak Bento', { dexterity: 3, charm: 4 })}
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#182132] hover:bg-[#222f46] border border-[#2a3854] text-xs text-slate-200 text-left"
              >
                <Utensils className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>Masak Bento (+3 DEX, +4 CHM)</span>
              </button>
              <button
                onClick={() => applyMiniGameAction('Belajar Malam', { intelligence: 5 })}
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#182132] hover:bg-[#222f46] border border-[#2a3854] text-xs text-slate-200 text-left"
              >
                <BookOpen className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>Belajar (+5 INT)</span>
              </button>
              <button
                onClick={() => applyMiniGameAction('Foto CampusTube', { charm: 4, intelligence: 2 })}
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-[#182132] hover:bg-[#222f46] border border-[#2a3854] text-xs text-slate-200 text-left"
              >
                <Camera className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <span>Unggah Foto (+4 CHM, +2 INT)</span>
              </button>
            </div>

            {/* Stat Bars */}
            <div className="space-y-2.5 pt-2 border-t border-[#1e2638]">
              {statRows.map((row) => {
                const val = stats[row.key];
                const lv = getStatLevel(val);
                const pctToNext = (val % 10) * 10;
                return (
                  <div key={row.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className={`font-semibold ${row.color}`}>{row.label}</span>
                      <span className="text-slate-200">
                        Lv.{lv} · {val}/100
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#0a0e16] overflow-hidden border border-[#1a2335]">
                      <div
                        className={`h-full transition-all duration-300 ${row.barClass}`}
                        style={{ width: `${Math.max(4, pctToNext === 0 && val > 0 ? 100 : pctToNext)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live HUD Level-Up Overlay Preview */}
          <div className="rounded-xl bg-[#0b111c] border border-[#1e2638] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Pratinjau HUD Overlay Notifikasi Level-Up</span>
              </span>
              {recentEvents.length > 0 && (
                <button
                  onClick={() => setRecentEvents([])}
                  className="text-[11px] text-slate-400 hover:text-slate-200"
                >
                  Bersihkan
                </button>
              )}
            </div>
            {recentEvents.length === 0 ? (
              <p className="text-xs text-slate-500">
                Tekan tombol aksi mini-game hingga stat menembus kelipatan 10 untuk memicu HUD toast level-up.
              </p>
            ) : (
              <div className="space-y-1.5">
                {recentEvents.map((ev, idx) => (
                  <div
                    key={`${ev.stat}_${ev.newLevel}_${idx}`}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-emerald-950/70 border border-emerald-500/40 text-xs"
                  >
                    <div className="flex items-center gap-2 text-emerald-100 font-semibold">
                      <ArrowUpCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>
                        LEVEL UP! {ev.label} Lv.{ev.prevLevel} → Lv.{ev.newLevel}
                      </span>
                    </div>
                    <span className="font-mono text-emerald-300 tabular-nums">{ev.value}/100</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Dart Code Viewer (7 cols) */}
        <div className="lg:col-span-7 rounded-xl overflow-hidden border border-[#1e2638] bg-[#0c1018]">
          <div className="px-3 py-2 bg-[#141b27] border-b border-[#1e2638] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                onClick={() => setActiveTab('notifier')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition-colors whitespace-nowrap ${
                  activeTab === 'notifier'
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-[#1e283a]'
                }`}
              >
                student_stats_notifier.dart
              </button>
              <button
                onClick={() => setActiveTab('hud_overlay')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-mono transition-colors whitespace-nowrap ${
                  activeTab === 'hud_overlay'
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-[#1e283a]'
                }`}
              >
                student_hud_overlay.dart
              </button>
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
