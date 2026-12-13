import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Server,
  RefreshCw,
  KeyRound,
  Search,
  Ban,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Clock,
} from 'lucide-react';
import { TRAINS } from '../data/railwayData.js';

const STATE_BADGES = {
  ISSUED: 'bg-slate-100 text-slate-700',
  PARTIAL_CHECKIN: 'bg-teal-50 text-[#0f4c5c] border border-[#0f4c5c]/30',
  CHECKED_IN: 'bg-emerald-100 text-emerald-800',
  CANCELLED: 'bg-red-100 text-red-700',
  IMPERSONATION: 'bg-red-100 text-red-700',
  CONFLICT: 'bg-amber-100 text-amber-800',
};

const VERDICT_BADGES = {
  VALID: 'bg-emerald-100 text-emerald-800',
  WAITLIST: 'bg-amber-100 text-amber-800',
  WL_DENIED: 'bg-red-100 text-red-700',
  DUPLICATE: 'bg-amber-100 text-amber-800',
  WRONG_TRAIN: 'bg-red-100 text-red-700',
  CANCELLED: 'bg-red-100 text-red-700',
  EXPIRED: 'bg-red-100 text-red-700',
  NOT_YET_VALID: 'bg-red-100 text-red-700',
  IMPERSONATION: 'bg-red-100 text-red-700',
  TAMPERED: 'bg-red-100 text-red-700',
};

function fmtTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

