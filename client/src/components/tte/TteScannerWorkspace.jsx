import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  KeyRound,
  CheckCircle2,
  ShieldAlert,
  AlertTriangle,
  WifiOff,
  Wifi,
  Square,
  Search,
  UserCheck,
  RotateCcw,
  ZoomIn,
  Clock,
} from 'lucide-react';
import {
  verifyOffline,
  getCachedManifestTickets,
  fetchWithTimeout,
} from '../../utils/offlineStore.js';
import { STATIONS, CLASS_INFO } from '../../data/railwayData.js';

function fmtRailDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

function fmtTimelineTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  const sec = String(d.getSeconds()).padStart(2, '0');
  return `${dd}/${mm} · ${hh}:${min}:${sec}`;
}

function fmtRailDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}

function stationLabel(code) {
  const s = STATIONS.find((st) => st.code === code);
  return s ? `${s.code} (${s.name})` : code || '—';
}

function DetailRow({ label, value, boldValue = true }) {
  return (
    <div className="flex items-baseline justify-between gap-2 py-1">
      <span className="text-slate-500 text-xs shrink-0">{label}</span>
      <span
        className={`text-xs text-right tabular-nums break-words ${
          boldValue ? 'font-bold text-[#09323d]' : 'font-medium text-slate-700'
        }`}
      >
        {value}
      </span>
    </div>
  );
}

