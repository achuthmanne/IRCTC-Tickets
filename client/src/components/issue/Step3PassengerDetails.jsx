import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Plus,
  Trash2,
  Minus,
} from 'lucide-react';
import { getIrctcConvenienceFee } from '../../data/railwayData.js';

const BERTH_PREFS = [
  { code: 'NP', label: 'No Preference' },
  { code: 'LB', label: 'Lower Berth' },
  { code: 'MB', label: 'Middle Berth' },
  { code: 'UB', label: 'Upper Berth' },
  { code: 'SL', label: 'Side Lower' },
  { code: 'SU', label: 'Side Upper' },
];

const SEASON_ID_SPECS = {
  'Aadhaar Card': {
    label: 'Last 4 Digits',
    placeholder: '4821',
    digitsOnly: true,
    hint: 'Enter last 4 digits of 12-digit Aadhaar',
  },
  'PAN Card': {
    label: 'Last 4 Characters',
    placeholder: '234F',
    digitsOnly: false,
    hint: 'Enter last 4 characters of PAN (e.g. 234F)',
  },
  'Voter ID': {
    label: 'Last 4 Characters',
    placeholder: '4567',
    digitsOnly: false,
    hint: 'Enter last 4 characters of EPIC number',
  },
  'Driving Licence': {
    label: 'Last 4 Digits',
    placeholder: '2345',
    digitsOnly: true,
    hint: 'Enter last 4 digits of Driving Licence',
  },
  Passport: {
    label: 'Last 4 Digits',
    placeholder: '8912',
    digitsOnly: true,
    hint: 'Enter last 4 digits of Passport number',
  },
};

const SEASON_ID_TYPES = Object.keys(SEASON_ID_SPECS);
const LINKED_IRCTC_AADHAAR = { idType: 'Aadhaar Card', idLast4: '4821' };

