import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ScanLine,
  Wifi,
  WifiOff,
  RefreshCw,
  LogOut,
  Database,
  UploadCloud,
  Smartphone,
  Copy,
  Check,
  ChevronDown,
} from 'lucide-react';
import { TRAINS } from '../data/railwayData.js';
import TteLoginPanel from '../components/tte/TteLoginPanel.jsx';
import TteScannerWorkspace from '../components/tte/TteScannerWorkspace.jsx';
import {
  saveTteSession,
  getTteSession,
  clearTteSession,
  syncManifestFromServer,
  getOfflineStatus,
  flushOutboxToServer,
  checkServerReachable,
} from '../utils/offlineStore.js';

const COACHES = ['B4', 'B2', 'A2', 'H1', 'S4', 'C2', 'GEN', 'PLATFORM'];

function detectMobileOrTablet() {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const mobileUa =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const touchTablet = navigator.maxTouchPoints > 1 && window.innerWidth <= 1280;
  return mobileUa || touchTablet || window.innerWidth < 900;
}

export default function TtePage() {
  const [isMobileOrTablet, setIsMobileOrTablet] = useState(detectMobileOrTablet);
  const [forceLaptopMode, setForceLaptopMode] = useState(false);
  const [lanInfo, setLanInfo] = useState(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [lanError, setLanError] = useState('');
  const [copied, setCopied] = useState(false);

  const [session, setSession] = useState(null);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');
  const [syncNotice, setSyncNotice] = useState('');
  const syncLockRef = useRef(false);

  useEffect(() => {
    const onResize = () => setIsMobileOrTablet(detectMobileOrTablet());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const showHhtUi = isMobileOrTablet || forceLaptopMode;

  useEffect(() => {
    if (showHhtUi) return;
    let active = true;
    async function loadLanQr() {
      try {
        setLanError('');
        const port = window.location.port || (window.location.protocol === 'https:' ? '443' : '5173');
        const proto = window.location.protocol === 'https:' ? 'https' : 'http';
        const origin = encodeURIComponent(window.location.origin);
        const res = await fetch(`/api/network/info?port=${port}&proto=${proto}&origin=${origin}`);
        if (!res.ok) throw new Error('Could not load LAN QR');
        const data = await res.json();
        if (active) setLanInfo(data);
      } catch (err) {
        if (active) setLanError(err.message || 'Server unreachable');
      }
    }
    loadLanQr();
    return () => {
      active = false;
    };
  }, [showHhtUi]);

  const refreshStatus = useCallback(async () => {
    const st = await getOfflineStatus();
    setStatus(st);
  }, []);

  const runAutoSync = useCallback(async (trainNum, showNotice = false) => {
    if (syncLockRef.current) return false;
    syncLockRef.current = true;
    try {
      const reachable = await checkServerReachable();
      if (!reachable) {
        setIsOffline(true);
        return false;
      }
      setIsOffline(false);
      setSyncing(true);
      const flushed = await flushOutboxToServer(trainNum || 'ALL');
      const st =
        flushed.synced > 0
          ? await getOfflineStatus()
          : await syncManifestFromServer(trainNum || 'ALL');
      setStatus(st);
      if (flushed.synced > 0) {
        setSyncNotice(
          `Connection restored — auto-synced ${flushed.synced} offline scan(s) & refreshed manifest.`
        );
      } else if (showNotice) {
        setSyncNotice('Manifest & Cancelled List synced with Central CRIS.');
      }
      return true;
    } catch {
      setIsOffline(true);
      return false;
    } finally {
      setSyncing(false);
      syncLockRef.current = false;
    }
  }, []);

  useEffect(() => {
    if (!showHhtUi) return;
    async function restore() {
      const saved = await getTteSession();
      if (saved) {
        setSession(saved);
        await runAutoSync(saved.trainNumber || 'ALL', false);
      }
      const st = await getOfflineStatus();
      setStatus(st);
    }
    restore();
  }, [showHhtUi, runAutoSync]);

  // Real-time SSE push, connectivity/visibility triggers, and fast fallback cache sync
  useEffect(() => {
    if (!showHhtUi || !session) return undefined;

    const trainNum = session.trainNumber || 'ALL';
    const handleOnline = () => {
      setSyncNotice('Internet connected — syncing offline scans & caching manifest...');
      runAutoSync(trainNum, false);
    };
    const handleOffline = () => {
      setIsOffline(true);
      setSyncNotice('Network lost — switched to Offline Ed25519 cache automatically.');
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        runAutoSync(trainNum, false);
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);

    let es = null;
    if (typeof EventSource !== 'undefined') {
      es = new EventSource('/api/tte/stream');
      es.addEventListener('sync', () => {
        runAutoSync(trainNum, false);
      });
    }

    const timer = setInterval(() => {
      runAutoSync(trainNum, false);
    }, 4000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
      es?.close();
      clearInterval(timer);
    };
  }, [showHhtUi, session, runAutoSync]);

  const activeEndpoint =
    lanInfo?.endpoints?.[selectedIdx] || lanInfo?.endpoints?.[0] || null;

  const handleCopyUrl = async () => {
    const url = activeEndpoint?.tteUrl || lanInfo?.tteUrl;
    if (!url) return;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleLogin = async ({ tteId, name, trainNumber, coach }) => {
    try {
      setLoading(true);
      setError('');
      let st = await getOfflineStatus();
      const onlineNow = await checkServerReachable();

      if (onlineNow) {
        st = await syncManifestFromServer(trainNumber);
        setIsOffline(false);
      } else {
        setIsOffline(true);
        if (!st.hasPublicKey) {
          throw new Error(
            'Device is offline and no cached Public Key was found. Connect briefly once to sync HHT key.'
          );
        }
      }

      const nextSession = {
        tteId,
        name,
        trainNumber,
        coach,
        loggedInAt: new Date().toISOString(),
      };
      await saveTteSession(nextSession);
      setSession(nextSession);
      setStatus(st);
    } catch (err) {
      setError(err.message || 'Could not start TTE duty.');
    } finally {
      setLoading(false);
    }
  };

  const handleSyncNow = async () => {
    setSyncNotice('');
    const ok = await runAutoSync(session?.trainNumber || 'ALL', true);
    if (!ok) {
      setSyncNotice('Device offline — scans are saved locally and auto-sync when internet returns.');
    }
  };

  const handleLogout = async () => {
    await clearTteSession();
    setSession(null);
    setSyncNotice('');
  };

  const handleChangeTrain = async (nextTrain) => {
    if (!session) return;
    const updated = { ...session, trainNumber: nextTrain };
    setSession(updated);
    await saveTteSession(updated);
    if (!isOffline) {
      try {
        setSyncing(true);
        const st = await syncManifestFromServer(nextTrain);
        setStatus(st);
        setSyncNotice(`Switched duty to Train ${nextTrain} & synced manifest.`);
      } catch (err) {
        setSyncNotice(err.message || 'Train switch saved locally.');
      } finally {
        setSyncing(false);
      }
    }
  };

  const handleChangeCoach = async (nextCoach) => {
    if (!session) return;
    const updated = { ...session, coach: nextCoach };
    setSession(updated);
    await saveTteSession(updated);
  };

  return (
    <main className="min-h-screen bg-white">
      {/* Compact App Top Bar on Mobile / Tablet, Full Corporate Header on Desktop */}
      <section className="w-full px-4 sm:px-8 lg:px-14 py-3.5 md:py-9 bg-[#f8fbfb] border-b border-slate-200/80">
        {/* Mobile/Tablet Compact Header (< md) */}
        <div className="flex md:hidden items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/"
              className="p-1.5 rounded-[4px] border border-slate-200 bg-white text-[#0f4c5c]"
              aria-label="Back to Overview"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <img
              src="/tktguard-logo.png"
              alt="TktGuard"
              className="h-7 w-auto object-contain select-none"
            />
          </div>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-[#fdf0ea] text-[#ea5e13] text-[11px] font-bold uppercase shrink-0">
            <ScanLine className="w-3 h-3" />
            TTE HHT
          </span>
        </div>

        {/* Desktop Header (md+) */}
        <div className="hidden md:flex max-w-7xl mx-auto flex-row items-start justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#0f4c5c] hover:text-[#ea5e13] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Overview
            </Link>

            <div className="space-y-2">
              <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-[#09323d]">
                TTE Verification &amp;{' '}
                <span className="text-[#ea5e13]">Offline HHT Scanner</span>
              </h1>
              <p className="text-base text-slate-600 leading-relaxed">
                Authenticate printed &amp; digital tickets in milliseconds via
                QR scan or Manual Verification Code — powered by real Ed25519
                cryptography online or completely offline.
              </p>
            </div>
          </div>

          <div className="flex flex-col items-end gap-3 shrink-0">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-[4px] bg-[#fdf0ea] text-[#ea5e13] text-xs font-semibold tracking-wider uppercase">
              <ScanLine className="w-3.5 h-3.5" />
              Phase 02 · TTE Verification
            </span>

            <Link to="/" className="inline-flex items-center focus:outline-none">
              <img
                src="/tktguard-logo.png"
                alt="TktGuard"
                className="h-11 w-auto object-contain select-none"
              />
            </Link>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <section className="w-full px-3.5 sm:px-8 lg:px-14 py-4 sm:py-8 lg:py-10">
        <div className="max-w-7xl mx-auto space-y-5 sm:space-y-7">
          {!showHhtUi ? (
            /* ==================== DESKTOP / LAPTOP: QR-ONLY HANDOFF TO PHONE / TABLET ==================== */
            <div className="max-w-lg mx-auto rounded-lg border border-slate-200 bg-white overflow-hidden">
              <div className="px-6 py-4 bg-[#09323d] text-white flex items-center justify-center gap-2.5">
                <Smartphone className="w-4 h-4 text-[#ea5e13]" />
                <span className="text-sm font-bold tracking-wide">
                  Open Phase 2 on Phone or Tablet
                </span>
              </div>

              <div className="p-7 text-center space-y-5">
                <p className="text-sm text-slate-600 leading-relaxed">
                  Scan this QR code with your phone/tablet camera (connected to
                  the same Wi-Fi or Windows Hotspot) to open the TTE Login &amp;
                  Scanner:
                </p>

                {lanInfo?.endpoints?.length > 1 && (
                  <div className="flex flex-wrap justify-center gap-2">
                    {lanInfo.endpoints.map((ep, idx) => (
                      <button
                        key={ep.ip}
                        type="button"
                        onClick={() => setSelectedIdx(idx)}
                        className={`px-3 py-1.5 rounded-[4px] text-xs font-semibold border cursor-pointer ${
                          idx === selectedIdx
                            ? 'bg-[#0f4c5c] border-[#0f4c5c] text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}
                      >
                        {ep.iface.includes('Local Area') ? 'Hotspot' : ep.iface}:{' '}
                        {ep.ip}
                      </button>
                    ))}
                  </div>
                )}

                {lanError ? (
                  <p className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded p-3">
                    {lanError}
                  </p>
                ) : !activeEndpoint ? (
                  <div className="py-16 text-xs text-slate-400">
                    Generating HHT pairing QR...
                  </div>
                ) : (
                  <>
                    <div className="inline-block p-3 rounded-lg border border-slate-200 bg-white">
                      <img
                        src={activeEndpoint.qrDataUrl}
                        alt="Scan to launch TTE HHT on Phone or Tablet"
                        className="w-56 h-56 object-contain"
                      />
                    </div>

                    <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-[4px] px-3 py-2">
                      <code className="flex-1 text-left font-mono text-xs text-[#09323d] truncate">
                        {activeEndpoint.tteUrl}
                      </code>
                      <button
                        type="button"
                        onClick={handleCopyUrl}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0f4c5c] hover:text-[#ea5e13] shrink-0 cursor-pointer"
                      >
                        {copied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Copy
                          </>
                        )}
                      </button>
                    </div>
                  </>
                )}

                <div className="pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setForceLaptopMode(true)}
                    className="text-xs font-semibold text-[#0f4c5c] hover:text-[#ea5e13] underline cursor-pointer"
                  >
                    Or test TTE HHT Scanner directly on this laptop
                  </button>
                </div>
              </div>
            </div>
          ) : !session ? (
            /* ==================== MOBILE / TABLET: TTE LOGIN ==================== */
            <TteLoginPanel
              onLogin={handleLogin}
              loading={loading}
              error={error}
            />
          ) : (
            /* ==================== MOBILE / TABLET: ACTIVE TTE HHT SCANNER ==================== */
            <>
              <div className="rounded-lg border border-slate-200 bg-[#f8fbfb] p-3.5 sm:p-5 flex flex-col gap-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="px-3 py-1.5 rounded-md bg-[#09323d] text-white flex items-center justify-between sm:block">
                    <span className="text-[10px] uppercase tracking-wider text-teal-200 sm:block">
                      On Duty
                    </span>
                    <span className="text-xs sm:text-sm font-bold">
                      {session.tteId} · {session.name}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 sm:flex items-center gap-2">
                    <span
                      className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-[4px] text-xs font-semibold border ${
                        isOffline
                          ? 'bg-[#ea5e13] border-[#ea5e13] text-white'
                          : 'bg-emerald-600 border-emerald-600 text-white'
                      }`}
                    >
                      {isOffline ? (
                        <>
                          <WifiOff className="w-3.5 h-3.5 shrink-0" />
                          <span>Offline</span>
                        </>
                      ) : (
                        <>
                          <Wifi className="w-3.5 h-3.5 shrink-0" />
                          <span>Online</span>
                        </>
                      )}
                    </span>

                    <button
                      type="button"
                      disabled={isOffline || syncing}
                      onClick={handleSyncNow}
                      className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-[4px] border border-slate-300 bg-white hover:border-[#0f4c5c] disabled:opacity-45 text-xs font-semibold text-[#09323d] cursor-pointer"
                    >
                      {(status?.outboxCount ?? 0) > 0 ? (
                        <UploadCloud className="w-3.5 h-3.5 text-[#ea5e13] shrink-0" />
                      ) : (
                        <RefreshCw
                          className={`w-3.5 h-3.5 shrink-0 ${
                            syncing ? 'animate-spin' : ''
                          }`}
                        />
                      )}
                      <span>Sync</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-[4px] border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5 shrink-0" />
                      <span>Exit</span>
                    </button>
                  </div>
                </div>

                <div className="text-xs grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-x-4 border-t border-slate-200/80 pt-3 text-slate-600">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="shrink-0">Train:</span>
                    <div className="relative flex-1 sm:flex-none">
                      <select
                        value={session.trainNumber}
                        onChange={(e) => handleChangeTrain(e.target.value)}
                        className="w-full appearance-none rounded-[4px] border border-slate-300 bg-white pl-2 pr-6 py-1.5 text-xs font-bold text-[#09323d] focus:outline-none focus:border-[#0f4c5c] cursor-pointer"
                      >
                        <option value="ALL">ALL (Squad)</option>
                        {TRAINS.map((t) => (
                          <option key={t.number} value={t.number}>
                            {t.number} · {t.name.split(' ')[0]}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="shrink-0">Coach:</span>
                    <div className="relative flex-1 sm:flex-none">
                      <select
                        value={session.coach}
                        onChange={(e) => handleChangeCoach(e.target.value)}
                        className="w-full appearance-none rounded-[4px] border border-slate-300 bg-white pl-2 pr-6 py-1.5 text-xs font-bold text-[#ea5e13] focus:outline-none focus:border-[#0f4c5c] cursor-pointer"
                      >
                        {COACHES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                    </div>
                  </div>

                  <div className="col-span-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] pt-0.5 sm:pt-0">
                    <span className="inline-flex items-center gap-1">
                      <Database className="w-3.5 h-3.5 text-[#0f4c5c]" />
                      Cached: <strong>{status?.ticketCount ?? 0}</strong>
                    </span>
                    <span>
                      Cancelled:{' '}
                      <strong className="text-red-600">
                        {status?.cancelledCount ?? 0}
                      </strong>
                    </span>
                    <span>
                      Outbox:{' '}
                      <strong className="text-[#ea5e13]">
                        {status?.outboxCount ?? 0}
                      </strong>
                    </span>
                  </div>
                </div>
              </div>

              {syncNotice && (
                <p className="text-xs font-semibold text-[#0f4c5c] bg-[#e6f3f2] px-4 py-2.5 rounded-[4px]">
                  {syncNotice}
                </p>
              )}

              <TteScannerWorkspace
                session={session}
                isOffline={isOffline}
                lastSyncedAt={status?.lastSyncedAt}
                onSyncStatusChange={refreshStatus}
                onNetworkStateChange={(offlineNow) => setIsOffline(offlineNow)}
              />
            </>
          )}
        </div>
      </section>
    </main>
  );
}