export default function TteScannerWorkspace({
  session,
  isOffline,
  lastSyncedAt,
  onSyncStatusChange,
  onNetworkStateChange,
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const handledScanRef = useRef(false);
  const verdictTopRef = useRef(null);
  const manualInputRef = useRef(null);

  const [tab, setTab] = useState('camera');
  const [cameraActive, setCameraActive] = useState(false);
  const [scanTimedOut, setScanTimedOut] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [zoomRange, setZoomRange] = useState(null);
  const [zoom2x, setZoom2x] = useState(false);
  const [manualCodeBody, setManualCodeBody] = useState('');
  const [cachedTickets, setCachedTickets] = useState([]);
  const [lastPayload, setLastPayload] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState(null);
  const [selectedPax, setSelectedPax] = useState([]);
  const [seasonIdVerified, setSeasonIdVerified] = useState(false);
  const [history, setHistory] = useState([]);

  const stopCamera = async () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    const stream = streamRef.current;
    streamRef.current = null;
    if (stream) {
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore track stop failure
        }
      }
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setScanTimedOut(false);
    setZoomRange(null);
    setZoom2x(false);
  };

  useEffect(() => {
    getCachedManifestTickets().then(setCachedTickets).catch(() => {});
  }, [lastSyncedAt]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  useEffect(() => {
    if (!cameraActive) {
      setScanTimedOut(false);
      return undefined;
    }
    const timer = setTimeout(() => {
      setScanTimedOut(true);
    }, 7000);
    return () => clearTimeout(timer);
  }, [cameraActive]);

  const runVerification = async ({
    qrString = null,
    manualTicketId = null,
    recheckConfirmed = false,
    impersonationFlag = false,
    passengerIndices = null,
  }) => {
    try {
      setVerifying(true);
      setSeasonIdVerified(false);
      setLastPayload({ qrString, manualTicketId });

      const runOfflineFallback = () =>
        verifyOffline({
          qrString,
          manualTicketId,
          tteId: session.tteId,
          coach: session.coach,
          dutyTrainNumber: session.trainNumber,
          recheckConfirmed,
          impersonationFlag,
          passengerIndices,
        });

      let outcome;
      if (isOffline || (typeof navigator !== 'undefined' && !navigator.onLine)) {
        onNetworkStateChange?.(true);
        outcome = await runOfflineFallback();
      } else {
        try {
          const res = await fetchWithTimeout(
            '/api/tickets/verify',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                qrString,
                ticketId: manualTicketId,
                tteId: session.tteId,
                coach: session.coach,
                dutyTrainNumber: session.trainNumber,
                mode: 'ONLINE',
                recheckConfirmed,
                impersonationFlag,
                passengerIndices,
              }),
            },
            3000
          );
          if (!res.ok) {
            if (res.status >= 500) {
              throw new Error(`Server unavailable (HTTP ${res.status})`);
            }
            throw new Error(`Server error HTTP ${res.status}`);
          }
          outcome = await res.json();
          outcome.offline = false;
          onNetworkStateChange?.(false);
        } catch {
          // Automatic failover to offline verification when internet/server drops mid-scan
          onNetworkStateChange?.(true);
          outcome = await runOfflineFallback();
        }
      }

      setResult(outcome);

      if (outcome.pendingAttendance && outcome.ticket?.passengers) {
        const checkins = outcome.ticket.paxCheckins || {};
        const pendingAll = outcome.ticket.passengers
          .map((p, idx) => ({ p, idx }))
          .filter(({ idx }) => !checkins[String(idx)]);
        const coachMatches = pendingAll
          .filter(({ p }) => p.coach === session.coach)
          .map(({ idx }) => idx);
        setSelectedPax(
          coachMatches.length > 0 ? coachMatches : pendingAll.map(({ idx }) => idx)
        );
      } else {
        setSelectedPax([]);
      }

      if (!outcome.pendingAttendance) {
        setHistory((prev) => [
          {
            id: outcome.ticketId || 'UNKNOWN',
            verdict: outcome.verdict,
            offline: Boolean(outcome.offline),
            time: new Date().toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            }),
          },
          ...prev.slice(0, 9),
        ]);
      }

      await onSyncStatusChange?.();
      getCachedManifestTickets().then(setCachedTickets).catch(() => {});
      setTimeout(() => {
        verdictTopRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'start',
        });
      }, 60);
    } catch (err) {
      setResult({
        verdict: 'TAMPERED',
        reason: err.message || 'Verification failed',
        ticketId: manualTicketId || 'ERROR',
        ticket: null,
        offline: isOffline,
      });
    } finally {
      setVerifying(false);
    }
  };

  useEffect(() => {
    if (!cameraActive) return undefined;

    let cancelled = false;
    handledScanRef.current = false;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const nativeDetector =
      typeof window !== 'undefined' && 'BarcodeDetector' in window
        ? new window.BarcodeDetector({ formats: ['qr_code'] })
        : null;

    async function handleDecoded(decodedText) {
      if (!decodedText || cancelled || handledScanRef.current) return;
      handledScanRef.current = true;
      if (navigator.vibrate) navigator.vibrate(100);
      await stopCamera();
      await runVerification({ qrString: decodedText });
    }

    async function mountScanner() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        const track = stream.getVideoTracks()[0];
        if (track?.getCapabilities) {
          const caps = track.getCapabilities();
          const adv = [];
          if (Array.isArray(caps.focusMode) && caps.focusMode.includes('continuous')) {
            adv.push({ focusMode: 'continuous' });
          }
          if (caps.zoom && caps.zoom.max > 1) {
            setZoomRange({ min: caps.zoom.min || 1, max: caps.zoom.max });
          }
          if (adv.length > 0) {
            track.applyConstraints({ advanced: adv }).catch(() => {});
          }
        }

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();

        let lastAttempt = 0;
        let busyNative = false;

        const scanFrame = (ts) => {
          if (cancelled || handledScanRef.current) return;

          if (video.readyState >= 2 && ts - lastAttempt >= 40) {
            lastAttempt = ts;

            // 1. Hardware BarcodeDetector (Android Chrome / Edge — <10ms full-frame)
            if (nativeDetector && !busyNative) {
              busyNative = true;
              nativeDetector
                .detect(video)
                .then((codes) => {
                  if (codes?.length && codes[0]?.rawValue) {
                    handleDecoded(codes[0].rawValue);
                  }
                })
                .catch(() => {})
                .finally(() => {
                  busyNative = false;
                });
            }

            // 2. Crisp downscaled full-frame jsQR pass (universal iOS/Android/Desktop fallback)
            const vw = video.videoWidth;
            const vh = video.videoHeight;
            if (vw > 0 && vh > 0 && ctx) {
              const scale = Math.min(1, 720 / Math.max(vw, vh));
              const cw = Math.round(vw * scale);
              const ch = Math.round(vh * scale);
              if (canvas.width !== cw || canvas.height !== ch) {
                canvas.width = cw;
                canvas.height = ch;
              }
              ctx.drawImage(video, 0, 0, cw, ch);
              const imgData = ctx.getImageData(0, 0, cw, ch);
              const code = jsQR(imgData.data, cw, ch, {
                inversionAttempts: 'dontInvert',
              });
              if (code?.data) {
                handleDecoded(code.data);
                return;
              }
            }
          }

          rafRef.current = requestAnimationFrame(scanFrame);
        };

        rafRef.current = requestAnimationFrame(scanFrame);
      } catch (err) {
        if (!cancelled) {
          setCameraActive(false);
          setCameraError(
            err?.message ||
              'Camera permission denied or blocked. Ensure you opened the https:// URL via "npm run dev:https".'
          );
        }
      }
    }

    mountScanner();

    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            // Ignore cleanup error
          }
        });
        streamRef.current = null;
      }
    };
  }, [cameraActive]);

  const handleToggleZoom = async () => {
    const track = streamRef.current?.getVideoTracks()?.[0];
    if (!track || !zoomRange) return;
    const nextZoom2x = !zoom2x;
    const targetZoom = nextZoom2x
      ? Math.min(zoomRange.max, 2)
      : Math.max(zoomRange.min, 1);
    try {
      await track.applyConstraints({ advanced: [{ zoom: targetZoom }] });
      setZoom2x(nextZoom2x);
    } catch {
      // Ignore if lens rejects zoom constraint
    }
  };

  const startLiveCamera = () => {
    setCameraError('');
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Camera blocked because page is over HTTP. Run "npm run dev:https" on laptop and open the https:// URL.'
      );
      return;
    }
    setResult(null);
    setTab('camera');
    setCameraActive(true);
  };

  const formatManualCodeInput = (rawValue) => {
    let clean = rawValue.toUpperCase().replace(/[^A-Z0-9]/g, '');
    // Handle pasted full ID like IR-8F4K-92M7 or IR8F4K92M7 cleanly
    if (clean.startsWith('IR') && rawValue.toUpperCase().includes('IR-')) {
      clean = clean.slice(2);
    } else if (clean.length > 8 && clean.startsWith('IR')) {
      clean = clean.slice(2);
    }
    clean = clean.slice(0, 8);
    return clean.length > 4 ? `${clean.slice(0, 4)}-${clean.slice(4)}` : clean;
  };

  const fullManualCode = manualCodeBody ? `IR-${manualCodeBody}` : '';
  const cleanCodeLen = manualCodeBody.replace(/-/g, '').length;

  const matchingSuggestions =
    cleanCodeLen >= 2 && cleanCodeLen < 8
      ? cachedTickets
          .filter((t) =>
            t.id.replace('IR-', '').startsWith(manualCodeBody.replace(/-/g, ''))
          )
          .slice(0, 4)
      : [];

  const switchToManualMode = async () => {
    await stopCamera();
    setTab('manual');
    setTimeout(() => manualInputRef.current?.focus(), 50);
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (cleanCodeLen < 8) return;
    await runVerification({ manualTicketId: fullManualCode });
  };

  const togglePaxIndex = (idx) => {
    setSelectedPax((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const handleScanNext = () => {
    setResult(null);
    setManualCodeBody('');
    if (tab === 'camera') {
      startLiveCamera();
    } else {
      setTimeout(() => manualInputRef.current?.focus(), 50);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start">
      {/* ==================== VERDICT CARD (Appears FIRST on Mobile/Tablet when scanned!) ==================== */}
      <div
        ref={verdictTopRef}
        className={`lg:col-span-6 lg:order-2 ${
          result ? 'order-1 block' : 'order-2 hidden lg:block'
        }`}
      >
        {!result ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-[#f8fbfb] p-10 text-center space-y-2">
            <p className="text-base font-bold text-[#09323d]">
              Ready to Inspect Tickets
            </p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
              Scan a ticket QR with the live camera or enter the Verification
              Code (IR-XXXX-XXXX) to verify Ed25519 signature &amp; status.
            </p>
          </div>
        ) : (
          <div
            className={`rounded-lg border-2 bg-white overflow-hidden ${
              result.verdict === 'VALID'
                ? 'border-emerald-600'
                : result.verdict === 'DUPLICATE' || result.verdict === 'WAITLIST'
                ? 'border-amber-500'
                : 'border-red-600'
            }`}
          >
            {/* Mobile-Friendly Verdict Header */}
            <div
              className={`px-4 py-3.5 sm:px-6 sm:py-4 text-white flex flex-wrap items-center justify-between gap-2.5 ${
                result.verdict === 'VALID'
                  ? 'bg-emerald-600'
                  : result.verdict === 'DUPLICATE' || result.verdict === 'WAITLIST'
                  ? 'bg-amber-500'
                  : 'bg-red-600'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {result.verdict === 'VALID' ? (
                  <CheckCircle2 className="w-6 h-6 shrink-0" />
                ) : result.verdict === 'DUPLICATE' || result.verdict === 'WAITLIST' ? (
                  <AlertTriangle className="w-6 h-6 shrink-0" />
                ) : (
                  <ShieldAlert className="w-6 h-6 shrink-0" />
                )}
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-bold leading-tight">
                    {result.verdict === 'VALID' &&
                      (result.pendingAttendance
                        ? 'AUTHENTIC · MARK ATTENDANCE'
                        : 'VALID TICKET')}
                    {result.verdict === 'WAITLIST' &&
                      'WAITLISTED · CHART PENDING'}
                    {result.verdict === 'WL_DENIED' &&
                      'WL AFTER CHART · BOARDING DENIED'}
                    {result.verdict === 'DUPLICATE' &&
                      'DUPLICATE / ALREADY VERIFIED'}
                    {result.verdict === 'WRONG_TRAIN' &&
                      'WRONG TRAIN / INVALID'}
                    {result.verdict === 'CANCELLED' &&
                      'CANCELLED / REFUNDED'}
                    {result.verdict === 'EXPIRED' && 'EXPIRED TICKET'}
                    {result.verdict === 'NOT_YET_VALID' &&
                      'FUTURE DATE · NOT VALID TODAY'}
                    {result.verdict === 'IMPERSONATION' &&
                      'ID MISMATCH · IMPERSONATION FLAGGED'}
                    {result.verdict === 'TAMPERED' && 'FAKE / TAMPERED TICKET'}
                  </h3>
                  <p className="text-[11px] opacity-90 tabular-nums font-medium truncate">
                    ID: {result.ticketId}
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/20 text-[11px] font-semibold shrink-0">
                {result.offline ? (
                  <>
                    <WifiOff className="w-3 h-3" />
                    Offline
                  </>
                ) : (
                  <>
                    <Wifi className="w-3 h-3" />
                    Online
                  </>
                )}
              </span>
            </div>

            <div className="p-4 sm:p-6 space-y-4">
              {result.delayExtendedMins > 0 && (
                <div className="rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900">
                  NTES Delay Grace Applied: Train running +{result.delayExtendedMins} min late — ticket validity extended accordingly.
                </div>
              )}

              <p className="text-xs sm:text-sm font-semibold text-slate-800 leading-relaxed break-words">
                {result.reason}
              </p>

              {/* Multi-Passenger Attendance Checklist (Clean Mobile Stack) */}
              {result.pendingAttendance &&
                Array.isArray(result.ticket?.passengers) &&
                result.ticket.passengers.length > 1 && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3.5 sm:p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-[#09323d] uppercase">
                        Passenger Attendance (Coach {session.coach})
                      </span>
                      <span className="text-xs font-bold text-emerald-700">
                        {Object.keys(result.ticket.paxCheckins || {}).length}/
                        {result.ticket.passengers.length} Boarded
                      </span>
                    </div>

                    <div className="space-y-2">
                      {result.ticket.passengers.map((p, idx) => {
                        const checkedInfo = (result.ticket.paxCheckins || {})[
                          String(idx)
                        ];
                        const isSelected = selectedPax.includes(idx);
                        return (
                          <label
                            key={idx}
                            className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded border text-xs ${
                              checkedInfo
                                ? 'bg-slate-50 border-slate-200 text-slate-500'
                                : isSelected
                                ? 'bg-white border-emerald-500 cursor-pointer'
                                : 'bg-white border-slate-200 cursor-pointer'
                            }`}
                          >
                            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                              {checkedInfo ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5 sm:mt-0" />
                              ) : (
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => togglePaxIndex(idx)}
                                  className="w-4 h-4 accent-[#0f4c5c] shrink-0 mt-0.5 sm:mt-0"
                                />
                              )}
                              <div className="min-w-0">
                                <p className="font-bold text-[#09323d] uppercase break-words">
                                  {idx + 1}. {p.name} ({p.age}/{p.gender})
                                </p>
                                {p.status && (
                                  <p className="text-[11px] text-slate-500">
                                    {p.status}
                                  </p>
                                )}
                              </div>
                            </div>

                            {checkedInfo ? (
                              <span className="self-start sm:self-center text-[10.5px] font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 shrink-0">
                                ✓ {checkedInfo.coach} ({checkedInfo.tteId})
                              </span>
                            ) : (
                              <span className="self-start sm:self-center text-[10.5px] font-semibold text-[#ea5e13] shrink-0">
                                Pending
                              </span>
                            )}
                          </label>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      <button
                        type="button"
                        disabled={verifying || selectedPax.length === 0}
                        onClick={() =>
                          runVerification({
                            ...lastPayload,
                            passengerIndices: selectedPax,
                          })
                        }
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-[4px] bg-[#0f4c5c] hover:bg-[#09323d] disabled:opacity-45 text-white text-xs font-semibold cursor-pointer"
                      >
                        <UserCheck className="w-4 h-4" />
                        Confirm Boarded ({selectedPax.length})
                      </button>

                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() => {
                          const checkins = result.ticket.paxCheckins || {};
                          const allPending = result.ticket.passengers
                            .map((_, idx) => idx)
                            .filter((idx) => !checkins[String(idx)]);
                          runVerification({
                            ...lastPayload,
                            passengerIndices: allPending,
                          });
                        }}
                        className="w-full px-4 py-3 rounded-[4px] border border-[#0f4c5c] text-[#0f4c5c] hover:bg-[#e6f3f2] text-xs font-semibold cursor-pointer"
                      >
                        Mark All Present
                      </button>
                    </div>
                  </div>
                )}

              {result.verdict === 'VALID' &&
                result.ticket?.ticket_type === 'SEASON' && (() => {
                  const holder = result.ticket.passengers?.[0] || {};
                  const boundIdText = holder.idMask
                    ? holder.idMask.replace('-', ' ending **** ')
                    : holder.idLast4
                    ? `${holder.idType || 'Govt ID'} ending **** ${holder.idLast4}`
                    : 'Original Govt ID matching Pass Holder';
                  return (
                    <div
                      className={`rounded-lg border p-3.5 sm:p-4 space-y-3 ${
                        seasonIdVerified
                          ? 'border-emerald-300 bg-emerald-50/70'
                          : 'border-amber-300 bg-amber-50'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`text-[11px] font-bold uppercase tracking-wider ${
                            seasonIdVerified ? 'text-emerald-800' : 'text-amber-900'
                          }`}
                        >
                          {seasonIdVerified
                            ? 'Identity Verified · Pass Holder Confirmed'
                            : 'Identity Check Required (Season Pass)'}
                        </span>
                      </div>

                      <div className="text-xs space-y-1 text-[#09323d]">
                        <p>
                          Holder:{' '}
                          <strong className="uppercase">
                            {holder.name || 'Commuter'} ({holder.age || '—'}/{holder.gender || '—'})
                          </strong>
                        </p>
                        <p>
                          Bound Govt ID:{' '}
                          <strong className="tabular-nums text-[#0f4c5c]">
                            {boundIdText}
                          </strong>
                        </p>
                      </div>

                      {!seasonIdVerified && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() => setSeasonIdVerified(true)}
                            className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-[4px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            ID Matched · Allow
                          </button>

                          {lastPayload && (
                            <button
                              type="button"
                              disabled={verifying}
                              onClick={() =>
                                runVerification({
                                  ...lastPayload,
                                  impersonationFlag: true,
                                })
                              }
                              className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-[4px] border border-red-300 bg-white hover:bg-red-50 disabled:opacity-50 text-red-700 text-xs font-semibold cursor-pointer"
                            >
                              <ShieldAlert className="w-4 h-4" />
                              ID Mismatch / Impersonation
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

              {result.verdict === 'IMPERSONATION' &&
                lastPayload &&
                Array.isArray(result.ticket?.scanTimeline) &&
                result.ticket.scanTimeline.length > 0 && (() => {
                  const holder = result.ticket.passengers?.[0] || {};
                  const boundIdText = holder.idMask
                    ? holder.idMask.replace('-', ' **** ')
                    : holder.idLast4
                    ? `**** ${holder.idLast4}`
                    : 'Original Govt ID';
                  return (
                    <div className="rounded-lg border border-red-200 bg-red-50 p-3.5 space-y-2.5">
                      <p className="text-xs font-semibold text-red-900">
                        Verify passenger original{' '}
                        <strong className="tabular-nums">{boundIdText}</strong>{' '}
                        ({holder.name || 'Pass Holder'}). If original holder is
                        present now, you can clear the flag:
                      </p>
                      <button
                        type="button"
                        disabled={verifying}
                        onClick={() =>
                          runVerification({
                            ...lastPayload,
                            recheckConfirmed: true,
                          })
                        }
                        className="w-full sm:w-auto px-4 py-2.5 rounded-[4px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                      >
                        Original Holder Verified · Clear Flag
                      </button>
                    </div>
                  );
                })()}

              {result.verdict === 'DUPLICATE' && lastPayload && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 space-y-2.5">
                  <p className="text-xs font-semibold text-amber-900">
                    Same genuine passenger on shift change, or a Xerox copy?
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      runVerification({
                        ...lastPayload,
                        recheckConfirmed: true,
                      })
                    }
                    className="w-full sm:w-auto px-4 py-2.5 rounded-[4px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Confirm Same Passenger (Shift Re-Check)
                  </button>
                </div>
              )}

              {/* Official Indian Railways Style 2-Card Ticket Details */}
              {result.ticket && (() => {
                const t = result.ticket;
                const isReserved = t.ticket_type === 'RESERVED';
                const isPlatform = t.ticket_type === 'PLATFORM';
                const isSeason = t.ticket_type === 'SEASON';
                const paxFirst = t.passengers?.[0] || {};
                const adultsCount = isReserved || isSeason ? t.passengers?.length || 1 : paxFirst.adults || 1;
                const childrenCount = isReserved || isSeason ? 0 : paxFirst.children || 0;
                const typeLabel = isReserved
                  ? `RESERVED (${t.print_mode || 'ERS'})`
                  : isPlatform
                  ? 'PLATFORM (PF)'
                  : isSeason
                  ? `SEASON (${t.season_duration || 'MST'})`
                  : 'JOURNEY (J)';
                const classLabel =
                  CLASS_INFO[t.travel_class]?.label ||
                  (t.travel_class === 'II'
                    ? 'SECOND CLASS (II)'
                    : t.travel_class === 'FC'
                    ? 'FIRST CLASS (FC)'
                    : t.travel_class === 'PLT'
                    ? 'PLATFORM'
                    : t.travel_class);

                return (
                  <div className="space-y-3">
                    {/* Card 1: Core Ticket Details */}
                    <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2">
                      <h4 className="text-xs font-bold text-[#0f4c5c] uppercase tracking-wider pb-1.5 border-b border-slate-100">
                        Ticket Details
                      </h4>

                      <div className="grid grid-cols-1 sm:grid-cols-2 sm:gap-x-6 divide-y sm:divide-y-0 divide-slate-100">
                        <div className="divide-y divide-slate-100">
                          <DetailRow
                            label={isReserved ? 'PNR Number :' : 'UTS Number :'}
                            value={t.pnr}
                          />
                          <DetailRow
                            label={isReserved ? 'Train :' : 'Train Type :'}
                            value={
                              isReserved
                                ? `${t.train_number}${t.train_name ? ` · ${t.train_name}` : ''}`
                                : (t.uts_train_type || 'EXPRESS').replace('_', ' / ')
                            }
                          />
                          <DetailRow
                            label={isPlatform ? 'Station :' : 'Source :'}
                            value={stationLabel(t.from_code)}
                          />
                          <DetailRow
                            label={isReserved ? 'Quota :' : 'Via :'}
                            value={
                              isReserved
                                ? t.quota || 'GN'
                                : isPlatform
                                ? '—'
                                : t.via_station || 'DIRECT'
                            }
                          />
                        </div>

                        <div className="divide-y divide-slate-100">
                          <DetailRow label="Ticket Type :" value={typeLabel} />
                          <DetailRow label="Class :" value={classLabel} />
                          <DetailRow
                            label="Destination :"
                            value={isPlatform ? stationLabel(t.from_code) : stationLabel(t.to_code)}
                          />
                          <DetailRow
                            label="Fare :"
                            value={`₹${Number(t.total_fare || 0).toFixed(2)}`}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Card 2: Booking Time, Validity & Distance */}
                    <div className="rounded-lg border border-slate-200 bg-[#f8fbfb] p-4 space-y-2">
                      <h4 className="text-xs font-bold text-[#0f4c5c] uppercase tracking-wider pb-1.5 border-b border-slate-200/70">
                        Validity &amp; Booking Info
                      </h4>

                      <div className="grid grid-cols-1 sm:grid-cols-2 sm:gap-x-6 divide-y sm:divide-y-0 divide-slate-200/60">
                        <div className="divide-y divide-slate-200/60">
                          <DetailRow
                            label={isReserved ? 'Passengers :' : 'Adult / Child :'}
                            value={
                              isReserved
                                ? `${adultsCount} Passenger(s)`
                                : `${adultsCount} Adult · ${childrenCount} Child`
                            }
                          />
                          <DetailRow
                            label="Valid From :"
                            value={
                              isReserved || isSeason
                                ? fmtRailDate(t.journey_date)
                                : fmtRailDateTime(t.issued_at)
                            }
                          />
                          <DetailRow
                            label="Bkg Time :"
                            value={fmtRailDateTime(t.issued_at)}
                          />
                        </div>

                        <div className="divide-y divide-slate-200/60">
                          <DetailRow label="Ticket Code :" value={t.id} />
                          <DetailRow
                            label="Valid Upto :"
                            value={fmtRailDateTime(t.expires_at)}
                          />
                          <DetailRow
                            label="Distance :"
                            value={
                              isPlatform
                                ? 'Platform Only'
                                : `${t.distance_km || '—'} KMs`
                            }
                          />
                        </div>
                      </div>
                    </div>

                    {/* Card 3: Passenger Roster (for Reserved / Season) */}
                    {!result.pendingAttendance &&
                      Array.isArray(t.passengers) &&
                      t.passengers.length > 0 &&
                      (isReserved || isSeason) && (
                        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2">
                          <h4 className="text-xs font-bold text-[#0f4c5c] uppercase tracking-wider pb-1 border-b border-slate-100">
                            {isSeason ? 'Pass Holder' : 'Passenger Roster'}
                          </h4>
                          <div className="divide-y divide-slate-100 text-xs">
                            {t.passengers.map((p, i) => {
                              const cInfo = (t.paxCheckins || {})[String(i)];
                              return (
                                <div
                                  key={i}
                                  className="py-1.5 flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 font-semibold text-[#09323d]"
                                >
                                  <span className="break-words uppercase">
                                    {i + 1}. {p.name} ({p.age}/{p.gender})
                                  </span>
                                  <span className="text-[#0f4c5c] font-bold text-[11px] tabular-nums">
                                    {cInfo
                                      ? `${p.status || 'CNF'} · ✓ Boarded (${cInfo.coach})`
                                      : p.status || (isSeason ? 'ACTIVE PASS' : '')}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                    {/* Card 4: Previous TTE Checks Before Current Officer */}
                    {Array.isArray(t.scanTimeline) && t.scanTimeline.length > 0 && (
                      <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                          <div className="flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-[#0f4c5c]" />
                            <h4 className="text-xs font-bold text-[#0f4c5c] uppercase tracking-wider">
                              Previous TTE Checks ({t.scanTimeline.length})
                            </h4>
                          </div>
                          <span
                            className={`text-[10.5px] font-bold px-2 py-0.5 rounded ${
                              t.state === 'CHECKED_IN'
                                ? 'bg-emerald-100 text-emerald-800'
                                : t.state === 'CONFLICT' || t.state === 'PARTIAL_CHECKIN'
                                ? 'bg-amber-100 text-amber-800'
                                : t.state === 'CANCELLED'
                                ? 'bg-red-100 text-red-700'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {t.state}
                          </span>
                        </div>

                        {/* Chronological Checks (Newest First) */}
                        <div className="relative pl-4 space-y-3 border-l-2 border-slate-200 ml-1.5">
                          {t.scanTimeline.map((ev, idx) => {
                            const dotColor =
                              ev.verdict === 'VALID'
                                ? 'bg-emerald-500'
                                : ev.verdict === 'DUPLICATE' || ev.verdict === 'WAITLIST'
                                ? 'bg-amber-500'
                                : 'bg-red-500';
                            const verdictBadge =
                              ev.verdict === 'VALID'
                                ? 'bg-emerald-100 text-emerald-800'
                                : ev.verdict === 'DUPLICATE' || ev.verdict === 'WAITLIST'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-red-100 text-red-700';

                            return (
                              <div key={ev.id || idx} className="relative text-xs">
                                <span
                                  className={`absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full ring-2 ring-white ${dotColor}`}
                                />
                                <div className="flex flex-wrap items-center justify-between gap-1.5">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-bold text-[#09323d]">
                                      #{t.scanTimeline.length - idx} · {ev.tte_id}
                                    </span>
                                    <span className="text-[11px] font-semibold text-slate-600">
                                      (Coach {ev.coach})
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold">
                                      {ev.mode === 'OFFLINE_SYNC' ? 'OFFLINE' : ev.mode}
                                    </span>
                                    <span
                                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${verdictBadge}`}
                                    >
                                      {ev.verdict}
                                    </span>
                                  </div>
                                </div>
                                <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                                  {fmtTimelineTime(ev.scanned_at)}
                                  {ev.notes ? ` — ${ev.notes}` : ''}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Quick Scan Next Button on Mobile */}
              <button
                type="button"
                onClick={handleScanNext}
                className="w-full lg:hidden inline-flex items-center justify-center gap-2 px-4 py-3 rounded-[4px] bg-[#0f4c5c] text-white text-sm font-semibold cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Scan Next Ticket
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ==================== SCANNER INPUT CARD (Hidden on mobile while Result is shown; restored by Scan Next Ticket) ==================== */}
      <div
        className={`lg:col-span-6 lg:order-1 order-2 space-y-5 ${
          result ? 'hidden lg:block' : 'block'
        }`}
      >
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50">
            {[
              { id: 'camera', label: 'Live QR Scanner', icon: Camera },
              { id: 'manual', label: 'Manual Code', icon: KeyRound },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id !== 'camera') stopCamera();
                    setTab(item.id);
                  }}
                  className={`flex items-center justify-center gap-2 py-3.5 px-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#0f4c5c] bg-white text-[#09323d]'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-4 sm:p-6 space-y-4">
            {tab === 'camera' && (
              <div className="space-y-3.5">
                {cameraActive ? (
                  <div className="space-y-3">
                    <div className="relative w-full aspect-[4/3] rounded-lg overflow-hidden border-2 border-[#0f4c5c] bg-black">
                      <video
                        ref={videoRef}
                        playsInline
                        muted
                        autoPlay
                        className="w-full h-full object-cover"
                      />
                      {/* Visual guide corners only — full frame stays active for fast scanning */}
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                        <div className="w-48 h-48 sm:w-56 sm:h-56 relative">
                          <span className="absolute top-0 left-0 w-7 h-7 border-t-[3px] border-l-[3px] border-[#ea5e13] rounded-tl" />
                          <span className="absolute top-0 right-0 w-7 h-7 border-t-[3px] border-r-[3px] border-[#ea5e13] rounded-tr" />
                          <span className="absolute bottom-0 left-0 w-7 h-7 border-b-[3px] border-l-[3px] border-[#ea5e13] rounded-bl" />
                          <span className="absolute bottom-0 right-0 w-7 h-7 border-b-[3px] border-r-[3px] border-[#ea5e13] rounded-br" />
                        </div>
                      </div>
                      {zoomRange && (
                        <button
                          type="button"
                          onClick={handleToggleZoom}
                          className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-black/70 text-white text-xs font-bold cursor-pointer"
                        >
                          <ZoomIn className="w-3.5 h-3.5" />
                          {zoom2x ? '2x' : '1x'}
                        </button>
                      )}
                    </div>
                    <p className="text-center text-xs font-semibold text-[#0f4c5c]">
                      HD Autofocus Active — point anywhere at Ticket QR
                    </p>
                    {scanTimedOut && (
                      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <p className="text-xs font-semibold text-amber-900">
                          QR taking long or damaged? Enter Ticket Code manually.
                        </p>
                        <button
                          type="button"
                          onClick={switchToManualMode}
                          className="px-3.5 py-2 rounded-[4px] bg-[#ea5e13] text-white text-xs font-bold shrink-0 cursor-pointer"
                        >
                          Switch to Manual Code
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-[4px] bg-slate-800 text-white text-sm font-semibold cursor-pointer"
                    >
                      <Square className="w-4 h-4" />
                      Stop Camera
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={startLiveCamera}
                    className="w-full flex flex-col items-center justify-center gap-2 p-7 rounded-lg border-2 border-[#0f4c5c]/30 bg-[#f4faf9] hover:border-[#0f4c5c] text-[#09323d] transition-colors cursor-pointer"
                  >
                    <Camera className="w-8 h-8 text-[#0f4c5c]" />
                    <span className="text-base font-bold">
                      Start Live QR Scanner
                    </span>
                    <span className="text-xs text-slate-500 text-center">
                      Point camera at printed or on-screen ticket QR
                    </span>
                  </button>
                )}

                {cameraError && (
                  <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded p-3 space-y-2 leading-relaxed">
                    <p>{cameraError}</p>
                    <button
                      type="button"
                      onClick={switchToManualMode}
                      className="inline-flex items-center gap-1.5 font-bold text-[#0f4c5c] underline cursor-pointer"
                    >
                      Enter Ticket Code Manually Instead →
                    </button>
                  </div>
                )}
              </div>
            )}

            {tab === 'manual' && (
              <form onSubmit={handleManualSubmit} className="space-y-3.5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-600">
                    Ticket Verification Code (Auto-formats IR-XXXX-XXXX)
                  </label>
                  <div className="flex items-stretch rounded-[4px] border border-slate-300 focus-within:border-[#0f4c5c] overflow-hidden bg-white">
                    <span className="px-3.5 flex items-center bg-slate-100 border-r border-slate-300 text-base font-bold text-[#0f4c5c] select-none">
                      IR-
                    </span>
                    <input
                      ref={manualInputRef}
                      type="text"
                      autoCapitalize="characters"
                      autoComplete="off"
                      spellCheck={false}
                      value={manualCodeBody}
                      onChange={(e) =>
                        setManualCodeBody(formatManualCodeInput(e.target.value))
                      }
                      placeholder="8F4K-92M7"
                      className="flex-1 min-w-0 px-3.5 py-3 text-base font-bold uppercase tracking-wider tabular-nums text-[#09323d] focus:outline-none"
                    />
                  </div>
                </div>

                {matchingSuggestions.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-slate-500">
                      Quick Match from Synced Manifest:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {matchingSuggestions.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setManualCodeBody(t.id.replace('IR-', ''));
                            runVerification({ manualTicketId: t.id });
                          }}
                          className="px-2.5 py-1.5 rounded-[4px] border border-[#0f4c5c]/30 bg-[#f4faf9] hover:border-[#0f4c5c] text-xs font-bold text-[#09323d] tabular-nums cursor-pointer"
                        >
                          {t.id} · {t.from_code}→{t.to_code}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={verifying || cleanCodeLen < 8}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-[4px] bg-[#0f4c5c] hover:bg-[#09323d] disabled:opacity-45 text-white text-sm font-semibold cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  Verify {fullManualCode || 'Ticket ID'}{' '}
                  {isOffline ? '(Offline)' : '(Online)'}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Recent Scans Log */}
        {history.length > 0 && (
          <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-bold text-[#09323d]">
              Recent Scans This Shift
            </div>
            <div className="divide-y divide-slate-100">
              {history.map((h, i) => (
                <div
                  key={i}
                  className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="tabular-nums font-bold text-[#09323d] truncate">
                      {h.id}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                      {h.offline ? 'OFFLINE' : 'ONLINE'}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-slate-400 tabular-nums hidden sm:inline">
                      {h.time}
                    </span>
                    <span
                      className={`font-bold px-2 py-0.5 rounded text-[11px] ${
                        h.verdict === 'VALID'
                          ? 'bg-emerald-100 text-emerald-800'
                          : h.verdict === 'DUPLICATE'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {h.verdict}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
