import { useCallback, useEffect, useState } from 'react';
import {
  Search,
  RefreshCw,
  FileText,
  Sparkles,
  Ban,
  Ticket,
  CheckCircle2,
  Clock,
} from 'lucide-react';

const FILTERS = [
  { id: 'ALL', label: 'All Tickets' },
  { id: 'PENDING_CHART', label: 'Chart Pending (WL / RAC)' },
  { id: 'ACTIVE', label: 'Confirmed / Active' },
  { id: 'CANCELLED', label: 'Cancelled' },
];

/**
 * Ticket Store view displaying all issued tickets persisted in SQLite so users
 * can reopen any generated ticket, prepare WL/RAC charts, cancel, or export PDF.
 */
export default function TicketStoreList({ onOpenTicket, onBookNew }) {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [busyId, setBusyId] = useState('');

  const loadTickets = useCallback(async () => {
    try {
      setError('');
      setLoading(true);
      const res = await fetch('/api/tickets');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setTickets(data.tickets || []);
    } catch (err) {
      setError(err.message || 'Could not load stored tickets.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const handleChartConfirm = async (ticketId, outcome = 'CONFIRM') => {
    try {
      setBusyId(ticketId);
      const res = await fetch('/api/tickets/chart-prepare', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketId, outcome }),
      });
      if (res.ok) await loadTickets();
    } finally {
      setBusyId('');
    }
  };

  const handleRevoke = async (ticketId) => {
    try {
      setBusyId(ticketId);
      const res = await fetch('/api/tickets/revoke', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticketId }),
      });
      if (res.ok) await loadTickets();
    } finally {
      setBusyId('');
    }
  };

  const filtered = tickets.filter((t) => {
    const q = search.trim().toUpperCase();
    const matchesSearch =
      !q ||
      t.id.toUpperCase().includes(q) ||
      t.pnr.toUpperCase().includes(q) ||
      `${t.from_code}-${t.to_code}`.toUpperCase().includes(q) ||
      (t.train_number || '').toUpperCase().includes(q);

    if (!matchesSearch) return false;
    if (filter === 'PENDING_CHART') {
      return t.chart_state === 'CHART_PENDING' && t.state !== 'CANCELLED';
    }
    if (filter === 'ACTIVE') {
      return t.state !== 'CANCELLED' && t.chart_state !== 'CHART_PENDING';
    }
    if (filter === 'CANCELLED') {
      return t.state === 'CANCELLED';
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#09323d]">
            Issued Tickets Store ({tickets.length})
          </h2>
          <p className="text-sm text-slate-600">
            Open any previously issued ticket to view QR, download PDF, prepare
            WL/RAC charts, or test revocation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, PNR, Train..."
              className="rounded-[4px] border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs font-medium text-[#09323d] focus:outline-none focus:border-[#0f4c5c]"
            />
          </div>
          <button
            type="button"
            onClick={loadTickets}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[4px] border border-slate-300 bg-white hover:border-[#0f4c5c] text-xs font-semibold text-[#09323d] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`px-3 py-1.5 rounded-[4px] text-xs font-semibold border cursor-pointer ${
              filter === f.id
                ? 'bg-[#0f4c5c] border-[#0f4c5c] text-white'
                : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {loading && tickets.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
          Loading stored tickets...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-12 text-center space-y-3">
          <Ticket className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-[#09323d]">
            No tickets found in store
          </p>
          <p className="text-xs text-slate-500">
            Book a ticket first to see it saved here for re-printing, charting,
            and inspection.
          </p>
          <button
            type="button"
            onClick={onBookNew}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-[4px] bg-[#ea5e13] text-white text-xs font-semibold cursor-pointer"
          >
            Book New Ticket
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((t) => {
            const allot0 = t.allotment?.[0];
            const isPendingChart =
              t.ticket_type === 'RESERVED' &&
              t.chart_state === 'CHART_PENDING' &&
              t.state !== 'CANCELLED';
            const isUpgraded =
              t.ticket_type === 'RESERVED' &&
              allot0?.bookingStatus &&
              allot0?.currentStatus &&
              allot0.bookingStatus !== allot0.currentStatus;

            return (
              <div
                key={t.id}
                className="rounded-lg border border-slate-200 bg-white p-5 flex flex-col justify-between gap-4 hover:border-[#0f4c5c]/50 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="tabular-nums text-sm font-bold text-[#0f4c5c]">
                        {t.id}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-[10.5px] font-bold text-slate-700">
                        {t.print_mode} · {t.ticket_type}
                      </span>
                    </div>

                    <span
                      className={`px-2.5 py-0.5 rounded text-[10.5px] font-bold ${
                        t.state === 'CANCELLED'
                          ? 'bg-red-100 text-red-700'
                          : t.state === 'CHECKED_IN' ||
                            t.state === 'PARTIAL_CHECKIN'
                          ? 'bg-emerald-100 text-emerald-800'
                          : isPendingChart
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {isPendingChart ? 'CHART PENDING' : t.state}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-base font-bold text-[#09323d]">
                      {t.from_code} → {t.to_code}
                      {t.train_number ? ` · ${t.train_number}` : ''}
                    </p>
                    <p className="tabular-nums text-sm font-bold text-[#ea5e13]">
                      ₹{Number(t.total_fare).toFixed(2)}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 bg-[#f8fbfb] rounded p-2.5 border border-slate-100">
                    <div>
                      <span className="text-[10px] text-slate-400 block">
                        PNR / UTS NO.
                      </span>
                      <strong className="tabular-nums text-[#09323d]">
                        {t.pnr}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block">
                        CLASS / DATE
                      </span>
                      <strong className="tabular-nums text-[#09323d]">
                        {t.travel_class} · {t.journey_date}
                      </strong>
                    </div>
                    {t.ticket_type === 'RESERVED' && allot0 && (
                      <div className="col-span-2 flex items-center gap-1.5 pt-1 border-t border-slate-200/70">
                        {isPendingChart ? (
                          <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        )}
                        <span className="text-[11px] font-semibold text-[#09323d]">
                          {isUpgraded
                            ? `${allot0.bookingStatus} → ${allot0.currentStatus}`
                            : allot0.currentStatus}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onOpenTicket(t.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[4px] bg-[#0f4c5c] hover:bg-[#09323d] text-white text-xs font-semibold cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Open Ticket / PDF
                  </button>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {isPendingChart && (
                      <button
                        type="button"
                        disabled={busyId === t.id}
                        onClick={() => handleChartConfirm(t.id, 'CONFIRM')}
                        className="inline-flex items-center gap-1 px-2.5 py-2 rounded-[4px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-semibold cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" />
                        Chart → CNF
                      </button>
                    )}

                    {t.ticket_type !== 'SEASON' && t.state !== 'CANCELLED' && (
                      <button
                        type="button"
                        disabled={busyId === t.id}
                        onClick={() => handleRevoke(t.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-2 rounded-[4px] border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-50 text-red-700 text-[11px] font-semibold cursor-pointer"
                      >
                        <Ban className="w-3 h-3" />
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
