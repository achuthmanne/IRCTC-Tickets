import { useState } from 'react';
import {
  ShieldCheck,
  ChevronDown,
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
    role: 'Relief TTE · Coach S4',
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
    });
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="px-4 sm:px-6 py-3.5 bg-[#09323d] text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-4 h-4 text-[#ea5e13] shrink-0" />
            <span className="text-xs sm:text-sm font-bold truncate">
              HHT Duty Login
            </span>
          </div>
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-white/10 text-teal-100 shrink-0">
            TTE TERMINAL
          </span>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-7 space-y-5 sm:space-y-6">
          {/* Quick Officer Presets */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Quick Officer Profile
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {PRESET_TTES.map((p) => {
                const active = tteId === p.tteId && coach === p.coach;
                return (
                  <button
                    key={p.tteId}
                    type="button"
                    onClick={() => selectPreset(p)}
                    className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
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
                    <p className="text-sm font-bold text-[#09323d] mt-0.5">
                      {p.name}
                    </p>
                    <p className="text-[11px] text-slate-500">{p.role}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Duty Credentials */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-600">
                TTE Staff ID
              </label>
              <input
                type="text"
                value={tteId}
                onChange={(e) => setTteId(e.target.value)}
                required
                className="w-full rounded-[4px] border border-slate-300 px-3 py-2.5 text-sm font-semibold text-[#09323d] focus:outline-none focus:border-[#0f4c5c]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-600">
                Officer Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-[4px] border border-slate-300 px-3 py-2.5 text-sm font-medium text-[#09323d] focus:outline-none focus:border-[#0f4c5c]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-600">
                Duty Train
              </label>
              <div className="relative">
                <select
                  value={trainNumber}
                  onChange={(e) => setTrainNumber(e.target.value)}
                  className="w-full appearance-none rounded-[4px] border border-slate-300 bg-white pl-3 pr-9 py-2.5 text-sm font-semibold text-[#09323d] focus:outline-none focus:border-[#0f4c5c] cursor-pointer"
                >
                  <option value="ALL">All Trains · Station Squad</option>
                  {TRAINS.map((t) => (
                    <option key={t.number} value={t.number}>
                      {t.number} — {t.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-600">
                Assigned Coach
              </label>
              <div className="relative">
                <select
                  value={coach}
                  onChange={(e) => setCoach(e.target.value)}
                  className="w-full appearance-none rounded-[4px] border border-slate-300 bg-white pl-3 pr-9 py-2.5 text-sm font-semibold text-[#09323d] focus:outline-none focus:border-[#0f4c5c] cursor-pointer"
                >
                  {COACHES.map((c) => (
                    <option key={c} value={c}>
                      Coach / Zone: {c}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              </div>
            </div>
          </div>

          {error && (
            <p className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded p-3">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto sm:ml-auto flex items-center justify-center gap-2 px-6 py-3.5 rounded-[4px] bg-[#ea5e13] hover:bg-[#cf510e] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {loading ? 'Syncing HHT & Signing Key...' : 'Start TTE Duty'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
