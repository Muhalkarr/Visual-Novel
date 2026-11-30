import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  Timestamp,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  testConnection,
} from '../firebase';
import {
  CapturedMediaEntry,
  DEFAULT_ROMANCE_PROGRESS,
  RomanceProgressDao,
  normalizeRomanceProgressDao,
} from '../types/studioGameSchema';

export const CLOUD_SAVE_DEFAULT_SLOT_ID = 'main_slot';
export const CLOUD_LOCAL_TIMESTAMP_KEY = 'flame_cloud_local_updated_at_v1';
export const CLOUD_LAST_SYNCED_MS_KEY = 'flame_cloud_last_synced_at_v1';
export const CLOUD_OFFLINE_QUEUE_KEY = 'flame_cloud_offline_queue_v1';
export const CLOUD_DEVICE_LABEL_KEY = 'flame_cloud_device_label_v1';

export type CloudPhotoMeta = Omit<CapturedMediaEntry, 'thumbnailDataUrl'>;

export interface CloudPlayerPosition {
  activeRoomId: string;
  playerX: number;
  playerY: number;
}

export interface CloudSaveSlotDocument {
  userId: string;
  slotId: string;
  deviceLabel: string;
  schemaVersion: number;
  activeRoomId: string;
  playerX: number;
  playerY: number;
  dayCount: number;
  stamina: number;
  allowanceCoins: number;
  campusReputation: number;
  alibiHeatRisk: number;
  totalCampusTubeViews: number;
  exposureRate: number;
  clientUpdatedAtMs: number;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
  progressMap: Record<string, unknown>;
  photos: CloudPhotoMeta[];
}

export interface OfflineSaveQueueItem {
  id: string;
  slotId: string;
  queuedAtMs: number;
  reason: string;
  snapshot: Omit<CloudSaveSlotDocument, 'userId' | 'createdAt' | 'updatedAt'>;
}

export interface CloudSaveSummary {
  dayCount: number;
  allowanceCoins: number;
  campusReputation: number;
  alibiHeatRisk: number;
  photoCount: number;
  activeRoomId: string;
  playerX: number;
  playerY: number;
  deviceLabel: string;
  updatedAtMs: number;
}

export interface CloudConflictReport {
  slotId: string;
  localSummary: CloudSaveSummary;
  cloudSummary: CloudSaveSummary;
  cloudDoc: CloudSaveSlotDocument;
}

export type CloudSyncResult =
  | { status: 'synced_pushed'; message: string; syncedAtMs: number }
  | { status: 'synced_pulled'; message: string; progress: RomanceProgressDao; position: CloudPlayerPosition; syncedAtMs: number }
  | { status: 'queued_offline'; message: string; queueLength: number }
  | { status: 'conflict'; message: string; conflict: CloudConflictReport }
  | { status: 'error'; message: string };

function sanitizeId(raw: string, maxLen = 64, fallback = 'main_slot'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

function clampNum(val: number, min: number, max: number, fallback = 0): number {
  if (typeof val !== 'number' || Number.isNaN(val) || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, Math.round(val)));
}

export function getOrCreateDeviceLabel(): string {
  try {
    const existing = localStorage.getItem(CLOUD_DEVICE_LABEL_KEY);
    if (existing && existing.trim().length > 0) return existing.slice(0, 80);
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : 'Web';
    const isAndroid = /Android/i.test(ua);
    const label = `${isAndroid ? 'Android' : 'Studio-Web'}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`.slice(0, 80);
    localStorage.setItem(CLOUD_DEVICE_LABEL_KEY, label);
    return label;
  } catch {
    return 'Studio-Web';
  }
}