export default function CentralPage() {
  const [audit, setAudit] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('tickets');
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [delayTrain, setDelayTrain] = useState(TRAINS[0]?.number || '12728');
  const [savingDelay, setSavingDelay] = useState(false);

  const loadAudit = useCallback(async () => {
    try {
      setError('');
      const res = await fetch('/api/central/audit');
      if (!res.ok) throw new Error(`Audit API error HTTP ${res.status}`);
      const data = await res.json();
      setAudit(data);
    } catch (err) {
      setError(err.message || 'Could not reach Central Security Server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAudit();
  }, [loadAudit]);

  useEffect(() => {
    if (!autoRefresh) return undefined;
    const timer = setInterval(loadAudit, 4000);
    return () => clearInterval(timer);
  }, [autoRefresh, loadAudit]);

  const handleRevoke = async (ticketId) => {
    const res = await fetch('/api/tickets/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticketId }),
    });
    if (res.ok) {
      await loadAudit();
    }
  };

  const handleChartPrepare = async (ticketId, outcome = 'CONFIRM') => {
    const res = await fetch('/api/tickets/chart-prepare', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticketId, outcome }),
    });
    if (res.ok) {
      await loadAudit();
    }
  };

  const handleSetTrainDelay = async (delayMinutes) => {
    try {
      setSavingDelay(true);
      const res = await fetch('/api/trains/delay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trainNumber: delayTrain, delayMinutes }),
      });
      if (res.ok) {
        await loadAudit();
      }
    } finally {
      setSavingDelay(false);
    }
  };

  const tickets = (audit?.tickets || []).filter((t) => {
    const q = search.trim().toUpperCase();
    const matchesSearch =
      !q ||
      t.id.toUpperCase().includes(q) ||
      t.pnr.toUpperCase().includes(q) ||
      (t.train_number || '').toUpperCase().includes(q);
    const matchesState = stateFilter === 'ALL' || t.state === stateFilter;
    return matchesSearch && matchesState;
  });

  const events = (audit?.events || []).filter((e) => {
    const q = search.trim().toUpperCase();
    return (
      !q ||
      e.ticket_id.toUpperCase().includes(q) ||
      e.tte_id.toUpperCase().includes(q) ||
      e.verdict.toUpperCase().includes(q)
    );
  });

  const stats = audit?.stats || {
    totalIssued: 0,
    checkedIn: 0,
    cancelled: 0,
    conflicts: 0,
    fraudOrBlockedScans: 0,
    offlineSyncedScans: 0,
  };

  return (
    <main className="min-h-screen bg-white">
      {/* Phase 3 Title Header */}
      <section className="w-full px-6 sm:px-10 lg:px-14 py-10 sm:py-12 bg-[#f8fbfb] border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="space-y-4 max-w-3xl">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#0f4c5c] hover:text-[#ea5e13] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Overview
            </Link>

            <div className="space-y-2.5">
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#09323d]">
                Central Railway{' '}
                <span className="text-[#ea5e13]">Audit &amp; Registry Hub</span>
              </h1>
              <p className="text-base text-slate-600 leading-relaxed">
                Live CRIS core telemetry — monitor issued tickets, per-passenger
                TTE boarding status, offline sync batches, and blocked forgery
                attempts in real time.
              </p>
            </div>
          </div>

          <div className="flex flex-col md:items-end gap-4 shrink-0">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-[4px] bg-[#e6f3f2] text-[#0f4c5c] text-xs font-semibold tracking-wider uppercase">
              <Server className="w-3.5 h-3.5" />
              Phase 03 · Central Audit Hub
            </span>

            <Link to="/" className="inline-flex items-center focus:outline-none">
              <img
                src="/tktguard-logo.png"
                alt="TktGuard"
                className="h-10 sm:h-11 w-auto object-contain select-none"
              />
            </Link>
          </div>
        </div>
      </section>

      <section className="w-full px-6 sm:px-10 lg:px-14 py-10 sm:py-12">
        <div className="max-w-7xl mx-auto space-y-8">
          {/* Key Registry & Live Refresh Controls */}
          <div className="rounded-lg border border-slate-200 bg-[#f8fbfb] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-[#09323d]">
                <KeyRound className="w-4 h-4 text-[#0f4c5c]" />
                {audit?.keyInfo?.keyId || 'CRIS-KEY-2026-01'} (
                {audit?.keyInfo?.algorithm || 'Ed25519'})
              </span>
              {audit?.keyInfo?.publicKeyHex && (
                <code className="font-mono text-[11px] bg-white border border-slate-200 px-2.5 py-1 rounded text-slate-600">
                  PUB: {audit.keyInfo.publicKeyHex.slice(0, 16)}…
                </code>
              )}
            </div>

            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoRefresh}
                  onChange={(e) => setAutoRefresh(e.target.checked)}
                  className="accent-[#0f4c5c]"
                />
                Live Auto-Refresh (4s)
              </label>

              <button
                type="button"
                onClick={loadAudit}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[4px] bg-[#0f4c5c] hover:bg-[#09323d] text-white text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh
              </button>
            </div>
          </div>

          {error && (
            <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded p-3">
              {error}
            </p>
          )}

          {/* 6 KPI Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {[
              { label: 'Tickets Issued', value: stats.totalIssued, cls: 'text-[#09323d]' },
              { label: 'Boarded / Partial', value: stats.checkedIn, cls: 'text-emerald-700' },
              { label: 'Cancelled (CRL)', value: stats.cancelled, cls: 'text-red-600' },
              { label: 'Blocked / Fraud', value: stats.fraudOrBlockedScans, cls: 'text-[#ea5e13]' },
              { label: 'Coach Conflicts', value: stats.conflicts, cls: 'text-amber-600' },
              { label: 'Offline Syncs', value: stats.offlineSyncedScans, cls: 'text-[#0f4c5c]' },
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-lg border border-slate-200 bg-white p-4 space-y-1"
              >
                <p className="text-xs font-semibold text-slate-500">
                  {card.label}
                </p>
                <p className={`text-2xl font-bold tabular-nums ${card.cls}`}>
                  {loading ? '—' : card.value}
                </p>
              </div>
            ))}
          </div>

          {/* NTES Live Train Delay Extension Bar */}
          <div className="rounded-lg border border-slate-200 bg-[#f8fbfb] px-4 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              <Clock className="w-4 h-4 text-[#0f4c5c] shrink-0" />
              <div>
                <span className="font-bold text-[#09323d]">
                  NTES Train Delay Control
                </span>
                <span className="text-slate-500 ml-2 hidden sm:inline">
                  Extends ticket validity only for delayed trains (synced to TTE HHT offline cache)
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={delayTrain}
                onChange={(e) => setDelayTrain(e.target.value)}
                className="rounded-[4px] border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-[#09323d] focus:outline-none focus:border-[#0f4c5c] cursor-pointer"
              >
                {TRAINS.map((t) => {
                  const dMins = audit?.trainDelays?.[t.number]?.delayMinutes || 0;
                  return (
                    <option key={t.number} value={t.number}>
                      {t.number} ({dMins > 0 ? `+${dMins}m late` : 'On Time'})
                    </option>
                  );
                })}
              </select>

              {[
                { mins: 0, label: 'On Time' },
                { mins: 120, label: '+2h Late' },
                { mins: 240, label: '+4h Late' },
              ].map((opt) => {
                const activeDelay =
                  (audit?.trainDelays?.[delayTrain]?.delayMinutes || 0) === opt.mins;
                return (
                  <button
                    key={opt.mins}
                    type="button"
                    disabled={savingDelay}
                    onClick={() => handleSetTrainDelay(opt.mins)}
                    className={`px-3 py-1.5 rounded-[4px] text-xs font-semibold border cursor-pointer ${
                      activeDelay
                        ? opt.mins === 0
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-[#ea5e13] border-[#ea5e13] text-white'
                        : 'bg-white border-slate-300 text-[#09323d] hover:border-[#0f4c5c]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Search, Filter & Tab Switcher */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="inline-flex rounded-[4px] border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => setTab('tickets')}
                className={`px-4 py-2 rounded-[3px] text-xs font-bold cursor-pointer ${
                  tab === 'tickets'
                    ? 'bg-[#0f4c5c] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Issued Tickets ({tickets.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('events')}
                className={`px-4 py-2 rounded-[3px] text-xs font-bold cursor-pointer ${
                  tab === 'events'
                    ? 'bg-[#ea5e13] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                TTE Scan &amp; Fraud Logs ({events.length})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ID, PNR, Train, TTE..."
                  className="rounded-[4px] border border-slate-300 bg-white pl-9 pr-3.5 py-2 text-xs font-medium text-[#09323d] focus:outline-none focus:border-[#0f4c5c]"
                />
              </div>

              {tab === 'tickets' && (
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'ALL',
                    'ISSUED',
                    'PARTIAL_CHECKIN',
                    'CHECKED_IN',
                    'CANCELLED',
                    'CONFLICT',
                  ].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStateFilter(st)}
                      className={`px-2.5 py-1.5 rounded-[4px] text-[11px] font-semibold border cursor-pointer ${
                        stateFilter === st
                          ? 'bg-[#09323d] border-[#09323d] text-white'
                          : 'bg-white border-slate-200 text-slate-600'
                      }`}
                    >
                      {st === 'PARTIAL_CHECKIN' ? 'PARTIAL' : st}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* ==================== TAB 1: ISSUED TICKETS REGISTRY ==================== */}
          {tab === 'tickets' && (
            <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                    <th className="py-3 px-4">Ticket ID</th>
                    <th className="py-3 px-4">PNR / Ref</th>
                    <th className="py-3 px-4">Type &amp; Route</th>
                    <th className="py-3 px-4">Train</th>
                    <th className="py-3 px-4">Attendance</th>
                    <th className="py-3 px-4">Last Checked By</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tickets.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-12 text-center text-slate-400"
                      >
                        No tickets recorded yet. Issue a ticket in Phase 1 to
                        see it here.
                      </td>
                    </tr>
                  ) : (
                    tickets.map((t) => {
                      const paxTotal = t.passengers?.length || 1;
                      const boarded =
                        t.ticket_type === 'RESERVED' && paxTotal > 1
                          ? Object.keys(t.paxCheckins || {}).length
                          : t.state === 'CHECKED_IN' || t.state === 'CONFLICT'
                          ? paxTotal
                          : 0;
                      return (
                        <tr key={t.id} className="hover:bg-slate-50/60">
                          <td className="py-3.5 px-4 font-mono font-bold">
                            <Link
                              to={`/issue?ticketId=${t.id}`}
                              className="text-[#0f4c5c] hover:text-[#ea5e13] underline underline-offset-2"
                              title="Open full ticket & PDF"
                            >
                              {t.id}
                            </Link>
                          </td>
                          <td className="py-3.5 px-4 tabular-nums font-semibold text-[#09323d]">
                            {t.pnr}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="font-bold text-[#09323d]">
                              {t.from_code} → {t.to_code}
                            </span>
                            <span className="block text-[11px] text-slate-500">
                              {t.ticket_type} · {t.travel_class} · ₹{t.total_fare}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 tabular-nums font-semibold">
                            {t.train_number || 'UTS'}
                          </td>
                          <td className="py-3.5 px-4 tabular-nums font-semibold">
                            {t.ticket_type === 'RESERVED'
                              ? `${boarded}/${paxTotal} Pax`
                              : boarded > 0
                              ? 'Boarded'
                              : 'Pending'}
                          </td>
                          <td className="py-3.5 px-4">
                            {t.checked_in_by ? (
                              <div>
                                <span className="font-semibold text-[#09323d]">
                                  {t.checked_in_by} ({t.checked_in_coach})
                                </span>
                                <span className="block text-[10.5px] text-slate-400">
                                  {fmtTime(t.checked_in_at)}
                                </span>
                              </div>
                            ) : (
                              <span className="text-slate-400">Not scanned</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-bold ${
                                STATE_BADGES[t.state] || STATE_BADGES.ISSUED
                              }`}
                            >
                              {t.state}
                            </span>
                            {t.ticket_type === 'RESERVED' &&
                              t.chart_state === 'CHART_PENDING' &&
                              t.state !== 'CANCELLED' && (
                                <span className="block mt-1 text-[10px] font-bold text-amber-700">
                                  {t.allotment?.[0]?.currentStatus || t.booking_status} · Chart Pending
                                </span>
                              )}
                            {t.ticket_type === 'RESERVED' &&
                              t.chart_state === 'CHARTED' &&
                              t.allotment?.[0]?.bookingStatus !==
                                t.allotment?.[0]?.currentStatus && (
                                <span className="block mt-1 text-[10px] font-bold text-emerald-700">
                                  {t.allotment[0].bookingStatus} → {t.allotment[0].currentStatus}
                                </span>
                              )}
                          </td>
                          <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                            {t.ticket_type === 'RESERVED' &&
                              t.chart_state === 'CHART_PENDING' &&
                              t.state !== 'CANCELLED' && (
                                <button
                                  type="button"
                                  onClick={() => handleChartPrepare(t.id, 'CONFIRM')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-semibold cursor-pointer"
                                >
                                  Chart → CNF
                                </button>
                              )}
                            {t.ticket_type !== 'SEASON' &&
                            t.state !== 'CANCELLED' ? (
                              <button
                                type="button"
                                onClick={() => handleRevoke(t.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-[11px] font-semibold cursor-pointer"
                              >
                                <Ban className="w-3 h-3" />
                                Revoke
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-400">
                                —
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* ==================== TAB 2: LIVE TTE SCAN & FRAUD AUDIT LOG ==================== */}
          {tab === 'events' && (
            <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                    <th className="py-3 px-4">Scanned At</th>
                    <th className="py-3 px-4">Ticket ID</th>
                    <th className="py-3 px-4">TTE &amp; Coach</th>
                    <th className="py-3 px-4">Mode</th>
                    <th className="py-3 px-4">Verdict</th>
                    <th className="py-3 px-4">Audit Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {events.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-12 text-center text-slate-400"
                      >
                        No verification scans logged yet. Scan a ticket in Phase
                        2 to see live logs here.
                      </td>
                    </tr>
                  ) : (
                    events.map((ev) => (
                      <tr key={ev.id} className="hover:bg-slate-50/60">
                        <td className="py-3 px-4 tabular-nums text-slate-600 whitespace-nowrap">
                          {fmtTime(ev.scanned_at)}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-[#09323d]">
                          {ev.ticket_id}
                        </td>
                        <td className="py-3 px-4 font-semibold">
                          {ev.tte_id} · Coach {ev.coach}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded text-[10.5px] font-semibold ${
                              ev.mode === 'OFFLINE_SYNC'
                                ? 'bg-[#fdf0ea] text-[#ea5e13]'
                                : 'bg-[#e6f3f2] text-[#0f4c5c]'
                            }`}
                          >
                            {ev.mode}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-bold ${
                              VERDICT_BADGES[ev.verdict] ||
                              'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {ev.verdict === 'VALID' ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : ev.verdict === 'DUPLICATE' ? (
                              <AlertTriangle className="w-3 h-3" />
                            ) : (
                              <ShieldAlert className="w-3 h-3" />
                            )}
                            {ev.verdict}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-600">
                          {ev.notes}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
