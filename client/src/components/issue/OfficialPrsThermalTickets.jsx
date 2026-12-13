import { STATIONS, CLASS_INFO, getStationGstInfo } from '../../data/railwayData.js';

function stationOnlyName(code) {
  const found = STATIONS.find((s) => s.code === code);
  return found ? `${found.name.toUpperCase()} (${found.code})` : code;
}

function fmtSlashDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}

function fmtTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

/**
 * Shared Indian Railways counter-ticket shell with concave semi-circle top bars,
 * centered circular emblem, right-aligned QR + verification code, and safety footer.
 */
function CounterTicketShell({
  accentColor,
  emblemSrc = '/indian-railways-emblem.png',
  ticket,
  qrDataUrl,
  children,
}) {
  return (
    <div
      style={{
        fontFamily: 'Arial, "Segoe UI", sans-serif',
        borderColor: accentColor,
      }}
      className="relative bg-[#fdfcf9] text-black border-x-2 border-b-2 max-w-[820px] mx-auto flex flex-col justify-between"
    >
      {ticket.state === 'CANCELLED' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center z-20"
        >
          <span className="border-4 border-red-600/70 text-red-600/50 font-bold text-5xl tracking-widest px-8 py-2 -rotate-12 uppercase">
            CANCELLED
          </span>
        </div>
      )}

      {/* Top Header: Flush Left & Right Colored Bars with Concave Semi-Circle Cutouts */}
      <div className="relative flex items-center justify-center">
        <div
          className="w-full h-[52px] text-white px-7 sm:px-12 flex items-center justify-between"
          style={{
            backgroundColor: accentColor,
            WebkitMaskImage:
              'radial-gradient(circle 30px at 50% 50%, transparent 29.5px, black 30.5px)',
            maskImage:
              'radial-gradient(circle 30px at 50% 50%, transparent 29.5px, black 30.5px)',
          }}
        >
          <span className="text-sm sm:text-base font-bold tracking-wide">
            शुभ यात्रा
          </span>
          <span className="text-sm sm:text-base font-bold tracking-wider">
            HAPPY JOURNEY
          </span>
        </div>

        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full flex items-center justify-center pointer-events-none">
          <img
            src={emblemSrc}
            alt="Indian Railways"
            className="w-full h-full rounded-full object-contain"
          />
        </div>
      </div>

      {/* Middle Horizontal Content: Left Details (8 cols) | Right QR + ID (4 cols) */}
      <div className="px-6 sm:px-8 py-5 grid grid-cols-1 sm:grid-cols-12 print:grid-cols-12 gap-6 items-center">
        <div className="sm:col-span-8 print:col-span-8 space-y-3.5 text-xs">{children}</div>

        <div className="sm:col-span-4 print:col-span-4 sm:border-l print:border-l sm:border-dashed print:border-dashed sm:border-slate-300 print:border-slate-300 sm:pl-6 print:pl-6 flex flex-col items-center justify-center text-center space-y-1.5">
          <img
            src={qrDataUrl}
            alt={`Ticket QR ${ticket.id}`}
            className="w-36 h-36 object-contain"
          />
          <p className="text-[13px] font-bold tracking-wider text-black">
            {ticket.id}
          </p>
          <p className="text-[10px] text-slate-600 max-w-[180px] leading-snug">
            Present this code to TTE if QR is damaged or unreadable.
          </p>
        </div>
      </div>

      {/* Bottom Safety Strip */}
      <div
        style={{ backgroundColor: accentColor }}
        className="text-white px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-semibold"
      >
        <span>
          सावधान: कृपया यात्रा के दौरान अपने सामान की सुरक्षा स्वयं करें।
        </span>
        <span className="tracking-wide">CHECK YOUR LUGGAGE YOURSELF.</span>
      </div>
    </div>
  );
}

