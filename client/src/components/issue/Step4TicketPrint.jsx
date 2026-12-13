import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toPng } from 'html-to-image';
import {
  Printer,
  Download,
  ScanLine,
  RotateCcw,
  Ban,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  AlertCircle,
} from 'lucide-react';
import { STATIONS, TRAINS } from '../../data/railwayData.js';
import OfficialErsTicket from './OfficialErsTicket.jsx';
import {
  OfficialPrsTicket,
  OfficialUtsThermalTicket,
} from './OfficialPrsThermalTickets.jsx';

export default function Step4TicketPrint({ booking, onReset }) {
  const ticketRef = useRef(null);
  const issuedOnceRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [ticket, setTicket] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [showPayload, setShowPayload] = useState(false);
  const [revoking, setRevoking] = useState(false);

  const trainObj =
    TRAINS.find((t) => t.number === booking.trainNumber) || TRAINS[0];

  useEffect(() => {
    if (issuedOnceRef.current) return;
    issuedOnceRef.current = true;

    async function issueNow() {
      try {
        setLoading(true);
        setError('');
        const fromSt = STATIONS.find((s) => s.code === booking.fromCode);
        const toSt = STATIONS.find((s) => s.code === booking.toCode);
        const distanceKm =
          fromSt && toSt
            ? Math.max(45, Math.abs(toSt.km - fromSt.km) || 120)
            : 351;

        const res = await fetch('/api/tickets/issue', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...booking,
            trainName: trainObj.name,
            distanceKm,
          }),
        });

        if (!res.ok) {
          throw new Error(`Server returned HTTP ${res.status}`);
        }
        const data = await res.json();
        setTicket(data.ticket);
        setQrDataUrl(data.qrDataUrl);
      } catch (err) {
        setError(
          err.message ||
            'Could not reach TktGuard backend server (make sure `npm run dev` is running).'
        );
      } finally {
        setLoading(false);
      }
    }

    issueNow();
  }, [booking, trainObj.name]);

  useEffect(() => {
    if (!ticket) return undefined;
    const prevTitle = document.title;
    document.title = `${ticket.id}_${ticket.pnr}_${ticket.print_mode}`;
    return () => {
      document.title = prevTitle;
    };
  }, [ticket]);

  const handlePrint = () => {
    if (ticket) {
      document.title = `${ticket.id}_${ticket.pnr}_${ticket.print_mode}`;
    }
    window.print();
  };

  const handleDownloadPng = async () => {
    if (!ticketRef.current || !ticket) return;
    const dataUrl = await toPng(ticketRef.current, {
      pixelRatio: 2,
      backgroundColor: '#ffffff',
    });
    const link = document.createElement('a');
    link.download = `${ticket.id}-${ticket.print_mode}.png`;
    link.href = dataUrl;
    link.click();
  };

  const handleCancelTicket = async () => {
    if (!ticket || ticket.state === 'CANCELLED') return;
    try {
      setRevoking(true);
      const res = await fetch('/api/tickets/revoke', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketId: ticket.id }),
      });
      if (res.ok) {
        const data = await res.json();
        setTicket(data.ticket);
      }
    } finally {
      setRevoking(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-14 text-center space-y-3">
        <div className="w-8 h-8 border-2 border-[#0f4c5c] border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-base font-bold text-[#09323d]">
          Signing Ticket with CRIS Ed25519 Private Key...
        </p>
        <p className="text-xs text-slate-500">
          Generating ECC Level-H QR, computing Guilloche seed, &amp; saving to
          SQLite registry.
        </p>
      </div>
    );
  }

  if (error || !ticket) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-8 space-y-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-base font-bold text-red-900">
              Ticket Issuance Failed
            </h3>
            <p className="text-sm text-red-700 mt-1">{error}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[4px] bg-[#0f4c5c] text-white text-sm font-semibold cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          Start Over
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Top Success & Controls Bar (Hidden During Print) */}
      <div className="no-print rounded-lg border border-slate-200 bg-[#f8fbfb] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-start gap-3.5">
          <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-bold text-[#09323d]">
                Cryptographic Ticket Issued
              </h2>
              <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded bg-[#e6f3f2] text-[#0f4c5c]">
                {ticket.id}
              </span>
              <span
                className={`text-xs font-bold px-2.5 py-0.5 rounded ${
                  ticket.state === 'CANCELLED'
                    ? 'bg-red-100 text-red-700'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {ticket.state}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              Signed with Ed25519 Private Key &amp; saved to SQLite registry.
              Print, download PNG, or cancel to test revocation in Phase 2.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[4px] bg-[#0f4c5c] hover:bg-[#09323d] text-white text-xs font-semibold cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print Ticket
          </button>

          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[4px] border border-slate-300 bg-white hover:border-[#0f4c5c] text-[#09323d] text-xs font-semibold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download PNG
          </button>

          {ticket.ticket_type !== 'SEASON' && (
            <button
              type="button"
              disabled={revoking || ticket.state === 'CANCELLED'}
              onClick={handleCancelTicket}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[4px] border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-50 text-red-700 text-xs font-semibold cursor-pointer"
            >
              <Ban className="w-4 h-4" />
              {ticket.state === 'CANCELLED' ? 'Cancelled' : 'Cancel Ticket'}
            </button>
          )}

          <Link
            to="/tte"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[4px] bg-[#ea5e13] hover:bg-[#cf510e] text-white text-xs font-semibold"
          >
            <ScanLine className="w-4 h-4" />
            Verify in Phase 2
          </Link>
        </div>
      </div>

      {/* Printable Official Ticket Canvas */}
      <div ref={ticketRef} className="py-2">
        {ticket.print_mode === 'ERS' && (
          <OfficialErsTicket
            ticket={ticket}
            qrDataUrl={qrDataUrl}
            trainDep={trainObj.dep}
            trainArr={trainObj.arr}
          />
        )}
        {ticket.print_mode === 'PRS' && (
          <OfficialPrsTicket ticket={ticket} qrDataUrl={qrDataUrl} />
        )}
        {ticket.print_mode === 'UTS' && (
          <OfficialUtsThermalTicket ticket={ticket} qrDataUrl={qrDataUrl} />
        )}
      </div>

      {/* Cryptographic Payload Inspector + Issue Another */}
      <div className="no-print max-w-[820px] mx-auto space-y-4">
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <button
            type="button"
            onClick={() => setShowPayload((v) => !v)}
            className="w-full px-5 py-3.5 flex items-center justify-between text-xs font-bold text-[#09323d] hover:bg-slate-50 cursor-pointer"
          >
            <span>Inspect Signed Compact QR Payload (Ed25519 · ECC-H)</span>
            {showPayload ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>

          {showPayload && (
            <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 space-y-2 text-xs">
              <p className="text-slate-500 font-medium">
                Raw QR String ({ticket.qr_payload.length} bytes):
              </p>
              <code className="block break-all font-mono text-[11px] bg-white border border-slate-200 p-3 rounded text-[#09323d]">
                {ticket.qr_payload}
              </code>
            </div>
          )}
        </div>

        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[4px] border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Issue Another Ticket
          </button>
        </div>
      </div>
    </div>
  );
}
