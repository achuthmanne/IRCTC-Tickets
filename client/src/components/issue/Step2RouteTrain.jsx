import {
  ArrowLeft,
  ArrowRight,
  ArrowLeftRight,
  Clock,
  ChevronDown,
} from 'lucide-react';
import {
  STATIONS,
  TRAINS,
  CLASS_INFO,
  getDistanceKm,
  calculateReservedFare,
  calculateUtsFare,
  calculateSeasonFare,
} from '../../data/railwayData.js';

export default function Step2RouteTrain({
  booking,
  setBooking,
  onBack,
  onNext,
}) {
  const {
    ticketType,
    quota,
    fromCode,
    toCode,
    journeyDate,
    trainNumber,
    travelClass,
    bookingStatus,
    utsTrainType,
    utsJourneyType,
    viaStation,
    platformStation,
    seasonDuration,
    seasonClass,
  } = booking;

  const swapStations = () => {
    setBooking((prev) => ({
      ...prev,
      fromCode: prev.toCode,
      toCode: prev.fromCode,
    }));
  };

  const distanceKm = getDistanceKm(fromCode, toCode);
  const sameStation = ticketType !== 'PLATFORM' && fromCode === toCode;
  const seasonOverLimit = ticketType === 'SEASON' && distanceKm > 160;

  const selectedTrain =
    TRAINS.find((t) => t.number === trainNumber) || TRAINS[0];

  const activeFare =
    ticketType === 'PLATFORM'
      ? 10
      : ticketType === 'GENERAL'
      ? calculateUtsFare({ fromCode, toCode, utsTrainType, utsJourneyType })
      : ticketType === 'SEASON'
      ? calculateSeasonFare({ fromCode, toCode, seasonDuration, seasonClass })
      : calculateReservedFare({
          fromCode,
          toCode,
          train: selectedTrain,
          travelClass,
          quota,
        });

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h2 className="text-2xl font-bold text-[#09323d]">
          Step 2 ·{' '}
          {ticketType === 'PLATFORM'
            ? 'Select Station & Validity'
            : 'Route, Train & Class Selection'}
        </h2>
        <p className="text-sm text-slate-600">
          {ticketType === 'RESERVED' &&
            'Pick source, destination, date, and click any available class on a train below.'}
          {ticketType === 'GENERAL' &&
            'Select route, train category, and single/return journey for your UTS slip.'}
          {ticketType === 'PLATFORM' &&
            'Select the station for platform entry. Fixed 2-hour validity applies.'}
          {ticketType === 'SEASON' &&
            'Configure your fixed commuter route, pass duration, and travel class.'}
        </p>
      </div>

      {/* Station & Date Selector Card */}
      <div className="rounded-lg border border-slate-200 bg-[#f8fbfb] p-6 space-y-6">
        {ticketType === 'PLATFORM' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                Railway Station
              </label>
              <div className="relative">
                <select
                  value={platformStation}
                  onChange={(e) =>
                    setBooking((prev) => ({
                      ...prev,
                      platformStation: e.target.value,
                    }))
                  }
                  className="w-full appearance-none rounded-[4px] border border-slate-300 bg-white pl-3.5 pr-10 py-2.5 text-sm font-semibold text-[#09323d] focus:outline-none focus:border-[#0f4c5c] cursor-pointer"
                >
                  {STATIONS.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.code} — {s.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                Entry Date &amp; Official Rule
              </label>
              <div className="rounded-[4px] border border-slate-200 bg-white px-4 py-2.5 flex items-center justify-between text-sm">
                <span className="tabular-nums font-semibold text-[#09323d]">
                  {journeyDate}
                </span>
                <span className="text-xs font-semibold text-[#ea5e13]">
                  Valid 2 Hours · ₹10 / Person
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
            {/* From Station */}
            <div className="md:col-span-4 space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                From Station
              </label>
              <div className="relative">
                <select
                  value={fromCode}
                  onChange={(e) =>
                    setBooking((prev) => ({ ...prev, fromCode: e.target.value }))
                  }
                  className="w-full appearance-none rounded-[4px] border border-slate-300 bg-white pl-3.5 pr-10 py-2.5 text-sm font-semibold text-[#09323d] focus:outline-none focus:border-[#0f4c5c] cursor-pointer"
                >
                  {STATIONS.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.code} — {s.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              </div>
            </div>

            {/* Swap Button */}
            <div className="md:col-span-1 flex justify-center">
              <button
                type="button"
                onClick={swapStations}
                title="Swap stations"
                className="w-10 h-10 rounded-[4px] border border-slate-300 bg-white hover:border-[#0f4c5c] text-[#0f4c5c] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </button>
            </div>

            {/* To Station */}
            <div className="md:col-span-4 space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                To Station
              </label>
              <div className="relative">
                <select
                  value={toCode}
                  onChange={(e) =>
                    setBooking((prev) => ({ ...prev, toCode: e.target.value }))
                  }
                  className="w-full appearance-none rounded-[4px] border border-slate-300 bg-white pl-3.5 pr-10 py-2.5 text-sm font-semibold text-[#09323d] focus:outline-none focus:border-[#0f4c5c] cursor-pointer"
                >
                  {STATIONS.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.code} — {s.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              </div>
            </div>

            {/* Date */}
            <div className="md:col-span-3 space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                {ticketType === 'SEASON' ? 'Pass Start Date' : 'Journey Date'}
              </label>
              <input
                type="date"
                value={journeyDate}
                onChange={(e) =>
                  setBooking((prev) => ({
                    ...prev,
                    journeyDate: e.target.value,
                  }))
                }
                className="w-full rounded-[4px] border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-[#09323d] focus:outline-none focus:border-[#0f4c5c]"
              />
            </div>
          </div>
        )}

        {sameStation && (
          <p className="text-xs font-semibold text-red-600">
            Source and Destination stations cannot be the same. Please select two different stations.
          </p>
        )}

        {seasonOverLimit && (
          <p className="text-xs font-semibold text-red-600">
            Official Rule: Season Tickets (MST/QST) are valid only up to 160 km (selected route is {distanceKm} km). Try SC ↔ KZJ, SC ↔ WL, or BZA ↔ GNT.
          </p>
        )}
      </div>

      {/* ==================== TYPE-SPECIFIC CONTROLS ==================== */}
      {ticketType === 'RESERVED' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm text-slate-600">
              Showing trains for{' '}
              <strong className="text-[#09323d]">
                {fromCode} → {toCode}
              </strong>{' '}
              <span className="tabular-nums text-xs text-slate-500">
                ({distanceKm} km)
              </span>
            </div>

            {/* Booking Status / Availability Mode Selector */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-500">
                Availability Mode:
              </span>
              {[
                { id: 'AUTO', label: 'Auto (Random IRCTC)' },
                { id: 'CNF', label: 'Confirmed (CNF)' },
                { id: 'RAC', label: 'RAC' },
                { id: 'WL', label: 'Waitlist (WL)' },
                { id: 'CURR_AVBL', label: 'Current Booking' },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() =>
                    setBooking((prev) => ({ ...prev, bookingStatus: st.id }))
                  }
                  className={`px-3 py-1 rounded-[4px] text-xs font-semibold border transition-colors cursor-pointer ${
                    bookingStatus === st.id
                      ? 'bg-[#0f4c5c] border-[#0f4c5c] text-white'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {bookingStatus === 'AUTO' && (
            <p className="text-xs text-[#0f4c5c] bg-[#f4faf9] border border-[#0f4c5c]/20 rounded px-3.5 py-2">
              Live PRS simulation: automatically allots a random coach &amp; berth (CNF), RAC, or Waitlist (GNWL/TQWL) just like real Indian Railways booking.
            </p>
          )}
          {bookingStatus === 'WL' && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-3.5 py-2">
              Issues a Waitlist (WL) ticket with QR signed now &mdash; test scanning before charting, then run Chart Preparation (WL → CNF or No Berth) to verify same-QR real-time updates.
            </p>
          )}

          {/* Train List */}
          <div className="space-y-4">
            {TRAINS.map((train) => {
              const isSelectedTrain = train.number === trainNumber;
              return (
                <div
                  key={train.number}
                  className={`rounded-lg border p-5 sm:p-6 transition-colors ${
                    isSelectedTrain
                      ? 'border-[#0f4c5c] bg-[#f4faf9]/60'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2.5">
                        <span className="tabular-nums text-xs font-bold px-2.5 py-0.5 rounded bg-slate-100 text-[#09323d]">
                          {train.number}
                        </span>
                        <h3 className="text-base sm:text-lg font-bold text-[#09323d]">
                          {train.name}
                        </h3>
                      </div>

                      <div className="flex items-center gap-3 text-xs text-slate-500 pt-1">
                        <span className="tabular-nums font-bold text-sm text-[#09323d]">
                          {train.dep}{' '}
                          <span className="text-xs font-semibold text-slate-500">
                            ({fromCode})
                          </span>
                        </span>

                        <div className="flex items-center gap-1.5 min-w-[120px] sm:min-w-[150px]">
                          <span className="w-2 h-2 rounded-full border-2 border-[#0f4c5c] bg-white shrink-0" />
                          <span className="h-[1.5px] flex-1 bg-slate-300" />
                          <span className="px-2 py-0.5 rounded bg-slate-100 tabular-nums text-[11px] font-semibold text-slate-600 shrink-0">
                            {train.duration}
                          </span>
                          <span className="h-[1.5px] flex-1 bg-slate-300" />
                          <ArrowRight className="w-3.5 h-3.5 text-[#ea5e13] shrink-0" strokeWidth={2.4} />
                        </div>

                        <span className="tabular-nums font-bold text-sm text-[#09323d]">
                          {train.arr}{' '}
                          <span className="text-xs font-semibold text-slate-500">
                            ({toCode})
                          </span>
                        </span>
                      </div>
                    </div>

                    {/* Selectable Class & Live Fare Pills */}
                    <div className="flex flex-wrap gap-2.5">
                      {train.classes.map((cls) => {
                        const clsFare = calculateReservedFare({
                          fromCode,
                          toCode,
                          train,
                          travelClass: cls,
                          quota,
                        });
                        const active =
                          isSelectedTrain && travelClass === cls;
                        return (
                          <button
                            key={cls}
                            type="button"
                            onClick={() =>
                              setBooking((prev) => ({
                                ...prev,
                                trainNumber: train.number,
                                travelClass: cls,
                              }))
                            }
                            className={`px-3.5 py-2 rounded-[4px] border text-left transition-colors cursor-pointer min-w-[82px] ${
                              active
                                ? 'bg-[#0f4c5c] border-[#0f4c5c] text-white'
                                : 'bg-white border-slate-200 hover:border-[#0f4c5c]/50 text-[#09323d]'
                            }`}
                          >
                            <div className="text-xs font-bold">{cls}</div>
                            <div
                              className={`tabular-nums text-xs font-semibold ${
                                active ? 'text-orange-200' : 'text-[#ea5e13]'
                              }`}
                            >
                              ₹{clsFare}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {ticketType === 'GENERAL' && (
        <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Train Type */}
            <div className="space-y-2.5">
              <label className="block text-sm font-bold text-[#09323d]">
                Train Category
              </label>
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'ORDINARY', label: 'Ordinary' },
                  { id: 'MAIL_EXP', label: 'Mail / Express' },
                  { id: 'SUPERFAST', label: 'Superfast' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setBooking((prev) => ({ ...prev, utsTrainType: opt.id }))
                    }
                    className={`px-3.5 py-2 rounded-[4px] text-xs font-semibold border cursor-pointer ${
                      utsTrainType === opt.id
                        ? 'bg-[#0f4c5c] border-[#0f4c5c] text-white'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Validity Rule (Distance-based real IR rule) */}
            <div className="space-y-2.5">
              <label className="block text-sm font-bold text-[#09323d]">
                Official UTS Validity
              </label>
              <div className="rounded-[4px] border border-slate-200 bg-[#f8fbfb] px-3.5 py-2 text-xs font-semibold text-[#0f4c5c]">
                {distanceKm < 200
                  ? 'Single Journey (<200 km) · Board within 3 Hours'
                  : 'Single Journey (200+ km) · Journey Date Validity'}
              </div>
            </div>

            {/* Via Station */}
            <div className="space-y-2.5">
              <label className="block text-sm font-bold text-[#09323d]">
                Via Route (Optional)
              </label>
              <input
                type="text"
                value={viaStation}
                maxLength={14}
                onChange={(e) =>
                  setBooking((prev) => ({
                    ...prev,
                    viaStation: e.target.value.toUpperCase(),
                  }))
                }
                placeholder="e.g. KZJ or DIRECT"
                className="w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm font-mono font-semibold text-[#09323d] focus:outline-none focus:border-[#0f4c5c]"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-sm">
            <span className="inline-flex items-center gap-2 text-slate-600">
              <Clock className="w-4 h-4 text-[#0c7a72]" />
              Class: <strong className="text-[#09323d]">II (Unreserved)</strong> ·
              Distance: <strong className="tabular-nums">{distanceKm} km</strong>
            </span>
            <span className="tabular-nums font-bold text-base text-[#ea5e13]">
              Base Fare: ₹{activeFare} / Adult
            </span>
          </div>
        </div>
      )}

      {ticketType === 'SEASON' && (
        <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2.5">
              <label className="block text-sm font-bold text-[#09323d]">
                Pass Duration
              </label>
              <div className="flex gap-2.5">
                {[
                  { id: 'MONTHLY', label: 'Monthly (MST · 30 Days)' },
                  { id: 'QUARTERLY', label: 'Quarterly (QST · 90 Days)' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setBooking((prev) => ({
                        ...prev,
                        seasonDuration: opt.id,
                      }))
                    }
                    className={`px-4 py-2 rounded-[4px] text-xs font-semibold border cursor-pointer ${
                      seasonDuration === opt.id
                        ? 'bg-[#0f4c5c] border-[#0f4c5c] text-white'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <label className="block text-sm font-bold text-[#09323d]">
                Season Travel Class
              </label>
              <div className="flex gap-2.5">
                {[
                  { id: 'II', label: 'Second Class (II)' },
                  { id: 'FC', label: 'First Class (FC)' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setBooking((prev) => ({ ...prev, seasonClass: opt.id }))
                    }
                    className={`px-4 py-2 rounded-[4px] text-xs font-semibold border cursor-pointer ${
                      seasonClass === opt.id
                        ? 'bg-[#ea5e13] border-[#ea5e13] text-white'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-sm">
            <span className="text-slate-600">
              Commuter Pass Route:{' '}
              <strong className="text-[#09323d]">
                {fromCode} ↔ {toCode}
              </strong>
            </span>
            <span className="tabular-nums font-bold text-base text-[#ea5e13]">
              Pass Fare: ₹{activeFare}
            </span>
          </div>
        </div>
      )}

      {/* Bottom Step Navigation */}
      <div className="pt-4 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-[4px] border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Ticket Type
        </button>

        <div className="flex items-center gap-5">
          <div className="text-right hidden sm:block">
            <p className="text-xs text-slate-400 font-medium">Unit Fare</p>
            <p className="tabular-nums text-base font-bold text-[#09323d]">
              ₹{activeFare}
              {ticketType === 'RESERVED' && (
                <span className="text-xs font-normal text-slate-500">
                  {' '}
                  · {CLASS_INFO[travelClass]?.label || travelClass}
                </span>
              )}
            </p>
          </div>

          <button
            type="button"
            disabled={sameStation || seasonOverLimit}
            onClick={() => onNext(activeFare)}
            className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-[4px] bg-[#0f4c5c] hover:bg-[#09323d] disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Continue to Passenger &amp; ID
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