export function getLocalUpdatedAtMs(): number {
  try {
    const raw = localStorage.getItem(CLOUD_LOCAL_TIMESTAMP_KEY);
    if (raw) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return Date.now();
}

export function stampLocalUpdatedAtMs(ms = Date.now()): number {
  try {
    localStorage.setItem(CLOUD_LOCAL_TIMESTAMP_KEY, String(ms));
  } catch {
    // ignore
  }
  return ms;
}

export function getLastSyncedAtMs(): number {
  try {
    const raw = localStorage.getItem(CLOUD_LAST_SYNCED_MS_KEY);
    if (raw) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return 0;
}

export function setLastSyncedAtMs(ms: number): void {
  try {
    localStorage.setItem(CLOUD_LAST_SYNCED_MS_KEY, String(ms));
  } catch {
    // ignore
  }
}

export function loadOfflineSaveQueue(): OfflineSaveQueueItem[] {
  try {
    const raw = localStorage.getItem(CLOUD_OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as OfflineSaveQueueItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveOfflineQueue(items: OfflineSaveQueueItem[]): void {
  try {
    localStorage.setItem(CLOUD_OFFLINE_QUEUE_KEY, JSON.stringify(items.slice(-15)));
  } catch {
    // ignore quota errors
  }
}

export function clearOfflineSaveQueue(): void {
  saveOfflineQueue([]);
}

export function sanitizePhotosForCloud(queue: CapturedMediaEntry[]): CloudPhotoMeta[] {
  return queue.slice(0, 40).map((entry) => {
    const { thumbnailDataUrl: _omitted, ...rest } = entry;
    void _omitted;
    return {
      ...rest,
      id: String(entry.id || `media_${Date.now()}`).slice(0, 80),
      title: String(entry.title || 'Klip CampusTube').slice(0, 140),
      roomId: sanitizeId(String(entry.roomId || 'campus_dorm'), 64, 'campus_dorm'),
      targetName: String(entry.targetName || 'Target Kampus').slice(0, 100),
    };
  });
}

function sanitizeProgressMapForCloud(progress: RomanceProgressDao): Record<string, unknown> {
  // Store native Firestore Maps/Lists (never JSON.stringify) without thumbnailDataUrl blobs
  const { capturedMediaQueue: _photosInTopField, ...withoutQueue } = progress;
  void _photosInTopField;
  const plainObj: Record<string, unknown> = {
    ...withoutQueue,
    interactionHistory: (progress.interactionHistory ?? []).slice(0, 25),
    hiddenCameras: (progress.hiddenCameras ?? []).slice(0, 12),
    discoveredVantageIds: (progress.discoveredVantageIds ?? []).slice(0, 20),
    unlockedDiaryClues: (progress.unlockedDiaryClues ?? []).slice(0, 20),
    ownedAccessories: (progress.ownedAccessories ?? []).slice(0, 20),
    unlockedEndings: (progress.unlockedEndings ?? []).slice(0, 10),
    unlockedAffectionEvents: (progress.unlockedAffectionEvents ?? []).slice(0, 30),
    completedDateQuests: (progress.completedDateQuests ?? []).slice(0, 30),
    completedWeekendEvents: (progress.completedWeekendEvents ?? []).slice(0, 20),
    onboardingState: {
      unlockedTier: progress.onboardingState?.unlockedTier ?? 1,
      completedSteps: (progress.onboardingState?.completedSteps ?? []).slice(0, 20),
      studioUnlockAll: Boolean(progress.onboardingState?.studioUnlockAll),
    },
    consequenceState: {
      activePenalty: progress.consequenceState?.activePenalty ?? null,
      lockedRooms: (progress.consequenceState?.lockedRooms ?? []).slice(0, 10),
      lockedFeatures: (progress.consequenceState?.lockedFeatures ?? []).slice(0, 10),
      confiscatedCoins: progress.consequenceState?.confiscatedCoins ?? 0,
      confiscatedGadgets: progress.consequenceState?.confiscatedGadgets ?? 0,
      recoveryObjective: String(progress.consequenceState?.recoveryObjective ?? '').slice(0, 180),
      triggeredDay: progress.consequenceState?.triggeredDay ?? 0,
    },
    mysteryArc: {
      currentChapter: progress.mysteryArc?.currentChapter ?? 1,
      cluesFound: (progress.mysteryArc?.cluesFound ?? []).slice(0, 15),
      climaxUnlocked: Boolean(progress.mysteryArc?.climaxUnlocked),
      resolvedEnding: progress.mysteryArc?.resolvedEnding ?? null,
    },
    stealthPoints: clampNum(progress.stealthPoints ?? 0, 0, 1000000, 0),
    workshopUpgrades: {
      viewfinderDurationLv: clampNum(progress.workshopUpgrades?.viewfinderDurationLv ?? 0, 0, 4, 0),
      batteryCapacityLv: clampNum(progress.workshopUpgrades?.batteryCapacityLv ?? 0, 0, 4, 0),
      tacticalPackLv: clampNum(progress.workshopUpgrades?.tacticalPackLv ?? 0, 0, 4, 0),
    },
    prologueCompleted: Boolean(progress.prologueCompleted),
  };
  return JSON.parse(JSON.stringify(plainObj)) as Record<string, unknown>;
}

export function buildCloudSnapshotPayload(
  progress: RomanceProgressDao,
  position: CloudPlayerPosition,
  slotId = CLOUD_SAVE_DEFAULT_SLOT_ID,
  clientUpdatedAtMs = getLocalUpdatedAtMs()
): Omit<CloudSaveSlotDocument, 'userId' | 'createdAt' | 'updatedAt'> {
  return {
    slotId: sanitizeId(slotId, 64, CLOUD_SAVE_DEFAULT_SLOT_ID),
    deviceLabel: getOrCreateDeviceLabel(),
    schemaVersion: 1,
    activeRoomId: sanitizeId(position.activeRoomId || 'campus_dorm', 64, 'campus_dorm'),
    playerX: clampNum(position.playerX, -2000, 10000, 240),
    playerY: clampNum(position.playerY, -2000, 10000, 180),
    dayCount: clampNum(progress.dayCount, 1, 100000, 1),
    stamina: clampNum(progress.stamina, 0, 100, 100),
    allowanceCoins: clampNum(progress.allowanceCoins, 0, 10000000, 50),
    campusReputation: clampNum(progress.campusReputation, 0, 100, 10),
    alibiHeatRisk: clampNum(progress.alibiHeatRisk ?? 0, 0, 100, 0),
    totalCampusTubeViews: clampNum(progress.totalCampusTubeViews ?? 0, 0, 1000000000, 0),
    exposureRate: clampNum(progress.exposureRate ?? 18, 0, 100, 18),
    clientUpdatedAtMs,
    progressMap: sanitizeProgressMapForCloud(progress),
    photos: sanitizePhotosForCloud(progress.capturedMediaQueue ?? []),
  };
}

export function summarizeLocalSave(
  progress: RomanceProgressDao,
  position: CloudPlayerPosition,
  updatedAtMs = getLocalUpdatedAtMs()
): CloudSaveSummary {
  return {
    dayCount: progress.dayCount,
    allowanceCoins: progress.allowanceCoins,
    campusReputation: progress.campusReputation,
    alibiHeatRisk: progress.alibiHeatRisk ?? 0,
    photoCount: progress.capturedMediaQueue?.length ?? 0,
    activeRoomId: position.activeRoomId,
    playerX: Math.round(position.playerX),
    playerY: Math.round(position.playerY),
    deviceLabel: getOrCreateDeviceLabel(),
    updatedAtMs,
  };
}

export function summarizeCloudDoc(docData: CloudSaveSlotDocument): CloudSaveSummary {
  return {
    dayCount: docData.dayCount,
    allowanceCoins: docData.allowanceCoins,
    campusReputation: docData.campusReputation,
    alibiHeatRisk: docData.alibiHeatRisk,
    photoCount: docData.photos?.length ?? 0,
    activeRoomId: docData.activeRoomId,
    playerX: Math.round(docData.playerX),
    playerY: Math.round(docData.playerY),
    deviceLabel: docData.deviceLabel,
    updatedAtMs: docData.clientUpdatedAtMs,
  };
}

export function restoreProgressFromCloudDoc(
  cloudDoc: CloudSaveSlotDocument,
  localFallback: RomanceProgressDao
): { progress: RomanceProgressDao; position: CloudPlayerPosition } {
  const localThumbs = new Map<string, string>();
  for (const item of localFallback.capturedMediaQueue ?? []) {
    if (item.thumbnailDataUrl) {
      localThumbs.set(item.id, item.thumbnailDataUrl);
    }
  }

  const restoredPhotos: CapturedMediaEntry[] = (cloudDoc.photos ?? []).map((p) => ({
    ...p,
    thumbnailDataUrl: localThumbs.get(p.id),
  }));

  const rawMap = (cloudDoc.progressMap ?? {}) as Partial<RomanceProgressDao>;
  const restored = normalizeRomanceProgressDao({
    ...DEFAULT_ROMANCE_PROGRESS,
    ...rawMap,
    dayCount: cloudDoc.dayCount ?? rawMap.dayCount ?? localFallback.dayCount,
    stamina: cloudDoc.stamina ?? rawMap.stamina ?? localFallback.stamina,
    allowanceCoins: cloudDoc.allowanceCoins ?? rawMap.allowanceCoins ?? localFallback.allowanceCoins,
    campusReputation:
      cloudDoc.campusReputation ?? rawMap.campusReputation ?? localFallback.campusReputation,
    alibiHeatRisk: cloudDoc.alibiHeatRisk ?? rawMap.alibiHeatRisk ?? 0,
    totalCampusTubeViews:
      cloudDoc.totalCampusTubeViews ?? rawMap.totalCampusTubeViews ?? 0,
    exposureRate: cloudDoc.exposureRate ?? rawMap.exposureRate ?? 18,
    capturedMediaQueue: restoredPhotos,
  });

  return {
    progress: restored,
    position: {
      activeRoomId: cloudDoc.activeRoomId || 'campus_dorm',
      playerX: cloudDoc.playerX ?? 240,
      playerY: cloudDoc.playerY ?? 180,
    },
  };
}

class CloudSaveManagerImpl {
  private listeners = new Set<() => void>();
  private onlineBound = false;

  constructor() {
    if (typeof window !== 'undefined' && !this.onlineBound) {
      this.onlineBound = true;
      window.addEventListener('online', () => {
        void this.flushOfflineQueue();
      });
    }
  }

  subscribeQueueChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn());
  }

  subscribeAuth(callback: (user: User | null) => void): () => void {
    return onAuthStateChanged(auth, callback);
  }

  async signInWithGoogle(): Promise<User> {
    const cred = await signInWithPopup(auth, googleProvider);
    await testConnection();
    this.notify();
    return cred.user;
  }

  async signOutGoogle(): Promise<void> {
    await signOut(auth);
    this.notify();
  }

  enqueueOfflineSnapshot(
    progress: RomanceProgressDao,
    position: CloudPlayerPosition,
    reason: string,
    slotId = CLOUD_SAVE_DEFAULT_SLOT_ID
  ): OfflineSaveQueueItem[] {
    const nowMs = stampLocalUpdatedAtMs(Date.now());
    const snapshot = buildCloudSnapshotPayload(progress, position, slotId, nowMs);
    const queue = loadOfflineSaveQueue();
    const nextItem: OfflineSaveQueueItem = {
      id: `q_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
      slotId: snapshot.slotId,
      queuedAtMs: nowMs,
      reason,
      snapshot,
    };
    // Deduplicate latest state per slot while preserving history cap
    const filtered = queue.filter((q) => q.slotId !== snapshot.slotId);
    const updated = [...filtered, nextItem];
    saveOfflineQueue(updated);
    this.notify();
    return updated;
  }

  async fetchCloudSlot(
    userId: string,
    slotId = CLOUD_SAVE_DEFAULT_SLOT_ID
  ): Promise<CloudSaveSlotDocument | null> {
    const cleanSlot = sanitizeId(slotId, 64, CLOUD_SAVE_DEFAULT_SLOT_ID);
    const path = `users/${userId}/cloudSaves/${cleanSlot}`;
    try {
      const snap = await getDoc(doc(db, 'users', userId, 'cloudSaves', cleanSlot));
      if (!snap.exists()) return null;
      return snap.data() as CloudSaveSlotDocument;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  async pushSnapshotToFirestore(
    userId: string,
    snapshot: Omit<CloudSaveSlotDocument, 'userId' | 'createdAt' | 'updatedAt'>,
    slotId = CLOUD_SAVE_DEFAULT_SLOT_ID
  ): Promise<number> {
    const cleanSlot = sanitizeId(slotId, 64, CLOUD_SAVE_DEFAULT_SLOT_ID);
    const path = `users/${userId}/cloudSaves/${cleanSlot}`;
    const docRef = doc(db, 'users', userId, 'cloudSaves', cleanSlot);

    let existingSnapExists = false;
    try {
      const existingSnap = await getDoc(docRef);
      existingSnapExists = existingSnap.exists();
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }

    if (!existingSnapExists) {
      try {
        await setDoc(docRef, {
          ...snapshot,
          userId,
          slotId: cleanSlot,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    } else {
      try {
        await updateDoc(docRef, {
          deviceLabel: snapshot.deviceLabel,
          schemaVersion: snapshot.schemaVersion,
          activeRoomId: snapshot.activeRoomId,
          playerX: snapshot.playerX,
          playerY: snapshot.playerY,
          dayCount: snapshot.dayCount,
          stamina: snapshot.stamina,
          allowanceCoins: snapshot.allowanceCoins,
          campusReputation: snapshot.campusReputation,
          alibiHeatRisk: snapshot.alibiHeatRisk,
          totalCampusTubeViews: snapshot.totalCampusTubeViews,
          exposureRate: snapshot.exposureRate,
          clientUpdatedAtMs: snapshot.clientUpdatedAtMs,
          updatedAt: serverTimestamp(),
          progressMap: snapshot.progressMap,
          photos: snapshot.photos,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    }

    setLastSyncedAtMs(snapshot.clientUpdatedAtMs);
    stampLocalUpdatedAtMs(snapshot.clientUpdatedAtMs);
    return snapshot.clientUpdatedAtMs;
  }

  async pushPositionCheckpoint(
    userId: string,
    position: CloudPlayerPosition,
    slotId = CLOUD_SAVE_DEFAULT_SLOT_ID
  ): Promise<void> {
    const cleanSlot = sanitizeId(slotId, 64, CLOUD_SAVE_DEFAULT_SLOT_ID);
    const path = `users/${userId}/cloudSaves/${cleanSlot}`;
    const docRef = doc(db, 'users', userId, 'cloudSaves', cleanSlot);
    const nowMs = stampLocalUpdatedAtMs(Date.now());
    try {
      const existingSnap = await getDoc(docRef);
      if (!existingSnap.exists()) return;
      await updateDoc(docRef, {
        activeRoomId: sanitizeId(position.activeRoomId || 'campus_dorm', 64, 'campus_dorm'),
        playerX: clampNum(position.playerX, -2000, 10000, 240),
        playerY: clampNum(position.playerY, -2000, 10000, 180),
        clientUpdatedAtMs: nowMs,
        updatedAt: serverTimestamp(),
      });
      setLastSyncedAtMs(nowMs);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async syncWithConflictCheck(
    localProgress: RomanceProgressDao,
    localPosition: CloudPlayerPosition,
    slotId = CLOUD_SAVE_DEFAULT_SLOT_ID
  ): Promise<CloudSyncResult> {
    const cleanSlot = sanitizeId(slotId, 64, CLOUD_SAVE_DEFAULT_SLOT_ID);
    const user = auth.currentUser;
    const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;

    if (!user || !isOnline) {
      const queued = this.enqueueOfflineSnapshot(
        localProgress,
        localPosition,
        !user ? 'Belum login Google' : 'Perangkat sedang offline',
        cleanSlot
      );
      return {
        status: 'queued_offline',
        message: !user
          ? `Perubahan disimpan ke antrean lokal (${queued.length}). Login Google untuk menyinkronkan ke Firestore.`
          : `Perangkat offline — tersimpan di antrean (${queued.length}) dan otomatis dikirim saat online.`,
        queueLength: queued.length,
      };
    }

    const localMs = getLocalUpdatedAtMs();
    const lastSyncedMs = getLastSyncedAtMs();
    const cloudDoc = await this.fetchCloudSlot(user.uid, cleanSlot);

    if (!cloudDoc) {
      const payload = buildCloudSnapshotPayload(localProgress, localPosition, cleanSlot, localMs);
      const syncedAt = await this.pushSnapshotToFirestore(user.uid, payload, cleanSlot);
      clearOfflineSaveQueue();
      this.notify();
      return {
        status: 'synced_pushed',
        message: 'Slot CloudSave Firestore dibuat & disinkronkan.',
        syncedAtMs: syncedAt,
      };
    }

    const cloudMs = cloudDoc.clientUpdatedAtMs ?? 0;
    const diffMs = Math.abs(cloudMs - localMs);
    const cloudChangedRemotely = cloudMs > lastSyncedMs + 1500;
    const localChangedLocally = localMs > lastSyncedMs + 1500;

    if (diffMs > 1500 && (cloudChangedRemotely || lastSyncedMs === 0 || localChangedLocally)) {
      return {
        status: 'conflict',
        message: 'Ditemukan perbedaan timestamp antara data lokal dan Firestore Cloud. Pilih versi yang ingin dipertahankan.',
        conflict: {
          slotId: cleanSlot,
          localSummary: summarizeLocalSave(localProgress, localPosition, localMs),
          cloudSummary: summarizeCloudDoc(cloudDoc),
          cloudDoc,
        },
      };
    }

    const payload = buildCloudSnapshotPayload(localProgress, localPosition, cleanSlot, localMs);
    const syncedAt = await this.pushSnapshotToFirestore(user.uid, payload, cleanSlot);
    clearOfflineSaveQueue();
    this.notify();
    return {
      status: 'synced_pushed',
      message: 'Progress, koordinat pemain & koleksi foto CampusTube berhasil disinkronkan ke Cloud.',
      syncedAtMs: syncedAt,
    };
  }

  async resolveConflictUseLocal(
    localProgress: RomanceProgressDao,
    localPosition: CloudPlayerPosition,
    slotId = CLOUD_SAVE_DEFAULT_SLOT_ID
  ): Promise<CloudSyncResult> {
    const user = auth.currentUser;
    if (!user) {
      return { status: 'error', message: 'Login Google diperlukan untuk menimpa data Cloud.' };
    }
    const nowMs = stampLocalUpdatedAtMs(Date.now());
    const payload = buildCloudSnapshotPayload(localProgress, localPosition, slotId, nowMs);
    const syncedAt = await this.pushSnapshotToFirestore(user.uid, payload, slotId);
    clearOfflineSaveQueue();
    this.notify();
    return {
      status: 'synced_pushed',
      message: 'Data lokal berhasil diunggah & menimpa versi Firestore Cloud.',
      syncedAtMs: syncedAt,
    };
  }

  resolveConflictUseCloud(
    cloudDoc: CloudSaveSlotDocument,
    localFallback: RomanceProgressDao
  ): CloudSyncResult {
    const restored = restoreProgressFromCloudDoc(cloudDoc, localFallback);
    const cloudMs = cloudDoc.clientUpdatedAtMs || Date.now();
    stampLocalUpdatedAtMs(cloudMs);
    setLastSyncedAtMs(cloudMs);
    clearOfflineSaveQueue();
    this.notify();
    return {
      status: 'synced_pulled',
      message: `Data Cloud (${cloudDoc.deviceLabel}) dipulihkan ke perangkat ini.`,
      progress: restored.progress,
      position: restored.position,
      syncedAtMs: cloudMs,
    };
  }

  async flushOfflineQueue(): Promise<{ flushed: number; remaining: number }> {
    const user = auth.currentUser;
    const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
    const queue = loadOfflineSaveQueue();
    if (!user || !isOnline || queue.length === 0) {
      return { flushed: 0, remaining: queue.length };
    }

    let flushed = 0;
    const remaining: OfflineSaveQueueItem[] = [];
    for (const item of queue) {
      try {
        await this.pushSnapshotToFirestore(user.uid, item.snapshot, item.slotId);
        flushed += 1;
      } catch {
        remaining.push(item);
      }
    }
    saveOfflineQueue(remaining);
    this.notify();
    return { flushed, remaining: remaining.length };
  }
}

export const CloudSaveManager = new CloudSaveManagerImpl();
