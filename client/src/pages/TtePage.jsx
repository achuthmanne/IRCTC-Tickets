import { useEffect, useState } from 'react';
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
} from 'lucide-react';
import TteLoginPanel from '../components/tte/TteLoginPanel.jsx';
import TteScannerWorkspace from '../components/tte/TteScannerWorkspace.jsx';
import {
  saveTteSession,
  getTteSession,
  clearTteSession,
  syncManifestFromServer,
  getOfflineStatus,
  flushOutboxToServer,
} from '../utils/offlineStore.js';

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
  const [isOffline, setIsOffline] = useState(false);
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');
  const [syncNotice, setSyncNotice] = useState('');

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
        const port = window.location.port || '5173';
        const proto = window.location.protocol === 'https:' ? 'https' : 'http';
        const res = await fetch(`/api/network/info?port=${port}&proto=${proto}`);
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

  const refreshStatus = async () => {
    const st = await getOfflineStatus();
    setStatus(st);
  };

  useEffect(() => {
    if (!showHhtUi) return;
    async function restore() {
      const saved = await getTteSession();
      const st = await getOfflineStatus();
      setStatus(st);
      if (saved) {
        setSession(saved);
        setIsOffline(Boolean(saved.isOffline));
      }
    }
    restore();
  }, [showHhtUi]);

  const activeEndpoint =
    lanInfo?.endpoints?.[selectedIdx] || lanInfo?.endpoints?.[0] || null;

  const handleCopyUrl = async () => {
    const url = activeEndpoint?.tteUrl || lanInfo?.tteUrl;
    if (!url) return;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleLogin = async ({
    tteId,
    name,
    trainNumber,
    coach,
    startOffline,
  }) => {
    try {
      setLoading(true);
      setError('');
      let st = await getOfflineStatus();

      if (!startOffline) {
        st = await syncManifestFromServer();
      } else if (!st.hasPublicKey) {
        throw new Error(
          'No cached Public Key found in IndexedDB. Login Online once first so your HHT caches the key.'
        );
      }

      const nextSession = {
        tteId,
        name,
        trainNumber,
        coach,
        isOffline: startOffline,
        loggedInAt: new Date().toISOString(),
      };
      await saveTteSession(nextSession);
      setSession(nextSession);
      setIsOffline(startOffline);
      setStatus(st);
    } catch (err) {
      setError(err.message || 'Could not start TTE duty.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleOffline = async () => {
    const nextOffline = !isOffline;
    setIsOffline(nextOffline);
    if (session) {
      await saveTteSession({ ...session, isOffline: nextOffline });
    }
    if (!nextOffline) {
      await handleSyncNow();
    }
  };

  const handleSyncNow = async () => {
    try {
      setSyncing(true);
      setSyncNotice('');
      const flushed = await flushOutboxToServer();
      const st = await syncManifestFromServer();
      setStatus(st);
      setSyncNotice(
        flushed.synced > 0
          ? `Synced ${flushed.synced} offline scan(s) & refreshed manifest.`
          : 'Manifest & Cancelled List synced with Central CRIS.'
      );
    } catch (err) {
      setSyncNotice(err.message || 'Sync failed — server unreachable.');
    } finally {
      setSyncing(false);
    }
  };

  const handleLogout = async () => {
    await clearTteSession();
    setSession(null);
    setSyncNotice('');
  };

  return (
    <main className="min-h-screen bg-white">
      {/* Phase 2 Title Header */}
      <section className="w-full px-6 sm:px-10 lg:px-14 py-8 sm:py-10 bg-[#f8fbfb] border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#0f4c5c] hover:text-[#ea5e13] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Overview
            </Link>

            <div className="space-y-2">
              <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-[#09323d]">
                TTE Verification &amp;{' '}
                <span className="text-[#ea5e13]">Offline HHT Scanner</span>
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Authenticate printed &amp; digital tickets in milliseconds via
                QR scan or Manual Verification Code — powered by real Ed25519
                cryptography online or completely offline.
              </p>
            </div>
          </div>

          <div className="flex flex-col md:items-end gap-3 shrink-0">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-[4px] bg-[#fdf0ea] text-[#ea5e13] text-xs font-semibold tracking-wider uppercase">
              <ScanLine className="w-3.5 h-3.5" />
              Phase 02 · TTE Verification
            </span>

            <Link to="/" className="inline-flex items-center focus:outline-none">
              <img
                src="/tktguard-logo.png"
                alt="TktGuard"
                className="h-9 sm:h-11 w-auto object-contain select-none"
              />
            </Link>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <section className="w-full px-5 sm:px-10 lg:px-14 py-10 sm:py-12">
        <div className="max-w-7xl mx-auto space-y-8">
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
              <div className="rounded-lg border border-slate-200 bg-[#f8fbfb] p-4 sm:p-5 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="px-3.5 py-2 rounded-md bg-[#09323d] text-white">
                    <p className="text-[10px] uppercase tracking-wider text-teal-200">
                      On Duty
                    </p>
                    <p className="text-sm font-bold">
                      {session.tteId} · {session.name}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleToggleOffline}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[4px] text-xs font-semibold border transition-colors cursor-pointer ${
                        isOffline
                          ? 'bg-[#ea5e13] border-[#ea5e13] text-white'
                          : 'bg-emerald-600 border-emerald-600 text-white'
                      }`}
                    >
                      {isOffline ? (
                        <>
                          <WifiOff className="w-3.5 h-3.5" />
                          Offline
                        </>
                      ) : (
                        <>
                          <Wifi className="w-3.5 h-3.5" />
                          Online
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isOffline || syncing}
                      onClick={handleSyncNow}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[4px] border border-slate-300 bg-white hover:border-[#0f4c5c] disabled:opacity-45 text-xs font-semibold text-[#09323d] cursor-pointer"
                    >
                      {(status?.outboxCount ?? 0) > 0 ? (
                        <UploadCloud className="w-3.5 h-3.5 text-[#ea5e13]" />
                      ) : (
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${
                            syncing ? 'animate-spin' : ''
                          }`}
                        />
                      )}
                      Sync
                    </button>

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[4px] border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Exit
                    </button>
                  </div>
                </div>

                <div className="text-xs flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600 border-t border-slate-200/80 pt-3">
                  <span>
                    Train:{' '}
                    <strong className="text-[#09323d]">
                      {session.trainNumber}
                    </strong>
                  </span>
                  <span>
                    Coach:{' '}
                    <strong className="text-[#ea5e13]">{session.coach}</strong>
                  </span>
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

              {syncNotice && (
                <p className="text-xs font-semibold text-[#0f4c5c] bg-[#e6f3f2] px-4 py-2.5 rounded-[4px]">
                  {syncNotice}
                </p>
              )}

              <TteScannerWorkspace
                session={session}
                isOffline={isOffline}
                onSyncStatusChange={refreshStatus}
              />
            </>
          )}
        </div>
      </section>
    </main>
  );
}
