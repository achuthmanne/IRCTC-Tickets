import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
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
} from 'lucide-react';
import { verifyOffline } from '../../utils/offlineStore.js';

const READER_ELEMENT_ID = 'tktguard-qr-reader';

export default function TteScannerWorkspace({
  session,
  isOffline,
  onSyncStatusChange,
}) {
  const scannerRef = useRef(null);
  const handledScanRef = useRef(false);

  const [tab, setTab] = useState('camera');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualId, setManualId] = useState('');
  const [lastPayload, setLastPayload] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);

  const stopCamera = async () => {
    const inst = scannerRef.current;
    scannerRef.current = null;
    setCameraActive(false);
    if (inst) {
      try {
        await inst.stop();
      } catch {
        // Ignore if already stopped
      }
      try {
        inst.clear();
      } catch {
        // Ignore cleanup error
      }
    }
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const runVerification = async ({
    qrString = null,
    manualTicketId = null,
    recheckConfirmed = false,
  }) => {
    try {
      setVerifying(true);
      setLastPayload({ qrString, manualTicketId });

      let outcome;
      if (isOffline) {
        outcome = await verifyOffline({
          qrString,
          manualTicketId,
          tteId: session.tteId,
          coach: session.coach,
          recheckConfirmed,
        });
      } else {
        const res = await fetch('/api/tickets/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            qrString,
            ticketId: manualTicketId,
            tteId: session.tteId,
            coach: session.coach,
            mode: 'ONLINE',
            recheckConfirmed,
          }),
        });
        if (!res.ok) throw new Error(`Server error HTTP ${res.status}`);
        outcome = await res.json();
        outcome.offline = false;
      }

      setResult(outcome);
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
      await onSyncStatusChange?.();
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

    async function mountScanner() {
      try {
        const scanner = new Html5Qrcode(READER_ELEMENT_ID, {
          formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
          experimentalFeatures: {
            useBarCodeDetectorIfSupported: true,
          },
          verbose: false,
        });
        scannerRef.current = scanner;

        await scanner.start(
          { facingMode: 'environment' },
          {
            fps: 12,
            qrbox: (viewW, viewH) => {
              const size = Math.min(260, Math.floor(Math.min(viewW, viewH) * 0.78));
              return { width: size, height: size };
            },
            aspectRatio: 1.0,
          },
          async (decodedText) => {
            if (cancelled || handledScanRef.current) return;
            handledScanRef.current = true;
            if (navigator.vibrate) navigator.vibrate(120);
            await stopCamera();
            await runVerification({ qrString: decodedText });
          },
          () => {
            // Per-frame non-match is normal while aiming
          }
        );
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
    };
  }, [cameraActive]);

  const startLiveCamera = () => {
    setCameraError('');
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Camera blocked because page is over HTTP. Run "npm run dev:https" on laptop and open the https:// URL.'
      );
      return;
    }
    setResult(null);
    setCameraActive(true);
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (!manualId.trim()) return;
    await runVerification({ manualTicketId: manualId.trim().toUpperCase() });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* ==================== LEFT: 2-MODE SCANNER (LIVE QR + MANUAL CODE) ==================== */}
      <div className="lg:col-span-6 space-y-6">
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50">
            {[
              { id: 'camera', label: 'Live QR Scanner', icon: Camera },
              { id: 'manual', label: 'Manual Ticket Code', icon: KeyRound },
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
                  className={`flex items-center justify-center gap-2 py-3.5 px-3 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#0f4c5c] bg-white text-[#09323d]'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="p-5 sm:p-6 space-y-4">
            {tab === 'camera' && (
              <div className="space-y-4">
                {cameraActive ? (
                  <div className="space-y-3">
                    <div
                      id={READER_ELEMENT_ID}
                      className="w-full rounded-lg overflow-hidden border border-[#0f4c5c] bg-black"
                    />
                    <p className="text-center text-xs font-semibold text-[#0f4c5c]">
                      Scanning active — hold steady 15–25 cm from the Ticket QR
                    </p>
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
                    className="w-full flex flex-col items-center justify-center gap-2.5 p-8 rounded-lg border-2 border-[#0f4c5c]/30 bg-[#f4faf9] hover:border-[#0f4c5c] text-[#09323d] transition-colors cursor-pointer"
                  >
                    <Camera className="w-8 h-8 text-[#0f4c5c]" />
                    <span className="text-base font-bold">
                      Start Live QR Scanner
                    </span>
                    <span className="text-xs text-slate-500 text-center">
                      Point camera directly at the printed or on-screen ticket QR
                    </span>
                  </button>
                )}

                {cameraError && (
                  <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded p-3 leading-relaxed">
                    {cameraError}
                  </p>
                )}
              </div>
            )}

            {tab === 'manual' && (
              <form onSubmit={handleManualSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-600">
                    Ticket Verification Code (for Torn / Damaged QR)
                  </label>
                  <input
                    type="text"
                    value={manualId}
                    onChange={(e) => setManualId(e.target.value)}
                    placeholder="e.g. IR-8F4K-92M7"
                    className="w-full rounded-[4px] border border-slate-300 px-4 py-3 font-mono text-base font-bold uppercase tracking-wider text-[#09323d] focus:outline-none focus:border-[#0f4c5c]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={verifying || !manualId.trim()}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[4px] bg-[#0f4c5c] hover:bg-[#09323d] disabled:opacity-45 text-white text-sm font-semibold cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  Verify Ticket ID{' '}
                  {isOffline ? '(Offline Manifest)' : '(Live CRIS)'}
                </button>
              </form>
            )}
          </div>
        </div>

        {history.length > 0 && (
          <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs font-bold text-[#09323d]">
              Recent Scans This Shift
            </div>
            <div className="divide-y divide-slate-100">
              {history.map((h, i) => (
                <div
                  key={i}
                  className="px-4 py-2.5 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono font-bold text-[#09323d]">
                      {h.id}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                      {h.offline ? 'OFFLINE' : 'ONLINE'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-slate-400 tabular-nums">{h.time}</span>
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

      {/* ==================== RIGHT: INSTANT VERDICT SCREEN ==================== */}
      <div className="lg:col-span-6">
        {!result ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-[#f8fbfb] p-12 text-center space-y-2">
            <p className="text-base font-bold text-[#09323d]">
              Ready to Inspect Tickets
            </p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
              Scan a ticket QR with the live camera or enter the Verification
              Code (`IR-XXXX-XXXX`) to verify Ed25519 signature &amp; status.
            </p>
          </div>
        ) : (
          <div
            className={`rounded-lg border-2 bg-white overflow-hidden ${
              result.verdict === 'VALID'
                ? 'border-emerald-600'
                : result.verdict === 'DUPLICATE'
                ? 'border-amber-500'
                : 'border-red-600'
            }`}
          >
            <div
              className={`px-6 py-4 text-white flex items-center justify-between gap-3 ${
                result.verdict === 'VALID'
                  ? 'bg-emerald-600'
                  : result.verdict === 'DUPLICATE'
                  ? 'bg-amber-500'
                  : 'bg-red-600'
              }`}
            >
              <div className="flex items-center gap-3">
                {result.verdict === 'VALID' ? (
                  <CheckCircle2 className="w-7 h-7 shrink-0" />
                ) : result.verdict === 'DUPLICATE' ? (
                  <AlertTriangle className="w-7 h-7 shrink-0" />
                ) : (
                  <ShieldAlert className="w-7 h-7 shrink-0" />
                )}
                <div>
                  <h3 className="text-lg font-bold tracking-wide">
                    {result.verdict === 'VALID' && 'VALID TICKET'}
                    {result.verdict === 'DUPLICATE' &&
                      'DUPLICATE / ALREADY VERIFIED'}
                    {result.verdict === 'CANCELLED' &&
                      'CANCELLED / REFUNDED TICKET'}
                    {result.verdict === 'EXPIRED' && 'EXPIRED TICKET'}
                    {result.verdict === 'TAMPERED' &&
                      'FAKE / TAMPERED TICKET'}
                  </h3>
                  <p className="text-xs opacity-90 font-mono">
                    ID: {result.ticketId}
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white/20 text-xs font-semibold">
                {result.offline ? (
                  <>
                    <WifiOff className="w-3.5 h-3.5" />
                    Offline Verified
                  </>
                ) : (
                  <>
                    <Wifi className="w-3.5 h-3.5" />
                    Online Verified
                  </>
                )}
              </span>
            </div>

            <div className="p-6 space-y-5">
              <p className="text-sm font-semibold text-slate-800 leading-relaxed">
                {result.reason}
              </p>

              {result.verdict === 'DUPLICATE' && lastPayload && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 space-y-3">
                  <p className="text-xs font-semibold text-amber-900">
                    Is this the same genuine passenger during a TTE shift
                    change, or a Xerox/screenshot duplicate?
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      runVerification({
                        ...lastPayload,
                        recheckConfirmed: true,
                      })
                    }
                    className="px-4 py-2 rounded-[4px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    Confirm Same Passenger (Shift Re-Check)
                  </button>
                </div>
              )}

              {result.ticket && (
                <div className="rounded-lg border border-slate-200 bg-[#f8fbfb] p-4 space-y-3 text-xs">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div>
                      <span className="text-slate-400 block">PNR / Ref</span>
                      <strong className="text-[#09323d] tabular-nums">
                        {result.ticket.pnr}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Route</span>
                      <strong className="text-[#09323d]">
                        {result.ticket.from_code} → {result.ticket.to_code}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Type / Class</span>
                      <strong className="text-[#09323d]">
                        {result.ticket.ticket_type} ·{' '}
                        {result.ticket.travel_class}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Date</span>
                      <strong className="text-[#09323d] tabular-nums">
                        {result.ticket.journey_date}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Train</span>
                      <strong className="text-[#09323d]">
                        {result.ticket.train_number || 'UTS / Any'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Fare</span>
                      <strong className="text-[#09323d] tabular-nums">
                        ₹{result.ticket.total_fare}
                      </strong>
                    </div>
                  </div>

                  {Array.isArray(result.ticket.passengers) &&
                    result.ticket.passengers.length > 0 && (
                      <div className="border-t border-slate-200 pt-2.5 space-y-1">
                        <span className="text-[11px] font-bold text-slate-500 uppercase">
                          Signed Passenger Record
                        </span>
                        {result.ticket.passengers.map((p, i) => (
                          <div
                            key={i}
                            className="flex items-center justify-between font-semibold text-[#09323d]"
                          >
                            <span>
                              {p.name
                                ? `${p.name} (${p.age}/${p.gender})`
                                : `Adults: ${p.adults || 1}, Children: ${
                                    p.children || 0
                                  }`}
                            </span>
                            {p.status && (
                              <span className="text-[#0f4c5c] font-bold">
                                {p.status}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
