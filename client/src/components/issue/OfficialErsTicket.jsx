import {
  STATIONS,
  CLASS_INFO,
  getStationGstInfo,
  getIrctcConvenienceFee,
  isAcClass,
} from '../../data/railwayData.js';

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function formatIrctcDate(isoDate) {
  if (!isoDate) return '—';
  const d = new Date(`${isoDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  const dd = String(d.getDate()).padStart(2, '0');
  return `${dd}-${MONTHS[d.getMonth()]}-${d.getFullYear()}`;
}

function formatIrctcDateTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${dd}-${MONTHS[d.getMonth()]}-${d.getFullYear()} ${hh}:${mm}:${ss} HRS`;
}

function stationUpper(code) {
  const found = STATIONS.find((s) => s.code === code);
  return found ? `${found.name.toUpperCase()} (${found.code})` : code;
}

const QUOTA_DISPLAY = {
  GN: 'GENERAL (GN)',
  TQ: 'TATKAL (TQ)',
  PT: 'PREMIUM TATKAL (PT)',
  LD: 'LADIES (LD)',
  SS: 'SENIOR CITIZEN (SS)',
};

const ERS_SUBTITLE = {
  GN: 'Normal User',
  TQ: 'Tatkal User',
  PT: 'Premium Tatkal',
  LD: 'Ladies Quota',
  SS: 'Senior Citizen',
};

const OFFICIAL_INSTRUCTIONS = [
  'Prescribed Original ID proofs are:- Voter Identity Card / Passport / PAN Card / Driving License / Photo ID card issued by Central / State Govt. / Public Sector Undertakings of State / Central Government ,District Administrations , Municipal bodies and Panchayat Administrations which are having serial number / Student Identity Card with photograph issued by recognized School or College for their students / Nationalized Bank Passbook with photograph /Credit Cards issued by Banks with laminated photograph/Unique Identification Card "Aadhaar", m-Aadhaar, e-Aadhaar. /Passenger showing the Aadhaar/Driving Licence from the "Issued Document" section by logging into his/her DigiLocker account considered as valid proof of identity. (Documents uploaded by the user i.e. the document in "Uploaded Document" section will not be considered as a valid proof of identity).',
  'PNRs having fully waitlisted status will be dropped and automatic refund of the ticket amount after deducting the applicable CLERKAGE by Railway shall be credited to the account used for payment for booking of the ticket. Passengers having fully waitlisted e-ticket are not allowed to board the train. However, the names of PARTIALLY waitlisted/confirmed and RAC ticket passenger will appear in the chart.',
  'A clerkage charge of Rs.60 per passenger plus GST for AC Classes and Rs.60 per passenger for Non AC classes will be deducted if the ticket remains Waitlisted at the time of Cancellation/Charting.',
  'Passengers travelling on a fully waitlisted e-ticket will be treated as Ticketless.',
  'Obtain certificate from the TTE /Conductor in case of (a) PARTIALLY waitlisted e-ticket when LESS NO. OF PASSENGERS travel, (b)A.C FAILURE, (c) TRAVEL IN LOWER CLASS. This original certificate must be sent to GGM (IT), IRCTC, Internet Ticketing Centre, 2nd Floor, Tower-D, World Trade Centre, Nauroji Nagar, New Delhi- 110029, after filing TDR online within prescribed time for claiming refund.',
  'In case, on a party e-ticket or a family e-ticket issued for travel of more than one passenger, some passengers have confirmed reservation and others are on RAC or waiting list, full refund of fare, less clerkage, shall be admissible for confirmed passengers also subject to the condition that the ticket shall be cancelled online or online TDR shall be filed for all the passengers upto thirty minutes before the scheduled departure of the train.',
  'In case train is late more than 3 hours, refund is admissible as per railway refund rules only when TDR is filed by the user before the actual departure of the train at boarding station and passenger has not travelled.',
  'In case of train cancellation on its entire run, full refund is granted automatically by the system. However, if the train is cancelled partially on its run or diverted and not touching boarding/destination station, passengers are required to file online TDR within 72 hours of scheduled departure of the train from passengers boarding station.',
  "Never purchase e-ticket from unauthorized agents or persons using their personal IDs for commercial purposes. Such tickets are liable to be cancelled and forfeited without any refund of money, under section (143) of the Indian Railway Act 1989. List of authorized agents are available on www.irctc.co.in under 'Find NGet Agents' option.",
  'For detail, Rules, Refund rules, Terms & Conditions of E-Ticketing services, Travel Insurance facility etc. Please visit www.irctc.co.in',
  'While booking this ticket, you have agreed of having read the Health Protocol of Destination State of your travel. You are again advised to clearly read the Health Protocol advisory of destination state before start of your travel and follow them properly.',
  'The FIR forms are available with on board ticket checking staff, train guard and train escorting RPF/GRP staff.',
  'Variety of meals available in more than 1500 trains. For delivery of meal of your choice on your seat log on to www.ecatering.irctc.co.in or call 1323 Toll Free. For any suggestions/complaints related to Catering services, contact Toll Free No. 1800-111-321 (07.00 hrs to 22.00 hrs)',
  'National Consumer Helpline (NCH) Toll Free Number: 1800-11-400 or 14404',
  'You can book unreserved ticket from UTS APP or ATVMs (Automatic Ticket Vending Machines) located in Railway Stations.',
  'As per RBI guidelines, the refund of Ticket should be given in the same Bank account, which was used for booking. It is necessary that the Bank Account used for booking online ticket should not be closed at least up to 30 days beyond the date of the journey. If accounts are found closed at the time of processing refund, the refund will be regretted by the Bank.',
  'Keep the Ticket Verification Code printed below the QR code preserved and readable throughout the journey. In case the QR code is damaged, crumpled, or unreadable during inspection, present this Verification Code directly to the TTE for instant authentication.',
];

function addIsoDays(isoDate, days) {
  if (!isoDate) return isoDate;
  const d = new Date(`${isoDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function OfficialErsTicket({
  ticket,
  qrDataUrl,
  trainDep = '06:16',
  trainArr = '10:45',
}) {
  const fromFull = stationUpper(ticket.from_code);
  const toFull = stationUpper(ticket.to_code);
  const startDateFmt = formatIrctcDate(ticket.journey_date);
  const arrivalIso =
    trainArr < trainDep
      ? addIsoDays(ticket.journey_date, 1)
      : ticket.journey_date;
  const arrivalDateFmt = formatIrctcDate(arrivalIso);
  const bookingDateFmt = formatIrctcDateTime(ticket.issued_at);
  const classFull = (
    CLASS_INFO[ticket.travel_class]?.label || ticket.travel_class
  ).toUpperCase();

  const gstInfo = getStationGstInfo(ticket.from_code);
  const totalFare = Number(ticket.total_fare);
  const convFee = getIrctcConvenienceFee(ticket.travel_class);
  const insurance = 0.45;
  const ticketFare = Math.max(0, totalFare - convFee - insurance);
  const acTaxable = isAcClass(ticket.travel_class);
  const taxable = acTaxable ? Math.round(ticketFare / 1.05) : 0;
  const halfTax = acTaxable ? ((ticketFare - taxable) / 2).toFixed(2) : '0.00';
  const totalTax = acTaxable ? (ticketFare - taxable).toFixed(2) : '0.00';

  return (
    <div
      style={{ fontFamily: 'Calibri, "Segoe UI", Arial, sans-serif' }}
      className="bg-white text-black border border-black max-w-[820px] mx-auto p-5 sm:p-7 text-[12px] leading-[1.35] relative overflow-hidden"
    >
      {/* Cancelled Watermark Overlay if Ticket Was Revoked */}
      {ticket.state === 'CANCELLED' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center z-20"
        >
          <span className="border-4 border-red-600/60 text-red-600/45 font-bold text-5xl sm:text-6xl tracking-widest px-8 py-3 -rotate-24 uppercase">
            CANCELLED
          </span>
        </div>
      )}

      {/* ==================== TOP HEADER WITH OFFICIAL LOGOS ==================== */}
      <div className="flex items-start justify-between gap-4 pb-2">
        <img
          src="/indian-railways-logo.jpg"
          alt="Indian Railways"
          className="w-16 h-16 object-contain shrink-0"
        />

        <div className="text-center pt-1">
          <div className="text-[15px] sm:text-[16px] font-bold text-black">
            <span className="underline underline-offset-4">
              Electronic Reservation Slip (ERS)
            </span>
            <span className="font-normal text-[13px]">
              -{ERS_SUBTITLE[ticket.quota] || 'Normal User'}
            </span>
          </div>
        </div>

        <div className="flex flex-col items-center shrink-0">
          <img
            src="/irctc-logo.png"
            alt="IRCTC"
            className="w-15 h-11 object-contain"
          />
          <span className="text-[11px] font-bold text-[#0b2a7e] tracking-wide">
            IRCTC
          </span>
        </div>
      </div>

      {/* ==================== BOOKED FROM / BOARDING AT / TO ==================== */}
      <div className="grid grid-cols-3 gap-3 items-center text-center py-2.5">
        <div className="space-y-0.5">
          <p className="text-[11.5px] font-bold text-black">Booked from</p>
          <p className="text-[12.5px] font-normal text-black">{fromFull}</p>
          <p className="text-[11.5px] text-black">
            Start Date* {startDateFmt}
          </p>
        </div>

        <div className="flex flex-col items-center space-y-1">
          <svg
            viewBox="0 0 196 24"
            className="w-44 sm:w-48 h-5"
            aria-label="Boarding At"
          >
            <polygon
              points="0,4 172,4 172,0 196,12 172,24 172,20 0,20"
              fill="#9eb3c7"
            />
            <text
              x="88"
              y="15.5"
              textAnchor="middle"
              fill="#ffffff"
              fontSize="11"
              fontWeight="700"
              fontFamily="Calibri, Segoe UI, Arial, sans-serif"
            >
              Boarding At
            </text>
          </svg>
          <p className="text-[12.5px] font-bold text-black pt-0.5">
            {fromFull}
          </p>
          <p className="text-[11.5px] font-bold text-black">
            Departure* {trainDep} {startDateFmt}
          </p>
        </div>

        <div className="space-y-0.5">
          <p className="text-[11.5px] font-bold text-black">To</p>
          <p className="text-[12.5px] font-normal text-black">{toFull}</p>
          <p className="text-[11.5px] text-black">
            Arrival* {trainArr} {arrivalDateFmt}
          </p>
        </div>
      </div>

      {/* ==================== PNR / TRAIN / CLASS STRIP ==================== */}
      <div className="border-y-[1.5px] border-black py-2 px-2 my-1">
        <div className="grid grid-cols-3 gap-y-2 gap-x-4 text-center">
          <div>
            <p className="text-[11.5px] font-bold text-black">PNR</p>
            <p className="text-[14px] font-bold text-[#1d4d9f]">{ticket.pnr}</p>
          </div>
          <div>
            <p className="text-[11.5px] font-bold text-black">Train No./Name</p>
            <p className="text-[14px] font-bold text-[#1d4d9f]">
              {ticket.train_number}/{(ticket.train_name || '').toUpperCase()}
            </p>
          </div>
          <div>
            <p className="text-[11.5px] font-bold text-black">Class</p>
            <p className="text-[14px] font-bold text-[#1d4d9f]">{classFull}</p>
          </div>

          <div>
            <p className="text-[11.5px] font-bold text-black">Quota</p>
            <p className="text-[11.5px] text-black">
              {QUOTA_DISPLAY[ticket.quota] || 'GENERAL (GN)'}
            </p>
          </div>
          <div>
            <p className="text-[11.5px] font-bold text-black">Distance</p>
            <p className="text-[11.5px] text-black">{ticket.distance_km} KM</p>
          </div>
          <div>
            <p className="text-[11.5px] font-bold text-black">Booking Date</p>
            <p className="text-[11.5px] text-black">{bookingDateFmt}</p>
          </div>
        </div>
      </div>

      {/* ==================== PASSENGER DETAILS ==================== */}
      <div className="py-2.5">
        <div className="text-[13px] font-bold underline underline-offset-2 mb-1.5 text-black">
          Passenger Details
        </div>
        <table className="w-full text-left border-collapse text-[11.5px]">
          <thead>
            <tr className="font-bold text-black">
              <th className="py-1 pr-2 w-7">#</th>
              <th className="py-1 pr-3">Name</th>
              <th className="py-1 pr-3">Age</th>
              <th className="py-1 pr-3">Gender</th>
              <th className="py-1 pr-3">Catering Service Option</th>
              <th className="py-1 pr-3">Booking Status</th>
              <th className="py-1">Current Status</th>
            </tr>
          </thead>
          <tbody>
            {ticket.passengers.map((p, idx) => {
              const allot = ticket.allotment[idx];
              const bookingStr = allot?.bookingStatus || p.status || 'CNF';
              const statusStr = allot?.currentStatus || p.status || 'CNF';
              return (
                <tr key={idx} className="text-black">
                  <td className="py-1 pr-2">{idx + 1}.</td>
                  <td className="py-1 pr-3 uppercase">{p.name}</td>
                  <td className="py-1 pr-3">{p.age}</td>
                  <td className="py-1 pr-3">{p.gender}</td>
                  <td className="py-1 pr-3">N/A</td>
                  <td className="py-1 pr-3">{bookingStr}</td>
                  <td className="py-1">{statusStr}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="mt-2 pt-1.5 border-t border-slate-300 text-[9.5px] text-black flex flex-wrap justify-between gap-2">
          <span>Acronyms:</span>
          <span>RLWL: REMOTE LOCATION WAITLIST</span>
          <span>PQWL: POOLED QUOTA WAITLIST</span>
          <span>RSWL: ROAD-SIDE WAITLIST</span>
        </div>
      </div>

      {/* ==================== TRANSACTION ID + PAYMENT + QR & CODE ==================== */}
      <div className="border-t border-slate-300 pt-2 pb-3 space-y-1.5">
        <p className="text-[12px] font-bold text-black">
          Transaction ID: {ticket.transaction_id}
        </p>
        <p className="text-[11px] text-black">
          IR recovers only 57% of cost of travel on an average.
        </p>

        <div className="flex flex-col sm:flex-row print:flex-row sm:items-start print:items-start justify-between gap-6 pt-1">
          {/* Left: Payment Details */}
          <div className="flex-1 max-w-md space-y-1">
            <div className="text-[13px] font-bold underline underline-offset-2 text-black mb-1">
              Payment Details
            </div>
            <div className="grid grid-cols-2 gap-y-1 text-[11.5px]">
              <span>Ticket Fare</span>
              <span className="text-right">₹ {ticketFare.toFixed(2)}</span>

              <span>IRCTC Convenience Fee (Incl. of GST)</span>
              <span className="text-right">₹ {convFee.toFixed(2)}</span>

              <span>Travel Insurance Premium (Incl. of GST)</span>
              <span className="text-right">₹ {insurance.toFixed(2)}</span>

              <span>Total Fare (all inclusive)</span>
              <span className="text-right">₹ {totalFare.toFixed(2)}</span>
            </div>
            <p className="text-[10.5px] text-black pt-1.5">
              PG Charges as applicable (Additional)
            </p>
          </div>

          {/* Right: Exact QR Place + Clean Code Underneath */}
          <div className="flex flex-col items-center shrink-0 pr-2">
            <img
              src={qrDataUrl}
              alt={`Ticket QR ${ticket.id}`}
              className="w-34 h-34 object-contain"
            />
            <p className="text-[11px] font-bold text-black tracking-wide mt-0.5">
              {ticket.id}
            </p>
          </div>
        </div>
      </div>

      {/* ==================== OFFICIAL ADVISORIES ==================== */}
      <div className="pt-1 pb-2.5 text-[10.5px] space-y-1 text-black">
        <p className="font-bold">
          • Beware of fraudulent customer care number. For any assistance, use
          only the IRCTC e-ticketing Customer care number:14646.
        </p>
        <p className="font-bold">
          IRCTC Convenience Fee is charged per e-ticket irrespective of number
          of passengers on the ticket.
        </p>
        <p className="font-bold">
          * The printed Departure and Arrival Times are liable to change. Please
          Check correct departure, arrival from Railway Station Enquiry or Dial
          139 or SMS RAIL to 139.
        </p>
      </div>

      <div className="border-t border-black pt-2 pb-3 text-[10.5px] space-y-1 text-black">
        <p>
          • This ticket is booked on a personal User ID, its sale/purchase is an
          offence u/s 143 of the Railways Act,1989.
        </p>
        <p>
          • Prescribed original ID proof is required while travelling along with
          SMS/ VRM/ ERS otherwise will be treated as without ticket and penalized
          as per Railway Rules.
        </p>
      </div>

      {/* ==================== INDIAN RAILWAYS GST DETAILS ==================== */}
      <div className="border-t border-black pt-2.5 pb-3 text-[10.5px] space-y-1.5 text-black">
        <p className="font-bold">Indian Railways GST Details:</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-1 gap-x-3">
          <span>Invoice Number:</span>
          <span>{ticket.invoice_number}</span>
          <span>Address:</span>
          <span>{gstInfo.supplierAddress}</span>

          <span className="col-span-2 sm:col-span-4 font-bold pt-0.5">
            Supplier Information:
          </span>
          <span>SAC Code:</span>
          <span>996421</span>
          <span>GSTIN:</span>
          <span>{gstInfo.gstin}</span>

          <span className="col-span-2 sm:col-span-4 font-bold pt-0.5">
            Recipient Information:
          </span>
          <span>GSTIN:</span>
          <span>NA</span>
          <span>Name / Address:</span>
          <span>NA</span>

          <span>Taxable Value:</span>
          <span>{taxable}</span>
          <span>CGST ({acTaxable ? '2.5%' : '0%'}) / SGST ({acTaxable ? '2.5%' : '0%'}):</span>
          <span>
            {halfTax} / {halfTax}
          </span>

          <span>IGST ({acTaxable ? '5.0%' : '0%'}):</span>
          <span>0.0</span>
          <span className="font-bold">Total Tax:</span>
          <span className="font-bold">{totalTax}</span>
        </div>
        <p>
          Place of Supply: {gstInfo.stateName}({gstInfo.stateCode}) &nbsp;&nbsp;&nbsp;
          State Name/Code of Supplier:{gstInfo.stateName}/{gstInfo.stateAlpha}
        </p>
      </div>

      {/* ==================== PAGE 2 OFFICIAL INSTRUCTIONS & CUSTOMER CARE ==================== */}
      <div className="border-t border-black pt-3 text-[10px] leading-[1.38] text-black space-y-2 print:break-before-page">
        <p className="font-bold underline underline-offset-2 text-[11px]">
          INSTRUCTIONS:
        </p>
        <ol className="list-decimal pl-5 space-y-1">
          {OFFICIAL_INSTRUCTIONS.map((inst, idx) => (
            <li key={idx}>{inst}</li>
          ))}
        </ol>

        <div className="pt-2 space-y-1">
          <p className="font-bold underline underline-offset-2 text-[11px]">
            Customer Care:
          </p>
          <ul className="list-disc pl-5 space-y-0.5">
            <li>
              For e-ticket booking, cancellation and refund assistance, please
              contact us at https://equery.irctc.co.in or call us at 14646 /
              08044647999 / 08035734999 (24*7 Hrs ; Language: Hindi or English).
            </li>
            <li>
              For Railway Enquiries as well as for giving suggestions/filing
              complaints on Rail Madad, please contact us at 139 or SMS RAIL to
              139.
            </li>
            <li>
              For e-catering , to book and get food delivered on your train berth
              , please contact us at 1323 (24*7 Hrs Toll Free) or log on to
              www.ecatering.irctc.co.in.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