/* ==================== 1. COUNTER PRS RESERVED TICKET (BLUE #232d8b) ==================== */
export function OfficialPrsTicket({ ticket, qrDataUrl }) {
  const gstInfo = getStationGstInfo(ticket.from_code);
  const ticketSerial = `${gstInfo.zonePrefix} ${ticket.pnr.slice(0, 8)}`;

  return (
    <CounterTicketShell
      accentColor="#232d8b"
      ticket={ticket}
      qrDataUrl={qrDataUrl}
    >
      {/* PNR NO. & TICKET NO. */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-300 pb-2.5">
        <div>
          <p className="text-[10.5px] font-bold text-slate-600">PNR NO.</p>
          <p className="text-lg font-bold tracking-wide text-[#232d8b]">
            {ticket.pnr}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[10.5px] font-bold text-slate-600">
            टिकट नं. TICKET NO.
          </p>
          <p className="text-base font-bold tracking-wide text-black">
            {ticketSerial}
          </p>
        </div>
      </div>

      {/* Route Row */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
        <div className="sm:col-span-5">
          <p className="text-[10px] font-semibold text-slate-500 uppercase">
            From
          </p>
          <p className="text-[13px] font-bold text-black">
            {stationOnlyName(ticket.from_code)}
          </p>
        </div>
        <div className="sm:col-span-1 text-center font-bold text-base text-[#232d8b]">
          →
        </div>
        <div className="sm:col-span-6">
          <p className="text-[10px] font-semibold text-slate-500 uppercase">
            To
          </p>
          <p className="text-[13px] font-bold text-black">
            {stationOnlyName(ticket.to_code)}
          </p>
        </div>
      </div>

      {/* Train, Date, Class, Quota, Distance */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 text-[11.5px]">
        <div className="col-span-2">
          <span className="text-[10px] text-slate-500 block">
            TRAIN NO. / NAME
          </span>
          <strong className="text-black">
            {ticket.train_number} {(ticket.train_name || '').toUpperCase()}
          </strong>
        </div>
        <div>
          <span className="text-[10px] text-slate-500 block">JOURNEY DATE</span>
          <strong className="text-black">
            {fmtSlashDate(ticket.journey_date)}
          </strong>
        </div>
        <div>
          <span className="text-[10px] text-slate-500 block">DISTANCE</span>
          <strong className="text-black">{ticket.distance_km} KM</strong>
        </div>
        <div className="col-span-2">
          <span className="text-[10px] text-slate-500 block">CLASS</span>
          <strong className="text-black">
            {(
              CLASS_INFO[ticket.travel_class]?.label || ticket.travel_class
            ).toUpperCase()}
          </strong>
        </div>
        <div>
          <span className="text-[10px] text-slate-500 block">QUOTA</span>
          <strong className="text-black">{ticket.quota || 'GN'}</strong>
        </div>
        <div>
          <span className="text-[10px] text-slate-500 block">ISSUED ON</span>
          <strong className="text-black">
            {fmtSlashDate(ticket.issued_at)}
          </strong>
        </div>
      </div>

      {/* Passenger & Coach/Seat Table */}
      <div className="border-t border-slate-300 pt-2">
        <div className="grid grid-cols-12 text-[10px] font-bold text-slate-500 uppercase pb-1">
          <span className="col-span-1">#</span>
          <span className="col-span-5">Passenger Name</span>
          <span className="col-span-2">Age/Sex</span>
          <span className="col-span-4 text-right">Coach / Seat / Berth</span>
        </div>
        <div className="space-y-1 text-[11.5px] font-semibold">
          {ticket.passengers.map((p, idx) => (
            <div key={idx} className="grid grid-cols-12 items-center">
              <span className="col-span-1">{idx + 1}.</span>
              <span className="col-span-5 uppercase truncate">{p.name}</span>
              <span className="col-span-2">
                {p.age}/{p.gender}
              </span>
              <span className="col-span-4 text-right font-bold text-[#232d8b]">
                {ticket.allotment[idx]?.currentStatus || p.status}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Total Fare Line */}
      <div className="border-t border-slate-300 pt-2 flex items-center justify-between">
        <span className="text-[11px] font-semibold text-slate-600">
          MODE: COUNTER PRS · CARRY ORIGINAL GOVT ID
        </span>
        <span className="text-base font-bold text-black">
          Rs. {Number(ticket.total_fare).toFixed(2)}
        </span>
      </div>
    </CounterTicketShell>
  );
}

/* ==================== 2. COUNTER UTS UNRESERVED / PLATFORM / SEASON TICKET (BROWN #84251c) ==================== */
export function OfficialUtsThermalTicket({ ticket, qrDataUrl }) {
  const isPlatform = ticket.ticket_type === 'PLATFORM';
  const isSeason = ticket.ticket_type === 'SEASON';
  const pax = ticket.passengers?.[0] || { adults: 1, children: 0 };
  const gstInfo = getStationGstInfo(ticket.from_code);
  const serial = `${gstInfo.zonePrefix} ${ticket.pnr.replace(/\D/g, '').padStart(8, '0').slice(0, 8)}`;

  const categoryTitle = isPlatform
    ? 'PLATFORM TICKET'
    : isSeason
    ? `${ticket.season_duration || 'MONTHLY'} SEASON TICKET`
    : `SECOND ${(ticket.uts_train_type || 'MAIL_EXP').replace('_', ' ')} JOURNEY`;

  return (
    <CounterTicketShell
      accentColor="#84251c"
      emblemSrc="/indian-railways-emblem-brown.png"
      ticket={ticket}
      qrDataUrl={qrDataUrl}
    >
      {/* UTS NO. & TICKET NO. */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-300 pb-2.5">
        <div>
          <p className="text-[10.5px] font-bold text-slate-600">UTS NO.</p>
          <p className="text-lg font-bold tracking-wide text-[#84251c]">
            {ticket.pnr}
          </p>
        </div>
        <div className="text-center pt-1">
          <span className="inline-block px-3 py-0.5 rounded-[3px] bg-[#84251c]/10 text-[#84251c] text-[11px] font-bold tracking-wide">
            {categoryTitle}
          </span>
        </div>
        <div className="text-right">
          <p className="text-[10.5px] font-bold text-slate-600">
            टिकट नं. TICKET NO.
          </p>
          <p className="text-base font-bold tracking-wide text-black">
            {serial}
          </p>
        </div>
      </div>

      {/* Route / Station Block */}
      {isPlatform ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-1">
          <div className="col-span-2">
            <p className="text-[10px] font-semibold text-slate-500 uppercase">
              Station Name
            </p>
            <p className="text-sm font-bold text-black">
              {stationOnlyName(ticket.from_code)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold text-slate-500 uppercase">
              Persons
            </p>
            <p className="text-sm font-bold text-black">
              {Number(pax.adults || 1) + Number(pax.children || 0)} Person(s)
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
          <div className="sm:col-span-5">
            <p className="text-[10px] font-semibold text-slate-500 uppercase">
              From
            </p>
            <p className="text-[13px] font-bold text-black">
              {stationOnlyName(ticket.from_code)}
            </p>
          </div>
          <div className="sm:col-span-1 text-center font-bold text-base text-[#84251c]">
            {isSeason ? '↔' : '→'}
          </div>
          <div className="sm:col-span-6">
            <p className="text-[10px] font-semibold text-slate-500 uppercase">
              To
            </p>
            <p className="text-[13px] font-bold text-black">
              {stationOnlyName(ticket.to_code)}
            </p>
          </div>
        </div>
      )}

      {/* Journey Metadata */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 text-[11.5px]">
        {isSeason ? (
          <>
            <div className="col-span-2">
              <span className="text-[10px] text-slate-500 block">
                PASS HOLDER
              </span>
              <strong className="text-black uppercase block">
                {pax.name} ({pax.age}/{pax.gender})
              </strong>
              {(pax.idMask || pax.idLast4) && (
                <span className="text-[10.5px] font-semibold text-[#84251c] tabular-nums">
                  ID: {pax.idMask ? pax.idMask.replace('-', ' ****') : `GOVT ID ****${pax.idLast4}`}
                </span>
              )}
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">CLASS</span>
              <strong className="text-black">
                {ticket.travel_class === 'FC' ? 'FIRST (FC)' : 'SECOND (II)'}
              </strong>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">
                VALID TILL
              </span>
              <strong className="text-black">
                {fmtSlashDate(ticket.expires_at)}
              </strong>
            </div>
          </>
        ) : !isPlatform ? (
          <>
            <div>
              <span className="text-[10px] text-slate-500 block">VIA</span>
              <strong className="text-black">
                {ticket.via_station || 'DIRECT'}
              </strong>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">DISTANCE</span>
              <strong className="text-black">{ticket.distance_km} KM</strong>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">
                PASSENGERS
              </span>
              <strong className="text-black">
                ADULT: {pax.adults || 1} · CHILD: {pax.children || 0}
              </strong>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">CLASS</span>
              <strong className="text-black">SECOND (II)</strong>
            </div>
          </>
        ) : null}
      </div>

      {/* Validity & Timestamp Strip */}
      <div className="border-t border-slate-300 pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span>
          <strong>ISSUED:</strong> {fmtSlashDate(ticket.issued_at)}{' '}
          {fmtTime(ticket.issued_at)}
        </span>
        <span className="font-bold text-[#84251c]">
          {isPlatform
            ? 'VALID FOR 2 HOURS ONLY'
            : isSeason
            ? `START: ${fmtSlashDate(ticket.journey_date)} · END: ${fmtSlashDate(
                ticket.expires_at
              )}`
            : ticket.distance_km < 200
            ? 'COMMENCE JOURNEY WITHIN 3 HRS'
            : `VALID ON ${fmtSlashDate(ticket.journey_date)}`}
        </span>
      </div>

      {/* Fare & SAC Line */}
      <div className="border-t border-slate-300 pt-2 flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-slate-600">
          {isSeason
            ? `UNLIMITED TRIPS · UNRESERVED ONLY · NON-TRANSFERABLE · GOVT ID MANDATORY · IR: ${gstInfo.gstin}`
            : `PAY MODE: CASH · SAC: ${isPlatform ? '996411' : '996421'} · IR: ${gstInfo.gstin}`}
        </span>
        <span className="text-base font-bold text-black shrink-0">
          Rs. {Number(ticket.total_fare).toFixed(2)}
        </span>
      </div>
    </CounterTicketShell>
  );
}
