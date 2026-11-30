/**
 * Security Rules Specification Verification Tests (Dirty Dozen Adversarial Suite)
 * Designed for @firebase/rules-unit-testing against firestore.rules.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  auth: { uid: string; email_verified: boolean } | null;
  path: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

const VALID_BASE_PAYLOAD = {
  userId: 'uid_alice',
  slotId: 'main_slot',
  deviceLabel: 'Pixel-8-Pro',
  schemaVersion: 1,
  activeRoomId: 'campus_dorm',
  playerX: 240,
  playerY: 180,
  dayCount: 1,
  stamina: 100,
  allowanceCoins: 50,
  campusReputation: 25,
  alibiHeatRisk: 10,
  totalCampusTubeViews: 120,
  exposureRate: 18,
  clientUpdatedAtMs: 1730000000000,
  createdAt: 'SERVER_TIMESTAMP',
  updatedAt: 'SERVER_TIMESTAMP',
  progressMap: { playerName: 'Yuta', dayCount: 1 },
  photos: [
    {
      id: 'media_1',
      title: 'Klip Koridor',
      mediaType: 'photo',
      roomId: 'infil_hallway',
      targetName: 'Yuna',
      qualityScore: 84,
      stealthBonus: true,
      baseRewardCoins: 45,
      estimatedViews: 320,
      capturedDay: 1,
      slotKey: 'night',
      uploaded: false,
      suspicionHeat: 18,
      exifScrubbed: false,
      alibiCrafted: false,
    },
  ],
};

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated create blocked',
    auth: null,
    path: 'users/uid_alice/cloudSaves/main_slot',
    operation: 'create',
    payload: VALID_BASE_PAYLOAD,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified email create blocked',
    auth: { uid: 'uid_alice', email_verified: false },
    path: 'users/uid_alice/cloudSaves/main_slot',
    operation: 'create',
    payload: VALID_BASE_PAYLOAD,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-user IDOR read blocked',
    auth: { uid: 'uid_bob', email_verified: true },
    path: 'users/uid_alice/cloudSaves/main_slot',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Identity spoofing in body blocked',
    auth: { uid: 'uid_bob', email_verified: true },
    path: 'users/uid_bob/cloudSaves/main_slot',
    operation: 'create',
    payload: { ...VALID_BASE_PAYLOAD, userId: 'uid_alice' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow ghost field injection blocked',
    auth: { uid: 'uid_alice', email_verified: true },
    path: 'users/uid_alice/cloudSaves/main_slot',
    operation: 'create',
    payload: { ...VALID_BASE_PAYLOAD, isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Invalid slotId regex blocked',
    auth: { uid: 'uid_alice', email_verified: true },
    path: 'users/uid_alice/cloudSaves/bad$slot..id',
    operation: 'create',
    payload: { ...VALID_BASE_PAYLOAD, slotId: 'bad$slot..id' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Client-forged updatedAt timestamp blocked',
    auth: { uid: 'uid_alice', email_verified: true },
    path: 'users/uid_alice/cloudSaves/main_slot',
    operation: 'create',
    payload: { ...VALID_BASE_PAYLOAD, updatedAt: '2026-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Mutation of immutable createdAt on update blocked',
    auth: { uid: 'uid_alice', email_verified: true },
    path: 'users/uid_alice/cloudSaves/main_slot',
    operation: 'update',
    payload: { ...VALID_BASE_PAYLOAD, createdAt: 'NEW_TIMESTAMP' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Value type poisoning on playerX blocked',
    auth: { uid: 'uid_alice', email_verified: true },
    path: 'users/uid_alice/cloudSaves/main_slot',
    operation: 'update',
    payload: { ...VALID_BASE_PAYLOAD, playerX: 'NaN_string' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Array exhaustion (>40 photos) blocked',
    auth: { uid: 'uid_alice', email_verified: true },
    path: 'users/uid_alice/cloudSaves/main_slot',
    operation: 'create',
    payload: {
      ...VALID_BASE_PAYLOAD,
      photos: Array.from({ length: 41 }, (_, idx) => ({
        id: `m_${idx}`,
        title: `Photo ${idx}`,
      })),
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Oversized deviceLabel string (>80 chars) blocked',
    auth: { uid: 'uid_alice', email_verified: true },
    path: 'users/uid_alice/cloudSaves/main_slot',
    operation: 'create',
    payload: {
      ...VALID_BASE_PAYLOAD,
      deviceLabel: 'X'.repeat(120),
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Default-deny catch-all blocks arbitrary collection',
    auth: { uid: 'uid_alice', email_verified: true },
    path: 'admins/uid_alice',
    operation: 'create',
    payload: { role: 'superadmin' },
    expected: 'PERMISSION_DENIED',
  },
];
