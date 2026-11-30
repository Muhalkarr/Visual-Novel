import React, { useMemo, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Download,
  Moon,
  Swords,
  Trophy,
} from 'lucide-react';

type DartSystemTab =
  | 'campustube_leaderboard'
  | 'night_rumor'
  | 'jogging_patrol_combat'
  | 'rec_camera_stealth'
  | 'affection_penalty_reconcile'
  | 'cloud_save_manager'
  | 'npc_persona_riverpod';

export const CampusTubeAndSystemsGenerator: React.FC = () => {
  const [baseNightRumorPct, setBaseNightRumorPct] = useState<number>(30);
  const [charmWeight, setCharmWeight] = useState<number>(0.72);
  const [intWeight, setIntWeight] = useState<number>(0.84);
  const [exposureWeight, setExposureWeight] = useState<number>(45);
  const [reputationWeight, setReputationWeight] = useState<number>(55);
  const [baseLensRangePx, setBaseLensRangePx] = useState<number>(185);
  const [nightVisionLevel, setNightVisionLevel] = useState<number>(2);
  const [dexInitiativeWeight, setDexInitiativeWeight] = useState<number>(1.45);
  const [intInitiativeWeight, setIntInitiativeWeight] = useState<number>(0.95);

  const [activeTab, setActiveTab] = useState<DartSystemTab>('campustube_leaderboard');
  const [copied, setCopied] = useState<boolean>(false);

  const dartFiles = useMemo(() => {
    const campusTubeCode = `// lib/features/campustube/campus_tube_leaderboard.dart
import 'dart:math';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

class CampusTubeEntry {
  final String id;
  final String name;
  final String handle;
  final int totalViews;
  final int exposureRate; // 0..100
  final int campusReputation; // 0..100
  final int dailyGrowth;
  final bool isPlayer;

  const CampusTubeEntry({
    required this.id,
    required this.name,
    required this.handle,
    required this.totalViews,
    required this.exposureRate,
    required this.campusReputation,
    required this.dailyGrowth,
    this.isPlayer = false,
  });

  int get compositeScore =>
      totalViews + (exposureRate * ${exposureWeight}) + (campusReputation * ${reputationWeight});

  CampusTubeEntry copyWith({
    int? totalViews,
    int? exposureRate,
    int? campusReputation,
    int? dailyGrowth,
  }) {
    return CampusTubeEntry(
      id: id,
      name: name,
      handle: handle,
      totalViews: totalViews ?? this.totalViews,
      exposureRate: (exposureRate ?? this.exposureRate).clamp(0, 100),
      campusReputation: (campusReputation ?? this.campusReputation).clamp(0, 100),
      dailyGrowth: dailyGrowth ?? this.dailyGrowth,
      isPlayer: isPlayer,
    );
  }
}

class CampusTubeState {
  final int dayCount;
  final List<CampusTubeEntry> entries;

  const CampusTubeState({
    required this.dayCount,
    required this.entries,
  });

  List<CampusTubeEntry> get rankedEntries {
    final sorted = [...entries];
    sorted.sort((a, b) => b.compositeScore.compareTo(a.compositeScore));
    return sorted;
  }
}

class CampusTubeLeaderboardNotifier extends StateNotifier<CampusTubeState> {
  final Random _rng = Random();

  CampusTubeLeaderboardNotifier()
      : super(
          const CampusTubeState(
            dayCount: 1,
            entries: [
              CampusTubeEntry(
                id: 'player_self',
                name: 'Ren (Kamu)',
                handle: '@kamu_rec',
                totalViews: 1450,
                exposureRate: 24,
                campusReputation: 25,
                dailyGrowth: 420,
                isPlayer: true,
              ),
              CampusTubeEntry(
                id: 'rival_sora',
                name: 'Sora Kurosawa',
                handle: '@sora_lens',
                totalViews: 2800,
                exposureRate: 38,
                campusReputation: 42,
                dailyGrowth: 480,
              ),
              CampusTubeEntry(
                id: 'rival_kenji',
                name: 'Kenji Takahashi',
                handle: '@kenji_scoop',
                totalViews: 4200,
                exposureRate: 52,
                campusReputation: 58,
                dailyGrowth: 690,
              ),
              CampusTubeEntry(
                id: 'rival_mika',
                name: 'Mika Tachibana',
                handle: '@mika_nightcam',
                totalViews: 6100,
                exposureRate: 68,
                campusReputation: 74,
                dailyGrowth: 940,
              ),
            ],
          ),
        );

  /// Integrasi langsung saat foto REC diunggah ke CampusTube
  void recordPlayerUpload({
    required int gainedViews,
    required int exposureGain,
    required int reputationGain,
  }) {
    state = CampusTubeState(
      dayCount: state.dayCount,
      entries: state.entries.map((e) {
        if (!e.isPlayer) return e;
        return e.copyWith(
          totalViews: e.totalViews + gainedViews,
          exposureRate: e.exposureRate + exposureGain,
          campusReputation: e.campusReputation + reputationGain,
          dailyGrowth: gainedViews,
        );
      }).toList(),
    );
  }

  /// Dipanggil setiap pergantian hari atau tombol simulasi skor harian
  void updateDailyScores({bool playerUploadedToday = false}) {
    final nextEntries = state.entries.map((entry) {
      if (entry.isPlayer) {
        final deltaExp = playerUploadedToday ? 7 : -4;
        return entry.copyWith(exposureRate: entry.exposureRate + deltaExp);
      }
      final variance = (entry.dailyGrowth * (0.85 + _rng.nextDouble() * 0.35)).round();
      return entry.copyWith(
        totalViews: entry.totalViews + variance,
        exposureRate: entry.exposureRate + 2,
        campusReputation: entry.campusReputation + 1,
        dailyGrowth: variance,
      );
    }).toList();

    state = CampusTubeState(
      dayCount: state.dayCount + 1,
      entries: nextEntries,
    );
  }
}

final campusTubeLeaderboardProvider =
    StateNotifierProvider<CampusTubeLeaderboardNotifier, CampusTubeState>(
  (ref) => CampusTubeLeaderboardNotifier(),
);

class CampusTubeLeaderboardView extends ConsumerWidget {
  const CampusTubeLeaderboardView({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final tubeState = ref.watch(campusTubeLeaderboardProvider);
    final ranked = tubeState.rankedEntries;

    return Card(
      color: const Color(0xFF0E131E),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: const BorderSide(color: Color(0xFF26334D)),
      ),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'CampusTube Leaderboard · Hari #\${tubeState.dayCount}',
                  style: const TextStyle(color: Colors.white, fontWeight: FontWeight.bold),
                ),
                TextButton.icon(
                  onPressed: () => ref
                      .read(campusTubeLeaderboardProvider.notifier)
                      .updateDailyScores(),
                  icon: const Icon(Icons.refresh, size: 16),
                  label: const Text('Update Harian'),
                ),
              ],
            ),
            const SizedBox(height: 8),
            ...ranked.asMap().entries.map((item) {
              final rank = item.key + 1;
              final entry = item.value;
              return Container(
                margin: const EdgeInsets.only(bottom: 6),
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                decoration: BoxDecoration(
                  color: entry.isPlayer
                      ? const Color(0xFF0F2D24)
                      : const Color(0xFF151C2B),
                  border: Border.all(
                    color: entry.isPlayer ? Colors.emeraldAccent : const Color(0xFF27344E),
                  ),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Text(
                        '#\$rank \${entry.name} (\${entry.handle}) · Exp \${entry.exposureRate}% · Rep \${entry.campusReputation}',
                        style: const TextStyle(color: Colors.white70, fontSize: 12),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    Text(
                      '\${entry.compositeScore} pts',
                      style: const TextStyle(
                        color: Colors.amberAccent,
                        fontWeight: FontWeight.bold,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
              );
            }),
          ],
        ),
      ),
    );
  }
}`;

    const nightRumorCode = `// lib/engine/night_rumor_engine.dart
import 'dart:math';
import 'package:flutter_riverpod/flutter_riverpod.dart';

class RumorStaminaStakeOption {
  final String id;
  final String label;
  final int staminaCost;
  final String statFocus; // 'charm' | 'intelligence'
  final int baseChancePct;
  final int bonusCoins;
  final int bonusReputation;

  const RumorStaminaStakeOption({
    required this.id,
    required this.label,
    required this.staminaCost,
    required this.statFocus,
    required this.baseChancePct,
    required this.bonusCoins,
    required this.bonusReputation,
  });
}

class RumorPatrolOverride {
  final String rumorId;
  final String targetRoomId;
  final double speedMult;
  final int blindSpotBonusDeg;

  const RumorPatrolOverride({
    required this.rumorId,
    required this.targetRoomId,
    required this.speedMult,
    required this.blindSpotBonusDeg,
  });
}

class NightRumorEvent {
  final String id;
  final String title;
  final String targetRoomId;
  final String openerDialogue;
  final List<RumorStaminaStakeOption> stakeOptions;
  final RumorPatrolOverride patrolModifier;

  const NightRumorEvent({
    required this.id,
    required this.title,
    required this.targetRoomId,
    required this.openerDialogue,
    required this.stakeOptions,
    required this.patrolModifier,
  });
}

class NightRumorState {
  final int charm;
  final int intelligence;
  final int stamina;
  final int coins;
  final int reputation;
  final NightRumorEvent? activeEvent;
  final RumorPatrolOverride? activePatrolOverride;
  final String? lastOutcomeMessage;

  const NightRumorState({
    this.charm = 24,
    this.intelligence = 26,
    this.stamina = 100,
    this.coins = 180,
    this.reputation = 30,
    this.activeEvent,
    this.activePatrolOverride,
    this.lastOutcomeMessage,
  });

  double computeTriggerProbabilityPct({required bool isNight}) {
    final base = isNight ? ${baseNightRumorPct}.0 : 6.0;
    final prob = base + (charm * ${charmWeight.toFixed(2)}) + (intelligence * ${intWeight.toFixed(2)});
    return prob.clamp(8.0, 94.0);
  }
}

class NightRumorNotifier extends StateNotifier<NightRumorState> {
  final Random _rng = Random();

  NightRumorNotifier() : super(const NightRumorState());

  static const _catalog = [
    NightRumorEvent(
      id: 'rumor_kaede_manuscript',
      title: 'Naskah Terlarang Atap',
      targetRoomId: 'kaede_loft',
      openerDialogue:
          'Di sudut koridor malam, mahasiswa membicarakan jadwal jaga loteng sastra yang melonggar.',
      stakeOptions: [
        RumorStaminaStakeOption(
          id: 'charm_stake',
          label: 'Pancing Gosip Penjaga (Charm)',
          staminaCost: 14,
          statFocus: 'charm',
          baseChancePct: 48,
          bonusCoins: 65,
          bonusReputation: 6,
        ),
        RumorStaminaStakeOption(
          id: 'int_stake',
          label: 'Pecahkan Kode Shift Patroli (Intelligence)',
          staminaCost: 18,
          statFocus: 'intelligence',
          baseChancePct: 54,
          bonusCoins: 80,
          bonusReputation: 8,
        ),
      ],
      patrolModifier: RumorPatrolOverride(
        rumorId: 'rumor_kaede_manuscript',
        targetRoomId: 'kaede_loft',
        speedMult: 0.72,
        blindSpotBonusDeg: 14,
      ),
    ),
  ];

  bool rollNightRumorTrigger({required bool isNight}) {
    final prob = state.computeTriggerProbabilityPct(isNight: isNight);
    if (!isNight || (_rng.nextDouble() * 100.0) > prob) {
      return false;
    }
    final picked = _catalog[_rng.nextInt(_catalog.length)];
    state = NightRumorState(
      charm: state.charm,
      intelligence: state.intelligence,
      stamina: state.stamina,
      coins: state.coins,
      reputation: state.reputation,
      activeEvent: picked,
      activePatrolOverride: state.activePatrolOverride,
    );
    return true;
  }

  void resolveStaminaStake(RumorStaminaStakeOption option) {
    final active = state.activeEvent;
    if (active == null || state.stamina < option.staminaCost) return;

    final primary = option.statFocus == 'charm' ? state.charm : state.intelligence;
    final secondary = option.statFocus == 'charm' ? state.intelligence : state.charm;
    final successChance = (option.baseChancePct + primary * 0.68 + secondary * 0.25).clamp(25, 96);
    final won = (_rng.nextDouble() * 100) <= successChance;

    state = NightRumorState(
      charm: state.charm + (option.statFocus == 'charm' ? (won ? 2 : 1) : 0),
      intelligence: state.intelligence + (option.statFocus == 'intelligence' ? (won ? 2 : 1) : 0),
      stamina: state.stamina - option.staminaCost,
      coins: state.coins + (won ? option.bonusCoins : 0),
      reputation: (state.reputation + (won ? option.bonusReputation : 0)).clamp(0, 100),
      activeEvent: null,
      activePatrolOverride: won ? active.patrolModifier : state.activePatrolOverride,
      lastOutcomeMessage: won
          ? 'Berhasil! Jadwal patroli \${active.targetRoomId} melambat.'
          : 'Gagal menggali rumor penuh, tetapi pengalaman stat bertambah.',
    );
  }
}`;

    const combatCode = `// lib/combat/jogging_patrol_combat.dart
enum ActivityType { jogging, patroli }
enum TurnCombatPhase { playerTurn, enemyTurn, victory, defeat, escaped }

class InitiativeResult {
  final int playerInitiative;
  final int enemyInitiative;
  final bool playerFirst;
  final bool bonusTacticalFocus;

  const InitiativeResult({
    required this.playerInitiative,
    required this.enemyInitiative,
    required this.playerFirst,
    required this.bonusTacticalFocus,
  });
}

class JoggingPatrolCombatSession {
  final ActivityType activityType;
  final TurnCombatPhase phase;
  final int turnNumber;
  final int playerHp;
  final int playerMaxHp;
  final int playerFocus;
  final int enemyHp;
  final int enemyMaxHp;
  final InitiativeResult initiative;

  const JoggingPatrolCombatSession({
    required this.activityType,
    required this.phase,
    required this.turnNumber,
    required this.playerHp,
    required this.playerMaxHp,
    required this.playerFocus,
    required this.enemyHp,
    required this.enemyMaxHp,
    required this.initiative,
  });

  static InitiativeResult evaluateTurnOrder({
    required int dexterity,
    required int intelligence,
    required int enemySpeedRating,
  }) {
    final pInit = (dexterity * ${dexInitiativeWeight.toFixed(2)} + intelligence * ${intInitiativeWeight.toFixed(2)}).round();
    final diff = pInit - enemySpeedRating;
    return InitiativeResult(
      playerInitiative: pInit,
      enemyInitiative: enemySpeedRating,
      playerFirst: diff >= 0,
      bonusTacticalFocus: diff >= 14,
    );
  }

  factory JoggingPatrolCombatSession.startEncounter({
    required ActivityType activityType,
    required int dexterity,
    required int intelligence,
    required int enemyMaxHp,
    required int enemySpeedRating,
  }) {
    final init = evaluateTurnOrder(
      dexterity: dexterity,
      intelligence: intelligence,
      enemySpeedRating: enemySpeedRating,
    );
    final maxHp = 80 + (dexterity * 0.6 + intelligence * 0.25).round();
    return JoggingPatrolCombatSession(
      activityType: activityType,
      phase: init.playerFirst ? TurnCombatPhase.playerTurn : TurnCombatPhase.enemyTurn,
      turnNumber: 1,
      playerHp: maxHp,
      playerMaxHp: maxHp,
      playerFocus: init.bonusTacticalFocus ? 55 : 40,
      enemyHp: enemyMaxHp,
      enemyMaxHp: enemyMaxHp,
      initiative: init,
    );
  }
}`;

    const recCameraCode = `// lib/flame/rec_camera_stealth_component.dart
import 'dart:math';
import 'package:flame/components.dart';

class RecCaptureEvaluation {
  final double distancePx;
  final double maxRangePx;
  final double angleDeltaDeg;
  final bool inRange;
  final bool inBlindSpot;
  final int suspicionHeat;

  const RecCaptureEvaluation({
    required this.distancePx,
    required this.maxRangePx,
    required this.angleDeltaDeg,
    required this.inRange,
    required this.inBlindSpot,
    required this.suspicionHeat,
  });

  bool get isCleanStealthShot => inRange && inBlindSpot;
}

class RecCameraStealthComponent extends PositionComponent {
  int lensRangeBasePx = ${baseLensRangePx};
  int nightVisionLevel = ${nightVisionLevel};
  int silentShutterLevel = 1;

  double effectiveRangePx({required bool isBlackoutOrDark}) {
    final nvBonus = nightVisionLevel * 30.0;
    final darkPenalty = isBlackoutOrDark
        ? max(0.75, 0.80 + nightVisionLevel * 0.12)
        : 1.0;
    return (lensRangeBasePx + nvBonus) * darkPenalty;
  }

  /// Pengecekan jarak & sudut pandang NPC agar stealth tidak terdeteksi
  RecCaptureEvaluation evaluateShot({
    required Vector2 playerPos,
    required Vector2 npcPos,
    required double npcFacingRad,
    required bool isBlackoutOrDark,
    double rumorBlindSpotBonusDeg = 0,
  }) {
    final dist = playerPos.distanceTo(npcPos);
    final maxRange = effectiveRangePx(isBlackoutOrDark: isBlackoutOrDark);

    // Sudut vektor dari NPC ke Pemain vs arah pandang NPC
    final angleFromNpcToPlayer = atan2(playerPos.y - npcPos.y, playerPos.x - npcPos.x);
    var deltaRad = (angleFromNpcToPlayer - npcFacingRad).abs();
    while (deltaRad > pi) {
      deltaRad = (2 * pi - deltaRad).abs();
    }
    final angleDeg = deltaRad * 180 / pi;
    final guardVisionHalfDeg = max(24.0, 42.0 - rumorBlindSpotBonusDeg * 0.5);

    final inRange = dist <= maxRange;
    final inBlindSpot = angleDeg > guardVisionHalfDeg;
    final rawHeat = inBlindSpot ? 22 : 68;
    final shutterFactor = max(0.25, 1.0 - silentShutterLevel * 0.15);

    return RecCaptureEvaluation(
      distancePx: dist,
      maxRangePx: maxRange,
      angleDeltaDeg: angleDeg,
      inRange: inRange,
      inBlindSpot: inBlindSpot,
      suspicionHeat: (rawHeat * shutterFactor).round().clamp(6, 95),
    );
  }
}

class HidingLockerComponent extends PositionComponent {
  final String lockerId;
  bool occupied = false;

  HidingLockerComponent({required this.lockerId, required super.position});

  bool toggleHide() {
    occupied = !occupied;
    return occupied;
  }
}

class VentShortcutComponent extends PositionComponent {
  final String ventId;
  final String targetRoomId;
  final Vector2 exitPosition;

  VentShortcutComponent({
    required this.ventId,
    required this.targetRoomId,
    required this.exitPosition,
    required super.position,
  });
}

class SecretVantageSpotComponent extends PositionComponent {
  final String vantageId;
  bool discovered = false;
  final double bonusAngleDeg;

  SecretVantageSpotComponent({
    required this.vantageId,
    required super.position,
    this.bonusAngleDeg = 18.0,
  });
}

class RemoteSpyCameraComponent extends PositionComponent {
  final String camId;
  int batteryPct = 100;
  double angleRad;

  RemoteSpyCameraComponent({
    required this.camId,
    required super.position,
    this.angleRad = 0,
  });

  void rotate(double deltaRad) {
    angleRad += deltaRad;
  }

  void drainOnTick() {
    batteryPct = max(0, batteryPct - 18);
  }
}`;

    const affectionPenaltyCode = `// lib/features/romance/affection_penalty_reconcile.dart
import 'package:flutter_riverpod/flutter_riverpod.dart';

enum PenaltySeverity { tier1, tier2, tier3 }

class AngryCharacterState {
  final int severity; // 1..3
  final String reason;
  final int sinceDay;

  const AngryCharacterState({
    required this.severity,
    required this.reason,
    required this.sinceDay,
  });
}

class RelationshipPenaltyState {
  final int coins;
  final int stamina;
  final int dayCount;
  final Map<String, int> affection;
  final Map<String, int> jealousy;
  final Map<String, AngryCharacterState> angryMap;

  const RelationshipPenaltyState({
    this.coins = 180,
    this.stamina = 100,
    this.dayCount = 1,
    this.affection = const {
      'yuna_pixel': 32,
      'kaede_pixel': 28,
      'rina_pixel': 30,
      'nadia_pixel': 26,
      'kaito_pixel': 24,
    },
    this.jealousy = const {},
    this.angryMap = const {},
  });
}

class AffectionPenaltyNotifier extends StateNotifier<RelationshipPenaltyState> {
  AffectionPenaltyNotifier() : super(const RelationshipPenaltyState());

  void applyTieredPenalty({
    required String targetId,
    required String context, // 'caught_stealth' | 'caught_camera_cone' | 'blackmail_extort' | 'blackmail_pressure'
    List<String> witnessIds = const [],
  }) {
    final nextAff = Map<String, int>.from(state.affection);
    final nextAngry = Map<String, AngryCharacterState>.from(state.angryMap);

    final targetLoss = switch (context) {
      'blackmail_extort' => 15,
      'caught_stealth' => 14,
      'caught_camera_cone' => 8,
      _ => 7,
    };
    final witnessLoss = (context == 'caught_stealth' || context == 'blackmail_extort') ? 5 : 3;
    final severity = (targetLoss >= 14) ? 3 : (targetLoss >= 8 ? 2 : 1);

    nextAff[targetId] = ((nextAff[targetId] ?? 0) - targetLoss).clamp(0, 100);
    nextAngry[targetId] = AngryCharacterState(
      severity: severity,
      reason: 'Tertangkap / tertekan pada insiden \$context',
      sinceDay: state.dayCount,
    );

    for (final wId in witnessIds) {
      if (wId == targetId) continue;
      nextAff[wId] = ((nextAff[wId] ?? 0) - witnessLoss).clamp(0, 100);
    }

    state = RelationshipPenaltyState(
      coins: state.coins,
      stamina: state.stamina,
      dayCount: state.dayCount,
      affection: nextAff,
      jealousy: state.jealousy,
      angryMap: nextAngry,
    );
  }

  bool applyApologyGift({required String targetId, int coinCost = 38}) {
    if (state.coins < coinCost) return false;
    final nextAff = Map<String, int>.from(state.affection);
    final nextJeal = Map<String, int>.from(state.jealousy);
    final nextAngry = Map<String, AngryCharacterState>.from(state.angryMap);

    nextAff[targetId] = ((nextAff[targetId] ?? 0) + 7).clamp(0, 100);
    nextJeal[targetId] = ((nextJeal[targetId] ?? 0) - 18).clamp(0, 100);
    nextAngry.remove(targetId);

    state = RelationshipPenaltyState(
      coins: state.coins - coinCost,
      stamina: state.stamina,
      dayCount: state.dayCount,
      affection: nextAff,
      jealousy: nextJeal,
      angryMap: nextAngry,
    );
    return true;
  }

  bool applyPeaceDate({required String targetId, int coinCost = 35, int staminaCost = 16}) {
    if (state.coins < coinCost || state.stamina < staminaCost) return false;
    final nextAff = Map<String, int>.from(state.affection);
    final nextJeal = Map<String, int>.from(state.jealousy);
    final nextAngry = Map<String, AngryCharacterState>.from(state.angryMap);

    nextAff[targetId] = ((nextAff[targetId] ?? 0) + 12).clamp(0, 100);
    nextJeal[targetId] = ((nextJeal[targetId] ?? 0) - 32).clamp(0, 100);
    nextAngry.remove(targetId);

    state = RelationshipPenaltyState(
      coins: state.coins - coinCost,
      stamina: state.stamina - staminaCost,
      dayCount: state.dayCount,
      affection: nextAff,
      jealousy: nextJeal,
      angryMap: nextAngry,
    );
    return true;
  }
}`;

    const cloudSaveCode = `// lib/features/cloud_save/cloud_save_manager.dart
import 'dart:convert';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:shared_preferences/shared_preferences.dart';

class CloudPlayerPosition {
  final String activeRoomId;
  final int playerX;
  final int playerY;

  const CloudPlayerPosition({
    required this.activeRoomId,
    required this.playerX,
    required this.playerY,
  });
}

class CloudConflictPrompt {
  final int localTimestampMs;
  final int cloudTimestampMs;
  final Map<String, dynamic> cloudDoc;

  const CloudConflictPrompt({
    required this.localTimestampMs,
    required this.cloudTimestampMs,
    required this.cloudDoc,
  });
}

class CloudSaveManager {
  final FirebaseFirestore _db = FirebaseFirestore.instance;
  final FirebaseAuth _auth = FirebaseAuth.instance;
  static const _offlineQueueKey = 'flame_cloud_offline_queue_v1';

  Future<void> enqueueOfflineSnapshot(Map<String, dynamic> payload) async {
    final prefs = await SharedPreferences.getInstance();
    final existing = prefs.getStringList(_offlineQueueKey) ?? <String>[];
    existing.add(jsonEncode(payload));
    await prefs.setStringList(_offlineQueueKey, existing);
  }

  Future<int> flushOfflineQueue() async {
    final user = _auth.currentUser;
    if (user == null) return 0;
    final prefs = await SharedPreferences.getInstance();
    final queue = prefs.getStringList(_offlineQueueKey) ?? <String>[];
    if (queue.isEmpty) return 0;

    int pushed = 0;
    for (final raw in queue) {
      final decoded = jsonDecode(raw) as Map<String, dynamic>;
      final slotId = (decoded['slotId'] ?? 'main_slot').toString();
      await _db
          .collection('users')
          .doc(user.uid)
          .collection('cloudSaves')
          .doc(slotId)
          .set({
        ...decoded,
        'userId': user.uid,
        'updatedAt': FieldValue.serverTimestamp(),
      }, SetOptions(merge: true));
      pushed++;
    }
    await prefs.remove(_offlineQueueKey);
    return pushed;
  }

  /// Bandingkan timestamp terbaru lokal vs Cloud sebelum menimpa
  Future<CloudConflictPrompt?> syncWithConflictCheck({
    required String slotId,
    required int localUpdatedAtMs,
    required CloudPlayerPosition position,
    required Map<String, dynamic> progressMap,
    required List<Map<String, dynamic>> photosMeta,
  }) async {
    final user = _auth.currentUser;
    final payload = <String, dynamic>{
      'slotId': slotId,
      'activeRoomId': position.activeRoomId,
      'playerX': position.playerX,
      'playerY': position.playerY,
      'clientUpdatedAtMs': localUpdatedAtMs,
      'progressMap': progressMap,
      'photos': photosMeta,
    };

    if (user == null) {
      await enqueueOfflineSnapshot(payload);
      return null;
    }

    final docRef = _db
        .collection('users')
        .doc(user.uid)
        .collection('cloudSaves')
        .doc(slotId);
    final snap = await docRef.get();

    if (snap.exists && snap.data() != null) {
      final data = snap.data()!;
      final cloudMs = (data['clientUpdatedAtMs'] ?? 0) as int;
      if ((cloudMs - localUpdatedAtMs).abs() > 1500) {
        return CloudConflictPrompt(
          localTimestampMs: localUpdatedAtMs,
          cloudTimestampMs: cloudMs,
          cloudDoc: data,
        );
      }
    }

    await docRef.set({
      ...payload,
      'userId': user.uid,
      'createdAt': FieldValue.serverTimestamp(),
      'updatedAt': FieldValue.serverTimestamp(),
    }, SetOptions(merge: true));
    return null;
  }
}`;

    const npcPersonaCode = `// lib/features/ai/npc_persona_riverpod.dart
import 'package:flutter_riverpod/flutter_riverpod.dart';

enum NpcPersona { strict, curious, lazy }

class NpcPersonaProfile {
  final NpcPersona persona;
  final double speedMult;
  final double fovMult;
  final double suspicionRateMult;
  final double decoySensitivityRadius;
  final double waypointPauseSec;

  const NpcPersonaProfile({
    required this.persona,
    required this.speedMult,
    required this.fovMult,
    required this.suspicionRateMult,
    required this.decoySensitivityRadius,
    required this.waypointPauseSec,
  });
}

const Map<NpcPersona, NpcPersonaProfile> kPersonaProfiles = {
  NpcPersona.strict: NpcPersonaProfile(
    persona: NpcPersona.strict,
    speedMult: 1.18,
    fovMult: 1.22,
    suspicionRateMult: 1.42,
    decoySensitivityRadius: 115,
    waypointPauseSec: 0.2,
  ),
  NpcPersona.curious: NpcPersonaProfile(
    persona: NpcPersona.curious,
    speedMult: 1.0,
    fovMult: 1.0,
    suspicionRateMult: 1.05,
    decoySensitivityRadius: 320,
    waypointPauseSec: 0.85,
  ),
  NpcPersona.lazy: NpcPersonaProfile(
    persona: NpcPersona.lazy,
    speedMult: 0.78,
    fovMult: 0.84,
    suspicionRateMult: 0.72,
    decoySensitivityRadius: 140,
    waypointPauseSec: 2.4,
  ),
};

class NpcPersonaNotifier extends StateNotifier<Map<String, NpcPersona>> {
  NpcPersonaNotifier()
      : super(const {
          'guard_dorm': NpcPersona.strict,
          'guard_library': NpcPersona.curious,
          'guard_park': NpcPersona.lazy,
        });

  void setPersona(String npcId, NpcPersona next) {
    state = {...state, npcId: next};
  }

  NpcPersonaProfile profileFor(String npcId) {
    final p = state[npcId] ?? NpcPersona.curious;
    return kPersonaProfiles[p]!;
  }
}

final npcPersonaProvider =
    StateNotifierProvider<NpcPersonaNotifier, Map<String, NpcPersona>>(
  (ref) => NpcPersonaNotifier(),
);`;

    return {
      campustube_leaderboard: {
        filename: 'campus_tube_leaderboard.dart',
        code: campusTubeCode,
      },
      night_rumor: {
        filename: 'night_rumor_engine.dart',
        code: nightRumorCode,
      },
      jogging_patrol_combat: {
        filename: 'jogging_patrol_combat.dart',
        code: combatCode,
      },
      rec_camera_stealth: {
        filename: 'rec_camera_stealth_component.dart',
        code: recCameraCode,
      },
      affection_penalty_reconcile: {
        filename: 'affection_penalty_reconcile.dart',
        code: affectionPenaltyCode,
      },
      cloud_save_manager: {
        filename: 'cloud_save_manager.dart',
        code: cloudSaveCode,
      },
      npc_persona_riverpod: {
        filename: 'npc_persona_riverpod.dart',
        code: npcPersonaCode,
      },
    };
  }, [
    baseNightRumorPct,
    charmWeight,
    intWeight,
    exposureWeight,
    reputationWeight,
    baseLensRangePx,
    nightVisionLevel,
    dexInitiativeWeight,
    intInitiativeWeight,
  ]);

  const activeFile = dartFiles[activeTab];

  const handleCopy = () => {
    navigator.clipboard.writeText(activeFile.code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const blob = new Blob([activeFile.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <section
      id="campustube-rumor-camera-generator"
      className="bg-[#121722] border border-[#1e2638] rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1e2638] pb-3">
        <div>
          <h3 className="text-base font-bold text-white flex items-center gap-2 font-['Plus_Jakarta_Sans']">
            <Trophy className="w-4 h-4 text-amber-400" />
            <span>
              CampusTube Riverpod, Night Rumor Engine, Jogging/Patroli Combat &amp; Kamera REC Flame
            </span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Sesuaikan bobot probabilitas rumor, skor Exposure/Reputasi, jarak lensa Night-Vision, dan inisiatif DEX+INT lalu ekspor 4 file Dart Flutter siap pakai.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1a2233] hover:bg-[#24314a] border border-[#2a3854] text-xs text-slate-200 whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-sky-400" />}
            {copied ? 'Tersalin!' : 'Salin Kode Dart'}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh {activeFile.filename}
          </button>
        </div>
      </div>

      {/* Live Parameter Tuning Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs font-mono">
        <div className="p-3 bg-[#0b0f18] border border-[#1e2638] rounded-lg space-y-2">
          <div className="text-purple-300 font-bold flex items-center gap-1.5">
            <Moon className="w-3.5 h-3.5" />
            Rumor Malam (CHM + INT)
          </div>
          <label className="block text-[11px] text-slate-300">
            Base Malam: {baseNightRumorPct}%
            <input
              type="range"
              min={15}
              max={50}
              value={baseNightRumorPct}
              onChange={(e) => setBaseNightRumorPct(Number(e.target.value))}
              className="w-full mt-1"
            />
          </label>
          <label className="block text-[11px] text-slate-300">
            Bobot Charm/INT: {charmWeight.toFixed(2)} / {intWeight.toFixed(2)}
            <input
              type="range"
              min={0.3}
              max={1.2}
              step={0.04}
              value={charmWeight}
              onChange={(e) => {
                const v = Number(e.target.value);
                setCharmWeight(v);
                setIntWeight(Number((v + 0.12).toFixed(2)));
              }}
              className="w-full mt-1"
            />
          </label>
        </div>

        <div className="p-3 bg-[#0b0f18] border border-[#1e2638] rounded-lg space-y-2">
          <div className="text-amber-300 font-bold flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5" />
            Bobot Leaderboard CampusTube
          </div>
          <label className="block text-[11px] text-slate-300">
            Bobot Exposure: x{exposureWeight}
            <input
              type="range"
              min={20}
              max={100}
              step={5}
              value={exposureWeight}
              onChange={(e) => setExposureWeight(Number(e.target.value))}
              className="w-full mt-1"
            />
          </label>
          <label className="block text-[11px] text-slate-300">
            Bobot Reputasi: x{reputationWeight}
            <input
              type="range"
              min={20}
              max={100}
              step={5}
              value={reputationWeight}
              onChange={(e) => setReputationWeight(Number(e.target.value))}
              className="w-full mt-1"
            />
          </label>
        </div>

        <div className="p-3 bg-[#0b0f18] border border-[#1e2638] rounded-lg space-y-2">
          <div className="text-emerald-300 font-bold flex items-center gap-1.5">
            <Swords className="w-3.5 h-3.5" />
            Inisiatif Turn Combat
          </div>
          <label className="block text-[11px] text-slate-300">
            Bobot DEX: x{dexInitiativeWeight.toFixed(2)}
            <input
              type="range"
              min={1.0}
              max={2.0}
              step={0.05}
              value={dexInitiativeWeight}
              onChange={(e) => setDexInitiativeWeight(Number(e.target.value))}
              className="w-full mt-1"
            />
          </label>
          <label className="block text-[11px] text-slate-300">
            Bobot INT: x{intInitiativeWeight.toFixed(2)}
            <input
              type="range"
              min={0.5}
              max={1.6}
              step={0.05}
              value={intInitiativeWeight}
              onChange={(e) => setIntInitiativeWeight(Number(e.target.value))}
              className="w-full mt-1"
            />
          </label>
        </div>

        <div className="p-3 bg-[#0b0f18] border border-[#1e2638] rounded-lg space-y-2">
          <div className="text-sky-300 font-bold flex items-center gap-1.5">
            <Camera className="w-3.5 h-3.5" />
            Kamera REC &amp; Night-Vision
          </div>
          <label className="block text-[11px] text-slate-300">
            Jarak Lensa Dasar: {baseLensRangePx}px
            <input
              type="range"
              min={140}
              max={280}
              step={15}
              value={baseLensRangePx}
              onChange={(e) => setBaseLensRangePx(Number(e.target.value))}
              className="w-full mt-1"
            />
          </label>
          <label className="block text-[11px] text-slate-300">
            Night-Vision Lv.{nightVisionLevel} (+{nightVisionLevel * 30}px)
            <input
              type="range"
              min={0}
              max={3}
              value={nightVisionLevel}
              onChange={(e) => setNightVisionLevel(Number(e.target.value))}
              className="w-full mt-1"
            />
          </label>
        </div>
      </div>

      {/* File Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'campustube_leaderboard', label: 'campus_tube_leaderboard.dart' },
            { id: 'night_rumor', label: 'night_rumor_engine.dart' },
            { id: 'jogging_patrol_combat', label: 'jogging_patrol_combat.dart' },
            { id: 'rec_camera_stealth', label: 'rec_camera_stealth_component.dart' },
            { id: 'affection_penalty_reconcile', label: 'affection_penalty_reconcile.dart' },
            { id: 'cloud_save_manager', label: 'cloud_save_manager.dart' },
            { id: 'npc_persona_riverpod', label: 'npc_persona_riverpod.dart' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono border transition-colors ${
              activeTab === tab.id
                ? 'bg-sky-500/20 border-sky-400 text-sky-200 font-bold'
                : 'bg-[#0b0f18] border-[#1e2638] text-slate-400 hover:text-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Code Preview */}
      <pre className="p-4 bg-[#080b12] border border-[#1e2638] rounded-lg text-xs font-mono text-slate-200 overflow-x-auto max-h-96 leading-relaxed">
        <code>{activeFile.code}</code>
      </pre>
    </section>
  );
};
