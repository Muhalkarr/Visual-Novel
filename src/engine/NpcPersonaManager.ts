export type NpcPersonaType = 'strict' | 'curious' | 'lazy';

export interface NpcPersonaProfile {
  id: NpcPersonaType;
  label: string;
  shortTag: string;
  accentColor: string;
  badgeBg: string;
  description: string;
  speedMult: number;
  fovMult: number;
  viewDistMult: number;
  suspicionRateMult: number;
  suspicionDecayMult: number;
  decoySensitivityRadius: number;
  investigateDurationSec: number;
  waypointPauseSec: number;
  hearingMult: number;
  pathfindingMode: 'intercept_tight' | 'detour_investigate' | 'patrol_drift';
}

export const NPC_PERSONA_PROFILES: Record<NpcPersonaType, NpcPersonaProfile> = {
  strict: {
    id: 'strict',
    label: 'Strict (Disiplin Ketat)',
    shortTag: 'STRICT',
    accentColor: '#f43f5e',
    badgeBg: 'rgba(244, 63, 94, 0.2)',
    description:
      'Patroli agresif berkecepatan tinggi, sudut FOV melebar (+22%), dan meter curiga naik 42% lebih cepat.',
    speedMult: 1.18,
    fovMult: 1.22,
    viewDistMult: 1.15,
    suspicionRateMult: 1.42,
    suspicionDecayMult: 0.78,
    decoySensitivityRadius: 115,
    investigateDurationSec: 2.2,
    waypointPauseSec: 0.2,
    hearingMult: 1.25,
    pathfindingMode: 'intercept_tight',
  },
  curious: {
    id: 'curious',
    label: 'Curious (Penasaran)',
    shortTag: 'CURIOUS',
    accentColor: '#f59e0b',
    badgeBg: 'rgba(245, 158, 11, 0.2)',
    description:
      'Sangat peka terhadap Audio Decoy / Fake Alarm (radius 320px) dan keluar jalur untuk menyelidiki lebih lama.',
    speedMult: 1.0,
    fovMult: 1.0,
    viewDistMult: 1.05,
    suspicionRateMult: 1.05,
    suspicionDecayMult: 0.95,
    decoySensitivityRadius: 320,
    investigateDurationSec: 5.8,
    waypointPauseSec: 0.85,
    hearingMult: 1.4,
    pathfindingMode: 'detour_investigate',
  },
  lazy: {
    id: 'lazy',
    label: 'Lazy (Lengah)',
    shortTag: 'LAZY',
    accentColor: '#38bdf8',
    badgeBg: 'rgba(56, 189, 248, 0.2)',
    description:
      'Berhenti lebih lama di tiap titik patroli (2.4 dtk), FOV lebih sempit, dan kecurigaan cepat mereda.',
    speedMult: 0.78,
    fovMult: 0.84,
    viewDistMult: 0.86,
    suspicionRateMult: 0.72,
    suspicionDecayMult: 1.38,
    decoySensitivityRadius: 140,
    investigateDurationSec: 1.8,
    waypointPauseSec: 2.4,
    hearingMult: 0.68,
    pathfindingMode: 'patrol_drift',
  },
};

export const NPC_PERSONA_LIST: NpcPersonaProfile[] = [
  NPC_PERSONA_PROFILES.strict,
  NPC_PERSONA_PROFILES.curious,
  NPC_PERSONA_PROFILES.lazy,
];

const PERSONA_STORAGE_KEY = 'flame_npc_persona_overrides_v1';

export function getNpcPersonaProfile(persona?: NpcPersonaType): NpcPersonaProfile {
  return NPC_PERSONA_PROFILES[persona ?? 'curious'] ?? NPC_PERSONA_PROFILES.curious;
}

export function assignDefaultGuardPersona(guardId: string, index: number): NpcPersonaType {
  if (guardId.includes('dorm') || guardId.includes('kaede') || guardId.includes('vault')) {
    return 'strict';
  }
  if (guardId.includes('library') || guardId.includes('nadia') || guardId.includes('corridor')) {
    return 'curious';
  }
  if (guardId.includes('park') || guardId.includes('cafe') || guardId.includes('kaito')) {
    return 'lazy';
  }
  const order: NpcPersonaType[] = ['strict', 'curious', 'lazy'];
  return order[index % order.length];
}

export function loadNpcPersonaOverrides(): Record<string, NpcPersonaType> {
  try {
    const raw = localStorage.getItem(PERSONA_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, NpcPersonaType>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveNpcPersonaOverrides(overrides: Record<string, NpcPersonaType>): void {
  try {
    localStorage.setItem(PERSONA_STORAGE_KEY, JSON.stringify(overrides));
  } catch {
    // ignore storage errors
  }
}