export default function Step3PassengerDetails({
  booking,
  setBooking,
  onBack,
  onNext,
}) {
  const {
    ticketType,
    printMode,
    unitFare,
    passengers,
    adults,
    children,
  } = booking;

  const isReserved = ticketType === 'RESERVED';
  const isOnlineErs = isReserved && printMode === 'ERS';
  const isSeason = ticketType === 'SEASON';
  const isUtsCounter = ticketType === 'GENERAL' || ticketType === 'PLATFORM';

  const updatePassenger = (idx, field, value) => {
    setBooking((prev) => ({
      ...prev,
      passengers: prev.passengers.map((p, i) =>
        i === idx ? { ...p, [field]: value } : p
      ),
    }));
  };

  const addPassenger = () => {
    if (passengers.length >= 4) return;
    setBooking((prev) => ({
      ...prev,
      passengers: [
        ...prev.passengers,
        { name: '', age: '26', gender: 'M', berthPref: 'NP' },
      ],
    }));
  };

  const removePassenger = (idx) => {
    if (passengers.length <= 1) return;
    setBooking((prev) => ({
      ...prev,
      passengers: prev.passengers.filter((_, i) => i !== idx),
    }));
  };

  const ersConvFee = getIrctcConvenienceFee(booking.travelClass);
  const ersInsurance = 0.45;
  const totalFare = isReserved
    ? Number(
        (
          unitFare * passengers.length +
          (isOnlineErs ? ersConvFee + ersInsurance : 0)
        ).toFixed(2)
      )
    : isSeason
    ? unitFare
    : ticketType === 'PLATFORM'
    ? 10 * (adults + children)
    : Math.round(unitFare * adults + unitFare * 0.5 * children);

  const activeIdType = booking.idType || 'Aadhaar Card';
  const activeIdSpec = SEASON_ID_SPECS[activeIdType] || SEASON_ID_SPECS['Aadhaar Card'];
  const isSeasonOnline = (booking.seasonChannel || 'ONLINE') === 'ONLINE';

  const passengersValid = isUtsCounter
    ? adults >= 1
    : isSeason
    ? passengers[0]?.name.trim().length >= 2 &&
      Number(passengers[0]?.age) >= 5 &&
      (isSeasonOnline || (booking.idLast4 || '').trim().length === 4)
    : passengers.every(
        (p) =>
          p.name.trim().length >= 2 &&
          Number(p.age) >= 1 &&
          Number(p.age) <= 120
      );

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h2 className="text-2xl font-bold text-[#09323d]">
          Step 3 · {isUtsCounter ? 'Passenger Count' : 'Passenger Details'}
        </h2>
        <p className="text-sm text-slate-600">
          {isReserved &&
            'Enter passenger details — name, age, and gender are cryptographically signed inside the ticket QR.'}
          {isSeason &&
            'Enter commuter pass holder details for your Monthly / Quarterly Season Ticket.'}
          {isUtsCounter &&
            'Select number of passengers for your unreserved / platform slip.'}
        </p>
      </div>

      {/* ==================== RESERVED / SEASON PASSENGER FORM ==================== */}
      {(isReserved || isSeason) && (
        <div className="space-y-4">
          {(isSeason ? [passengers[0]] : passengers).map((p, idx) => (
            <div
              key={idx}
              className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#0f4c5c]">
                  {isSeason
                    ? 'Pass Holder Details'
                    : `Passenger ${idx + 1}${idx === 0 ? ' (Primary)' : ''}`}
                </span>
                {isReserved && passengers.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removePassenger(idx)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-5 space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-600">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={p.name}
                    onChange={(e) =>
                      updatePassenger(idx, 'name', e.target.value)
                    }
                    placeholder="e.g. Kiran Kumar Reddy"
                    className="w-full rounded-[4px] border border-slate-300 px-3.5 py-2.5 text-sm font-medium text-[#09323d] focus:outline-none focus:border-[#0f4c5c]"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-600">
                    Age
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={p.age}
                    onChange={(e) =>
                      updatePassenger(idx, 'age', e.target.value)
                    }
                    className="w-full rounded-[4px] border border-slate-300 px-3.5 py-2.5 text-sm tabular-nums font-semibold text-[#09323d] focus:outline-none focus:border-[#0f4c5c]"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <label className="block text-xs font-semibold text-slate-600">
                    Gender
                  </label>
                  <div className="relative">
                    <select
                      value={p.gender}
                      onChange={(e) =>
                        updatePassenger(idx, 'gender', e.target.value)
                      }
                      className="w-full appearance-none rounded-[4px] border border-slate-300 bg-white pl-3.5 pr-9 py-2.5 text-sm font-semibold text-[#09323d] focus:outline-none focus:border-[#0f4c5c] cursor-pointer"
                    >
                      <option value="M">Male</option>
                      <option value="F">Female</option>
                      <option value="T">Other</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  </div>
                </div>

                {isReserved && (
                  <div className="sm:col-span-3 space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-600">
                      Berth Preference
                    </label>
                    <div className="relative">
                      <select
                        value={p.berthPref}
                        onChange={(e) =>
                          updatePassenger(idx, 'berthPref', e.target.value)
                        }
                        className="w-full appearance-none rounded-[4px] border border-slate-300 bg-white pl-3.5 pr-9 py-2.5 text-sm font-semibold text-[#09323d] focus:outline-none focus:border-[#0f4c5c] cursor-pointer"
                      >
                        {BERTH_PREFS.map((b) => (
                          <option key={b.code} value={b.code}>
                            {b.label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    </div>
                  </div>
                )}
              </div>

              {isSeason && (
                <div className="pt-4 border-t border-slate-100 space-y-4">
                  {/* Season Pass Booking Channel: Online Auto-Fetch vs Counter Manual Entry */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <span className="text-xs font-bold text-[#09323d] block">
                        Identity Verification Mode (MST / QST)
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {isSeasonOnline
                          ? 'Online booking automatically fetches Aadhaar from linked IRCTC / UTS profile.'
                          : 'Station counter clerk asks commuter for original Govt ID proof and enters last 4 digits.'}
                      </span>
                    </div>

                    <div className="inline-flex rounded-[4px] border border-slate-300 bg-white p-0.5 shrink-0">
                      {[
                        { id: 'ONLINE', label: 'Online (IRCTC Linked)' },
                        { id: 'COUNTER', label: 'Station Counter' },
                      ].map((ch) => (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() =>
                            setBooking((prev) => ({
                              ...prev,
                              seasonChannel: ch.id,
                              ...(ch.id === 'ONLINE'
                                ? LINKED_IRCTC_AADHAAR
                                : { idLast4: '' }),
                            }))
                          }
                          className={`px-3 py-1.5 rounded-[3px] text-xs font-semibold cursor-pointer ${
                            (booking.seasonChannel || 'ONLINE') === ch.id
                              ? 'bg-[#0f4c5c] text-white'
                              : 'text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {ch.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {isSeasonOnline ? (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#09323d]">
                        Auto-Fetched Govt ID:{' '}
                        <strong className="text-[#0f4c5c] tabular-nums">
                          Aadhaar Card · **** {LINKED_IRCTC_AADHAAR.idLast4}
                        </strong>
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10.5px] font-bold">
                        IRCTC Aadhaar Linked
                      </span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
                      <div className="sm:col-span-5 space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600">
                          Commuter Govt ID Proof
                        </label>
                        <div className="relative">
                          <select
                            value={activeIdType}
                            onChange={(e) => {
                              const nextType = e.target.value;
                              const nextSpec = SEASON_ID_SPECS[nextType];
                              setBooking((prev) => ({
                                ...prev,
                                idType: nextType,
                                idLast4: nextSpec?.digitsOnly
                                  ? (prev.idLast4 || '').replace(/\D/g, '').slice(0, 4)
                                  : prev.idLast4 || '',
                              }));
                            }}
                            className="w-full appearance-none rounded-[4px] border border-slate-300 bg-white pl-3.5 pr-9 py-2.5 text-sm font-semibold text-[#09323d] focus:outline-none focus:border-[#0f4c5c] cursor-pointer"
                          >
                            {SEASON_ID_TYPES.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                        </div>
                      </div>

                      <div className="sm:col-span-4 space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600">
                          {activeIdType} · {activeIdSpec.label}
                        </label>
                        <input
                          type="text"
                          inputMode={activeIdSpec.digitsOnly ? 'numeric' : 'text'}
                          maxLength={4}
                          value={booking.idLast4 || ''}
                          onChange={(e) => {
                            const cleaned = activeIdSpec.digitsOnly
                              ? e.target.value.replace(/\D/g, '')
                              : e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
                            setBooking((prev) => ({
                              ...prev,
                              idLast4: cleaned.slice(0, 4),
                            }));
                          }}
                          placeholder={activeIdSpec.placeholder}
                          className="w-full rounded-[4px] border border-slate-300 px-3.5 py-2.5 text-sm tabular-nums font-bold tracking-widest uppercase text-[#09323d] focus:outline-none focus:border-[#0f4c5c]"
                        />
                      </div>

                      <div className="sm:col-span-3 text-[11px] text-slate-500 pb-1">
                        {activeIdSpec.hint}. Zero full ID leaked.
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          {isReserved && passengers.length < 4 && (
            <button
              type="button"
              onClick={addPassenger}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[4px] border border-dashed border-[#0f4c5c]/50 text-sm font-semibold text-[#0f4c5c] hover:bg-[#f4faf9] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Passenger (Max 4)
            </button>
          )}
        </div>
      )}

      {/* ==================== UTS / PLATFORM COUNTER COUNT ==================== */}
      {isUtsCounter && (
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-xl">
            <div className="rounded-lg border border-slate-200 bg-[#f8fbfb] p-5 flex items-center justify-between">
              <div>
                <p className="text-sm font-bold text-[#09323d]">Adults</p>
                <p className="text-xs text-slate-500">12+ years (Full Fare)</p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setBooking((prev) => ({
                      ...prev,
                      adults: Math.max(1, prev.adults - 1),
                    }))
                  }
                  className="w-8 h-8 rounded-[4px] border border-slate-300 bg-white flex items-center justify-center text-[#09323d] hover:border-[#0f4c5c] cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-6 text-center tabular-nums text-base font-bold text-[#09323d]">
                  {adults}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setBooking((prev) => ({
                      ...prev,
                      adults: Math.min(6, prev.adults + 1),
                    }))
                  }
                  className="w-8 h-8 rounded-[4px] border border-slate-300 bg-white flex items-center justify-center text-[#09323d] hover:border-[#0f4c5c] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-[#f8fbfb] p-5 flex items-center justify-between">
              <div>
                <p className="text-sm font-bold text-[#09323d]">Children</p>
                <p className="text-xs text-slate-500">
                  {ticketType === 'PLATFORM' ? '₹10 / person' : '5–11 yrs (Half)'}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setBooking((prev) => ({
                      ...prev,
                      children: Math.max(0, prev.children - 1),
                    }))
                  }
                  className="w-8 h-8 rounded-[4px] border border-slate-300 bg-white flex items-center justify-center text-[#09323d] hover:border-[#0f4c5c] cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-6 text-center tabular-nums text-base font-bold text-[#09323d]">
                  {children}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setBooking((prev) => ({
                      ...prev,
                      children: Math.min(4, prev.children + 1),
                    }))
                  }
                  className="w-8 h-8 rounded-[4px] border border-slate-300 bg-white flex items-center justify-center text-[#09323d] hover:border-[#0f4c5c] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Action Bar */}
      <div className="pt-4 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-[4px] border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Route &amp; Train
        </button>

        <div className="flex items-center gap-5">
          <div className="text-right">
            <p className="text-xs text-slate-400 font-medium">
              Total Payable{' '}
              {isOnlineErs
                ? `(incl. ₹${ersConvFee.toFixed(2)} fee + ₹${ersInsurance.toFixed(2)} ins.)`
                : ''}
            </p>
            <p className="tabular-nums text-lg font-bold text-[#09323d]">
              ₹{Number(totalFare).toFixed(2)}
            </p>
          </div>

          <button
            type="button"
            disabled={!passengersValid}
            onClick={() => onNext(totalFare)}
            className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-[4px] bg-[#ea5e13] hover:bg-[#cf510e] disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Issue &amp; Sign Ticket
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
