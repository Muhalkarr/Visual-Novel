import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  CloudUpload,
  Download,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Upload,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  CLOUD_SAVE_DEFAULT_SLOT_ID,
  CloudConflictReport,
  CloudPlayerPosition,
  CloudSaveManager,
  OfflineSaveQueueItem,
  getLastSyncedAtMs,
  getLocalUpdatedAtMs,
  loadOfflineSaveQueue,
  summarizeLocalSave,
} from '../engine/CloudSaveManager';
import { RomanceProgressDao } from '../types/studioGameSchema';

interface CloudSaveModalProps {
  open: boolean;
  onClose: () => void;
  romanceProgress: RomanceProgressDao;
  playerPosition: CloudPlayerPosition;
  onApplyCloudRestore: (nextProgress: RomanceProgressDao, nextPosition: CloudPlayerPosition) => void;
  onToast: (title: string, detail: string, tone: 'info' | 'success' | 'warning') => void;
}

function formatTs(ms: number): string {
  if (!ms || ms <= 0) return 'Belum pernah';
  return new Date(ms).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export const CloudSaveModal: React.FC<CloudSaveModalProps> = ({
  open,
  onClose,
  romanceProgress,
  playerPosition,
  onApplyCloudRestore,
  onToast,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [offlineQueue, setOfflineQueue] = useState<OfflineSaveQueueItem[]>(() =>
    loadOfflineSaveQueue()
  );
  const [busy, setBusy] = useState<boolean>(false);
  const [statusBanner, setStatusBanner] = useState<{
    tone: 'info' | 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);
  const [conflict, setConflict] = useState<CloudConflictReport | null>(null);

  useEffect(() => {
    const unsubAuth = CloudSaveManager.subscribeAuth((u) => setUser(u));
    const unsubQueue = CloudSaveManager.subscribeQueueChange(() => {
      setOfflineQueue(loadOfflineSaveQueue());
    });
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      unsubAuth();
      unsubQueue();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (!open) return null;

  const localSummary = summarizeLocalSave(
    romanceProgress,
    playerPosition,
    getLocalUpdatedAtMs()
  );
  const lastSyncedMs = getLastSyncedAtMs();

  const handleLogin = async () => {
    setBusy(true);
    setStatusBanner(null);
    try {
      const signedIn = await CloudSaveManager.signInWithGoogle();
      setStatusBanner({
        tone: 'success',
        text: `Terhubung sebagai ${signedIn.displayName ?? signedIn.email ?? signedIn.uid}.`,
      });
      if (loadOfflineSaveQueue().length > 0 && navigator.onLine) {
        const res = await CloudSaveManager.flushOfflineQueue();
        if (res.flushed > 0) {
          onToast(
            'Antrean Offline Tersinkron',
            `${res.flushed} snapshot lokal berhasil dikirim ke Firestore.`,
            'success'
          );
        }
      }
    } catch (err) {
      setStatusBanner({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Gagal login Google Firebase.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    try {
      await CloudSaveManager.signOutGoogle();
      setConflict(null);
      setStatusBanner({ tone: 'info', text: 'Sesi Google ditutup.' });
    } catch (err) {
      setStatusBanner({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Gagal keluar akun.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSmartSync = async () => {
    setBusy(true);
    setStatusBanner(null);
    try {
      const res = await CloudSaveManager.syncWithConflictCheck(
        romanceProgress,
        playerPosition,
        CLOUD_SAVE_DEFAULT_SLOT_ID
      );
      if (res.status === 'conflict') {
        setConflict(res.conflict);
        setStatusBanner({ tone: 'warning', text: res.message });
      } else if (res.status === 'queued_offline') {
        setStatusBanner({ tone: 'info', text: res.message });
        onToast('Tersimpan di Antrean Offline', res.message, 'info');
      } else if (res.status === 'synced_pushed') {
        setConflict(null);
        setStatusBanner({ tone: 'success', text: res.message });
        onToast('CloudSave Firestore Sukses', res.message, 'success');
      } else if (res.status === 'error') {
        setStatusBanner({ tone: 'error', text: res.message });
      }
    } catch (err) {
      setStatusBanner({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Sinkronisasi Firestore gagal.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleQueueOfflineNow = () => {
    const q = CloudSaveManager.enqueueOfflineSnapshot(
      romanceProgress,
      playerPosition,
      'Snapshot manual antrean offline'
    );
    setStatusBanner({
      tone: 'info',
      text: `Snapshot dimasukkan ke antrean offline lokal (${q.length} item menunggu koneksi).`,
    });
    onToast('Antrean Save Offline', `${q.length} snapshot siap dikirim saat online.`, 'info');
  };

  const handleFlushQueue = async () => {
    setBusy(true);
    try {
      const res = await CloudSaveManager.flushOfflineQueue();
      setStatusBanner({
        tone: res.flushed > 0 ? 'success' : 'info',
        text:
          res.flushed > 0
            ? `${res.flushed} antrean offline berhasil dikirim ke Firestore.`
            : 'Tidak ada antrean yang terkirim (pastikan online & sudah login Google).',
      });
    } catch (err) {
      setStatusBanner({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengirim antrean offline.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleResolveUseLocal = async () => {
    setBusy(true);
    try {
      const res = await CloudSaveManager.resolveConflictUseLocal(
        romanceProgress,
        playerPosition,
        CLOUD_SAVE_DEFAULT_SLOT_ID
      );
      if (res.status === 'synced_pushed') {
        setConflict(null);
        setStatusBanner({ tone: 'success', text: res.message });
        onToast('Konflik Selesai · Lokal Dipakai', res.message, 'success');
      } else if (res.status === 'error') {
        setStatusBanner({ tone: 'error', text: res.message });
      }
    } catch (err) {
      setStatusBanner({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Gagal menimpa Cloud.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleResolveUseCloud = () => {
    if (!conflict) return;
    const res = CloudSaveManager.resolveConflictUseCloud(conflict.cloudDoc, romanceProgress);
    if (res.status === 'synced_pulled') {
      onApplyCloudRestore(res.progress, res.position);
      setConflict(null);
      setStatusBanner({ tone: 'success', text: res.message });
      onToast('Konflik Selesai · Cloud Dipulihkan', res.message, 'success');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-2xl bg-[#0e1420] border border-[#243048] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#1e2638] bg-[#121a29]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-400 flex items-center justify-center">
              <Cloud className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white font-['Plus_Jakarta_Sans']">
                CloudSaveManager · Sinkronisasi Firestore
              </h3>
              <p className="text-[11px] text-slate-400">
                Simpan progress, koleksi foto CampusTube &amp; posisi pemain antar perangkat Android/Web
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/70 transition-colors"
            aria-label="Tutup modal CloudSave"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto text-xs">
          {/* Status Bar: Auth & Network */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-[#131b2b] border border-[#232f48] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  Akun Google Firebase
                </div>
                {user ? (
                  <div className="text-xs font-semibold text-emerald-300 truncate mt-0.5">
                    {user.displayName ?? user.email ?? user.uid}
                  </div>
                ) : (
                  <div className="text-xs text-slate-300 mt-0.5">Belum masuk</div>
                )}
              </div>
              {user ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold whitespace-nowrap shrink-0 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Keluar</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleLogin}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold whitespace-nowrap shrink-0 transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Login Google</span>
                </button>
              )}
            </div>

            <div className="p-3 rounded-xl bg-[#131b2b] border border-[#232f48] flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  Koneksi &amp; Antrean Offline
                </div>
                <div className="flex items-center gap-2 mt-0.5 font-mono tabular-nums">
                  {isOnline ? (
                    <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                      <Wifi className="w-3.5 h-3.5" /> Online
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                      <WifiOff className="w-3.5 h-3.5" /> Offline
                    </span>
                  )}
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-200">{offlineQueue.length} Antrean</span>
                </div>
              </div>
              {offlineQueue.length > 0 && (
                <button
                  type="button"
                  disabled={busy || !user || !isOnline}
                  onClick={handleFlushQueue}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-40 font-semibold whitespace-nowrap shrink-0"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  <span>Kirim Antrean</span>
                </button>
              )}
            </div>
          </div>

          {/* Local Snapshot Summary */}
          <div className="p-3.5 rounded-xl bg-[#111725] border border-[#232f48] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-200 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-sky-400" />
                Snapshot Perangkat Lokal ({localSummary.deviceLabel})
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-400">
                Terakhir disinkron: {formatTs(lastSyncedMs)}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono tabular-nums">
              <div className="p-2 rounded-lg bg-[#0b101b] border border-[#1d2638]">
                <div className="text-slate-400">Hari / Koin</div>
                <div className="text-white font-semibold mt-0.5">
                  H#{localSummary.dayCount} · ¢{localSummary.allowanceCoins}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-[#0b101b] border border-[#1d2638]">
                <div className="text-slate-400">Reputasi / Heat</div>
                <div className="text-white font-semibold mt-0.5">
                  Rep {localSummary.campusReputation} · {localSummary.alibiHeatRisk}%
                </div>
              </div>
              <div className="p-2 rounded-lg bg-[#0b101b] border border-[#1d2638]">
                <div className="text-slate-400">Foto CampusTube</div>
                <div className="text-emerald-300 font-semibold mt-0.5">
                  {localSummary.photoCount} Klip Meta
                </div>
              </div>
              <div className="p-2 rounded-lg bg-[#0b101b] border border-[#1d2638]">
                <div className="text-slate-400">Posisi Pemain</div>
                <div className="text-sky-300 font-semibold mt-0.5 truncate">
                  {localSummary.activeRoomId} ({localSummary.playerX},{localSummary.playerY})
                </div>
              </div>
            </div>
          </div>

          {statusBanner && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                statusBanner.tone === 'error'
                  ? 'bg-rose-950/50 border-rose-500/40 text-rose-200'
                  : statusBanner.tone === 'warning'
                    ? 'bg-amber-950/50 border-amber-500/40 text-amber-200'
                    : statusBanner.tone === 'success'
                      ? 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                      : 'bg-sky-950/50 border-sky-500/40 text-sky-200'
              }`}
            >
              {statusBanner.tone === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span className="break-words">{statusBanner.text}</span>
            </div>
          )}

          {/* Conflict Side-by-Side Manual Confirmation */}
          {conflict && (
            <div className="p-4 rounded-xl bg-amber-950/25 border border-amber-500/50 space-y-3">
              <div className="flex items-center gap-2 text-amber-300 font-bold">
                <AlertTriangle className="w-4 h-4" />
                <span>Konflik Timestamp Terdeteksi — Pilih Versi Penyimpanan</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono tabular-nums text-[11px]">
                <div className="p-3 rounded-lg bg-[#0c121e] border border-sky-500/30 space-y-1.5">
                  <div className="text-sky-300 font-bold">VERSI LOKAL ({conflict.localSummary.deviceLabel})</div>
                  <div className="text-slate-400">Waktu: {formatTs(conflict.localSummary.updatedAtMs)}</div>
                  <div className="text-slate-200">
                    Hari #{conflict.localSummary.dayCount} · ¢{conflict.localSummary.allowanceCoins} · {conflict.localSummary.photoCount} Foto
                  </div>
                  <div className="text-slate-300">
                    Posisi: {conflict.localSummary.activeRoomId} ({conflict.localSummary.playerX}, {conflict.localSummary.playerY})
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleResolveUseLocal}
                    className="w-full mt-2 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold whitespace-nowrap shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Pakai Data Lokal (Timpa Cloud)</span>
                  </button>
                </div>

                <div className="p-3 rounded-lg bg-[#0c121e] border border-emerald-500/30 space-y-1.5">
                  <div className="text-emerald-300 font-bold">VERSI CLOUD ({conflict.cloudSummary.deviceLabel})</div>
                  <div className="text-slate-400">Waktu: {formatTs(conflict.cloudSummary.updatedAtMs)}</div>
                  <div className="text-slate-200">
                    Hari #{conflict.cloudSummary.dayCount} · ¢{conflict.cloudSummary.allowanceCoins} · {conflict.cloudSummary.photoCount} Foto
                  </div>
                  <div className="text-slate-300">
                    Posisi: {conflict.cloudSummary.activeRoomId} ({conflict.cloudSummary.playerX}, {conflict.cloudSummary.playerY})
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleResolveUseCloud}
                    className="w-full mt-2 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Pulihkan Cloud (Timpa Lokal)</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#1e2638]">
            <button
              type="button"
              disabled={busy}
              onClick={handleQueueOfflineNow}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#161f33] border border-[#283550] hover:border-amber-400/50 text-amber-200 font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              <CloudOff className="w-3.5 h-3.5" />
              <span>Simpan ke Antrean Offline</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={handleSmartSync}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold whitespace-nowrap shrink-0 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
              <span>{busy ? 'Menyinkronkan...' : 'Sinkronisasi Firestore (Cek Konflik)'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
