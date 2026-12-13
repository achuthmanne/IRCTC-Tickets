import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import {
  Printer,
  FileDown,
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

function buildOfficialTicketFilename(ticket, ext = 'pdf') {
  if (!ticket) return `IndianRailways_Ticket.${ext}`;
  if (ticket.print_mode === 'ERS') {
    return `IRCTC_${ticket.pnr}_${ticket.id}.${ext}`;
  }
  if (ticket.print_mode === 'PRS') {
    return `PRS_${ticket.pnr}_${ticket.id}.${ext}`;
  }
  return `${ticket.ticket_type || 'UTS'}_${ticket.id}.${ext}`;
}

export default function Step4TicketPrint({
  booking,
  existingTicketId = null,
  onReset,
  onOpenStore,
}) {
  const ticketRef = useRef(null);
  const issuedOnceRef = useRef(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [ticket, setTicket] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [showPayload, setShowPayload] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [charting, setCharting] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [savedFileBanner, setSavedFileBanner] = useState('');

  const trainObj =
    TRAINS.find(
      (t) => t.number === (ticket?.train_number || booking?.trainNumber)
    ) || TRAINS[0];

  useEffect(() => {
    if (existingTicketId) {
      let active = true;
      async function loadExisting() {
        try {
          setLoading(true);
          setError('');
          const res = await fetch(
            `/api/tickets/${encodeURIComponent(existingTicketId)}`
          );
          if (!res.ok) {
            throw new Error(`Could not find ticket ${existingTicketId}`);
          }
          const data = await res.json();
          if (active) {
            setTicket(data.ticket);
            setQrDataUrl(data.qrDataUrl);
          }
        } catch (err) {
          if (active) {
            setError(err.message || 'Failed to load ticket from store.');
          }
        } finally {
          if (active) setLoading(false);
        }
      }
      loadExisting();
      return () => {
        active = false;
      };
    }

    if (issuedOnceRef.current) return undefined;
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
            trainDep: trainObj.dep,
            trainArr: trainObj.arr,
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
    return undefined;
  }, [booking, existingTicketId, trainObj.name]);

  useEffect(() => {
    if (!ticket) return undefined;
    const prevTitle = document.title;
    document.title = buildOfficialTicketFilename(ticket, 'pdf').replace(
      /\.pdf$/,
      ''
    );
    return () => {
      document.title = prevTitle;
    };
  }, [ticket]);

  const handlePrint = () => {
    if (ticket) {
      document.title = buildOfficialTicketFilename(ticket, 'pdf').replace(
        /\.pdf$/,
        ''
      );
    }
    window.print();
  };

  const captureTicketPng = async (pixelRatio = 2.5) => {
    const node = ticketRef.current;
    const width = Math.max(node.scrollWidth, node.offsetWidth);
    const height = Math.max(node.scrollHeight, node.offsetHeight);
    const opts = {
      pixelRatio,
      backgroundColor: '#ffffff',
      width,
      height,
      style: {
        margin: '0',
        maxWidth: 'none',
      },
    };
    try {
      return await toPng(node, opts);
    } catch {
      return await toPng(node, { ...opts, skipFonts: true });
    }
  };

  const handleDownloadPdf = async () => {
    if (!ticketRef.current || !ticket || downloadingPdf) return;
    try {
      setDownloadingPdf(true);
      const dataUrl = await captureTicketPng(2.5);

      const filename = buildOfficialTicketFilename(ticket, 'pdf');

      const probe = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
      const props = probe.getImageProperties(dataUrl);
      const aspect = props.height / props.width;

      if (ticket.print_mode === 'ERS') {
        const margin = 8;
        const maxW = 210 - margin * 2;
        const maxH = 297 - margin * 2;
        let renderW = maxW;
        let renderH = renderW * aspect;
        if (renderH > maxH) {
          renderH = maxH;
          renderW = renderH / aspect;
        }
        const offsetX = (210 - renderW) / 2;
        probe.addImage(dataUrl, 'PNG', offsetX, margin, renderW, renderH);
        probe.save(filename);
      } else {
        const margin = 8;
        const renderW = 200;
        const renderH = renderW * aspect;
        const pageW = renderW + margin * 2;
        const pageH = renderH + margin * 2;
        const slipPdf = new jsPDF({
          orientation: pageW >= pageH ? 'l' : 'p',
          unit: 'mm',
          format: [pageW, pageH],
        });
        slipPdf.addImage(dataUrl, 'PNG', margin, margin, renderW, renderH);
        slipPdf.save(filename);
      }

      setSavedFileBanner(filename);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleDownloadPng = async () => {
    if (!ticketRef.current || !ticket) return;
    const dataUrl = await captureTicketPng(2);
    const link = document.createElement('a');
    link.download = buildOfficialTicketFilename(ticket, 'png');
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

  const handleChartPrepare = async (outcome) => {
    if (!ticket || charting) return;
    try {
      setCharting(true);
      const res = await fetch('/api/tickets/chart-prepare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketId: ticket.id, outcome }),
      });
      if (res.ok) {
        const data = await res.json();
        setTicket(data.ticket);
      }
    } finally {
      setCharting(false);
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
                {existingTicketId
                  ? 'Stored Cryptographic Ticket'
                  : 'Cryptographic Ticket Issued'}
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
              {savedFileBanner
                ? ` Auto-saved PDF: ${savedFileBanner}`
                : ` Official file: ${buildOfficialTicketFilename(ticket, 'pdf')}`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={downloadingPdf}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[4px] bg-[#0f4c5c] hover:bg-[#09323d] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
          >
            <FileDown className="w-4 h-4" />
            {downloadingPdf ? 'Generating PDF...' : 'Download Ticket (PDF)'}
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-[4px] border border-slate-300 bg-white hover:border-[#0f4c5c] text-[#09323d] text-xs font-semibold cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print
          </button>

          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-[4px] border border-slate-300 bg-white hover:border-[#0f4c5c] text-[#09323d] text-xs font-semibold cursor-pointer"
          >
            <Download className="w-4 h-4" />
            PNG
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

      {/* Chart Preparation Simulator for Waitlist / RAC Tickets */}
      {ticket.ticket_type === 'RESERVED' &&
        ticket.chart_state === 'CHART_PENDING' &&
        ticket.state !== 'CANCELLED' && (
          <div className="no-print rounded-lg border border-amber-300 bg-amber-50 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-900">
                Chart Preparation Pending · {ticket.allotment?.[0]?.currentStatus || ticket.booking_status}
              </p>
              <p className="text-xs text-amber-800">
                Test scanning this QR before charting, then run Chart Preparation below — the <strong>exact same QR</strong> updates live to CNF (with assigned coach &amp; berth) or rejects unconfirmed WL!
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={charting}
                onClick={() => handleChartPrepare('CONFIRM')}
                className="px-3.5 py-2 rounded-[4px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                {charting ? 'Charting...' : 'Prepare Chart: Confirm → CNF'}
              </button>
              <button
                type="button"
                disabled={charting}
                onClick={() => handleChartPrepare('NO_BERTH')}
                className="px-3.5 py-2 rounded-[4px] border border-red-300 bg-white hover:bg-red-50 disabled:opacity-50 text-red-700 text-xs font-semibold cursor-pointer"
              >
                No Berth (Chart as WL)
              </button>
            </div>
          </div>
        )}

      {/* Printable Official Ticket Canvas */}
      <div className="py-2 flex justify-center">
        <div className="w-full max-w-[820px]">
          <div ref={ticketRef} className="w-full bg-white m-0 p-0">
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
        </div>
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

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {onOpenStore && (
            <button
              type="button"
              onClick={onOpenStore}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[4px] border border-[#0f4c5c] text-sm font-semibold text-[#0f4c5c] hover:bg-[#f4faf9] cursor-pointer"
            >
              Open Ticket Store
            </button>
          )}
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
