import { useState } from 'react';
import {
  ShieldCheck,
  ChevronDown,
  Wifi,
  WifiOff,
  ArrowRight,
  UserCheck,
} from 'lucide-react';
import { TRAINS } from '../../data/railwayData.js';

const PRESET_TTES = [
  {
    tteId: 'TTE-104',
    name: 'Ramesh Sharma',
    role: 'Senior TTE · Reserved',
    trainNumber: '12728',
    coach: 'B4',
  },
  {
    tteId: 'TTE-208',
    name: 'Priya Nair',
    role: 'TTE · Relief Shift / Coach S4',
    trainNumber: '12728',
    coach: 'S4',
  },
  {
    tteId: 'TC-SQD-12',
    name: 'Vikram Rao',
    role: 'Station / General Squad',
    trainNumber: 'ALL',
    coach: 'GEN',
  },
];

const COACHES = ['B4', 'B2', 'A2', 'H1', 'S4', 'C2', 'GEN', 'PLATFORM'];

export default function TteLoginPanel({ onLogin, loading, error }) {
  const [tteId, setTteId] = useState('TTE-104');
  const [name, setName] = useState('Ramesh Sharma');
  const [trainNumber, setTrainNumber] = useState('12728');
  const [coach, setCoach] = useState('B4');
  const [startOffline, setStartOffline] = useState(false);

  const selectPreset = (p) => {
    setTteId(p.tteId);
    setName(p.name);
    setTrainNumber(p.trainNumber);
    setCoach(p.coach);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onLogin({
      tteId: tteId.trim().toUpperCase() || 'TTE-104',
      name: name.trim() || 'On-Duty TTE',
      trainNumber,
      coach,
      startOffline,
    });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        {/* Card Header */}
        <div className="px-6 py-4 bg-[#09323d] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-[#ea5e13]" />
            <span className="text-sm font-bold tracking-wide">
              HHT Duty Login · Indian Railways TTE Terminal
            </span>
          </div>
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded bg-white/10 text-teal-100">
            CRIS HHT SIMULATOR
          </span>
        </div>

        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-7">
          {/* Quick Officer Presets (Helps Demo TTE-1 vs TTE-2 Conflict) */}
          <div className="space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Quick Officer Profile (or Customize Below)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {PRESET_TTES.map((p) => {
                const active = tteId === p.tteId && coach === p.coach;
                return (
                  <button
                    key={p.tteId}
                    type="button"
                    onClick={() => selectPreset(p)}
                    className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#0f4c5c] bg-[#f4faf9]'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#0f4c5c]">
                        {p.tteId}
                      </span>
                      <UserCheck
                        className={`w-3.5 h-3.5 ${
                          active ? 'text-[#ea5e13]' : 'text-slate-300'
                        }`}
                      />
                    </div>
                    <p className="text-sm font-bold text-[#09323d] mt-1">
                      {p.name}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {p.role}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Duty Credentials */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-600">
                TTE Staff ID
              </label>
              <input
                type="text"
                value={tteId}
                onChange={(e) => setTteId(e.target.value)}
                required
                className="w-full rounded-[4px] border border-slate-300 px-3.5 py-2.5 text-sm font-semibold text-[#09323d] focus:outline-none focus:border-[#0f4c5c]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-600">
                Officer Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-[4px] border border-slate-300 px-3.5 py-2.5 text-sm font-medium text-[#09323d] focus:outline-none focus:border-[#0f4c5c]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-600">
                Duty Train / Squad Scope
              </label>
              <div className="relative">
                <select
                  value={trainNumber}
                  onChange={(e) => setTrainNumber(e.target.value)}
                  className="w-full appearance-none rounded-[4px] border border-slate-300 bg-white pl-3.5 pr-10 py-2.5 text-sm font-semibold text-[#09323d] focus:outline-none focus:border-[#0f4c5c] cursor-pointer"
                >
                  <option value="ALL">All Trains · Station / General Squad</option>
                  {TRAINS.map((t) => (
                    <option key={t.number} value={t.number}>
                      {t.number} — {t.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-600">
                Assigned Coach / Checkpoint
              </label>
              <div className="relative">
                <select
                  value={coach}
                  onChange={(e) => setCoach(e.target.value)}
                  className="w-full appearance-none rounded-[4px] border border-slate-300 bg-white pl-3.5 pr-10 py-2.5 text-sm font-semibold text-[#09323d] focus:outline-none focus:border-[#0f4c5c] cursor-pointer"
                >
                  {COACHES.map((c) => (
                    <option key={c} value={c}>
                      Coach / Zone: {c}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              </div>
            </div>
          </div>

          {/* Initial Connectivity Mode */}
          <div className="rounded-lg border border-slate-200 bg-[#f8fbfb] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-[#09323d]">
                Initial HHT Connectivity
              </p>
              <p className="text-xs text-slate-600">
                Online login syncs the Ed25519 Public Key, active manifest, and
                cancelled ticket list into local IndexedDB.
              </p>
            </div>

            <div className="inline-flex rounded-[4px] border border-slate-300 bg-white p-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setStartOffline(false)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] text-xs font-semibold cursor-pointer ${
                  !startOffline
                    ? 'bg-[#0f4c5c] text-white'
                    : 'text-slate-600'
                }`}
              >
                <Wifi className="w-3.5 h-3.5" />
                Online Sync
              </button>
              <button
                type="button"
                onClick={() => setStartOffline(true)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] text-xs font-semibold cursor-pointer ${
                  startOffline
                    ? 'bg-[#ea5e13] text-white'
                    : 'text-slate-600'
                }`}
              >
                <WifiOff className="w-3.5 h-3.5" />
                Offline Cache
              </button>
            </div>
          </div>

          {error && (
            <p className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded p-3">
              {error}
            </p>
          )}

          <div className="flex justify-end pt-2 border-t border-slate-100">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-[4px] bg-[#ea5e13] hover:bg-[#cf510e] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {loading ? 'Syncing HHT & Signing Key...' : 'Start TTE Duty'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
