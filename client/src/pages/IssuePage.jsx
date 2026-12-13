import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Ticket,
  TrainFront,
  Users,
  MapPin,
  CalendarRange,
  Check,
  Archive,
} from 'lucide-react';
import Step2RouteTrain from '../components/issue/Step2RouteTrain.jsx';
import Step3PassengerDetails from '../components/issue/Step3PassengerDetails.jsx';
import Step4TicketPrint from '../components/issue/Step4TicketPrint.jsx';
import TicketStoreList from '../components/issue/TicketStoreList.jsx';

const STEPS = [
  { id: 1, label: 'Ticket Type' },
  { id: 2, label: 'Route & Train' },
  { id: 3, label: 'Passenger & ID' },
  { id: 4, label: 'Issue & Print' },
];

const TICKET_TYPES = [
  {
    id: 'RESERVED',
    title: 'Reserved Ticket',
    tag: 'IRCTC ERS · Counter PRS',
    description:
      'Confirmed berth/seat booking with PNR. Supports General, Tatkal, Premium Tatkal, Ladies & Senior Citizen quotas.',
    icon: TrainFront,
    printFormat: 'A4 E-Ticket / PRS Counter Slip',
  },
  {
    id: 'GENERAL',
    title: 'Unreserved / General',
    tag: 'UTS Counter · App',
    description:
      'Point-to-point unreserved journey ticket with 3-hour boarding window. No seat allocation.',
    icon: Users,
    printFormat: '80mm Monochrome Thermal Slip',
  },
  {
    id: 'PLATFORM',
    title: 'Platform Ticket',
    tag: 'Station Entry · 2 Hrs',
    description:
      'Short-duration station platform entry pass valid for 2 hours from time of issuance.',
    icon: MapPin,
    printFormat: '80mm Monochrome Thermal Slip',
  },
  {
    id: 'SEASON',
    title: 'Season Pass (MST / QST)',
    tag: 'Daily Commuter · 1–3 Months',
    description:
      'Monthly or quarterly fixed-route commuter pass with Govt ID binding and validity lock.',
    icon: CalendarRange,
    printFormat: 'Counter Pass / Thermal Slip',
  },
];

const QUOTAS = [
  { code: 'GN', label: 'General (GN)' },
  { code: 'TQ', label: 'Tatkal (TQ)' },
  { code: 'PT', label: 'Premium Tatkal (PT)' },
  { code: 'LD', label: 'Ladies (LD)' },
  { code: 'SS', label: 'Senior Citizen (SS)' },
];

const PRINT_MODES = [
  { id: 'ERS', label: 'Online E-Ticket (IRCTC / Partner A4)' },
  { id: 'PRS', label: 'Station Counter PRS Slip' },
];

const TODAY_ISO = new Date().toISOString().slice(0, 10);

export default function IssuePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const ticketIdFromUrl = searchParams.get('ticketId');

  const [viewMode, setViewMode] = useState(ticketIdFromUrl ? 'book' : 'book');
  const [viewingTicketId, setViewingTicketId] = useState(ticketIdFromUrl || null);
  const [currentStep, setCurrentStep] = useState(ticketIdFromUrl ? 4 : 1);

  useEffect(() => {
    if (ticketIdFromUrl) {
      setViewingTicketId(ticketIdFromUrl);
      setViewMode('book');
      setCurrentStep(4);
    }
  }, [ticketIdFromUrl]);
  const [booking, setBooking] = useState({
    ticketType: 'RESERVED',
    quota: 'GN',
    printMode: 'ERS',
    fromCode: 'SC',
    toCode: 'BZA',
    journeyDate: TODAY_ISO,
    trainNumber: '12728',
    travelClass: '3A',
    bookingStatus: 'AUTO',
    utsTrainType: 'MAIL_EXP',
    utsJourneyType: 'SINGLE',
    viaStation: 'KZJ',
    platformStation: 'SC',
    seasonDuration: 'MONTHLY',
    seasonClass: 'II',
    seasonChannel: 'ONLINE',
    unitFare: 0,
    totalFare: 0,
    passengers: [{ name: 'Kiran Kumar', age: '26', gender: 'M', berthPref: 'LB' }],
    idType: 'Aadhaar Card',
    idLast4: '4821',
    adults: 1,
    children: 0,
  });

  const selectedMeta = TICKET_TYPES.find((t) => t.id === booking.ticketType);

  return (
    <main className="min-h-screen bg-white">
      {/* Phase 1 Title Header */}
      <section className="no-print w-full px-6 sm:px-10 lg:px-14 py-10 sm:py-12 bg-[#f8fbfb] border-b border-slate-200/80">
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
                Railway Ticket Booking &amp;{' '}
                <span className="text-[#ea5e13]">Cryptographic Issuance</span>
              </h1>
              <p className="text-base text-slate-600 leading-relaxed">
                Unified CRIS / IRCTC core issuance — choose your ticket
                category, enter journey &amp; passenger details, and generate a
                tamper-proof printable ticket.
              </p>
            </div>
          </div>

          <div className="flex flex-col md:items-end gap-4 shrink-0">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-[4px] bg-[#e6f3f2] text-[#0f4c5c] text-xs font-semibold tracking-wider uppercase">
              <Ticket className="w-3.5 h-3.5" />
              Phase 01 · Ticket Issuance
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

      {/* Booking Flow Container */}
      <section className="print-container w-full px-6 sm:px-10 lg:px-14 py-10 sm:py-12">
        <div className="print-container max-w-7xl mx-auto space-y-10">
          {/* Mode Switcher: Book New Ticket | Issued Tickets Store */}
          <div className="no-print flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="inline-flex rounded-[5px] border border-slate-300 bg-white p-1 gap-1">
              <button
                type="button"
                onClick={() => {
                  if (viewingTicketId || currentStep === 4) {
                    setCurrentStep(1);
                  }
                  setViewMode('book');
                  setViewingTicketId(null);
                  if (ticketIdFromUrl) setSearchParams({});
                }}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-[4px] text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === 'book'
                    ? 'bg-[#0f4c5c] text-white'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Ticket className="w-3.5 h-3.5" />
                Book New Ticket
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('store');
                  if (ticketIdFromUrl) setSearchParams({});
                }}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-[4px] text-xs font-semibold transition-colors cursor-pointer ${
                  viewMode === 'store'
                    ? 'bg-[#0f4c5c] text-white'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Archive className="w-3.5 h-3.5" />
                Ticket Store
              </button>
            </div>
          </div>

          {viewMode === 'store' ? (
            <TicketStoreList
              onOpenTicket={(id) => {
                setViewingTicketId(id);
                setViewMode('book');
                setCurrentStep(4);
              }}
              onBookNew={() => {
                setViewingTicketId(null);
                setViewMode('book');
                setCurrentStep(1);
              }}
            />
          ) : (
            <>
              {/* Clean 4-Step Progress Bar */}
              <nav aria-label="Booking progress" className="no-print border-b border-slate-200 pb-6">
            <ol className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {STEPS.map((step) => {
                const isActive = step.id === currentStep;
                const isDone = step.id < currentStep;
                return (
                  <li
                    key={step.id}
                    className={`flex items-center gap-3 px-4 py-3 rounded-lg border transition-colors ${
                      isActive
                        ? 'border-[#0f4c5c] bg-[#f4faf9]'
                        : isDone
                        ? 'border-emerald-200 bg-emerald-50/50'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                        isActive
                          ? 'bg-[#0f4c5c] text-white'
                          : isDone
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {isDone ? <Check className="w-3.5 h-3.5" /> : step.id}
                    </span>
                    <span
                      className={`text-sm font-semibold ${
                        isActive
                          ? 'text-[#09323d]'
                          : isDone
                          ? 'text-emerald-800'
                          : 'text-slate-400'
                      }`}
                    >
                      {step.label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </nav>

          {/* ==================== STEP 1: TICKET TYPE SELECTION ==================== */}
          {currentStep === 1 && (
            <div className="space-y-8">
              <div className="space-y-1.5">
                <h2 className="text-2xl font-bold text-[#09323d]">
                  Step 1 · Select Ticket Type
                </h2>
                <p className="text-sm text-slate-600">
                  All tickets are cryptographically signed by the central CRIS /
                  IRCTC engine regardless of booking mode.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
                {TICKET_TYPES.map((type) => {
                  const Icon = type.icon;
                  const active = booking.ticketType === type.id;
                  return (
                    <button
                      key={type.id}
                      type="button"
                      onClick={() =>
                        setBooking((prev) => ({
                          ...prev,
                          ticketType: type.id,
                        }))
                      }
                      className={`text-left flex flex-col justify-between rounded-lg border p-6 transition-colors cursor-pointer ${
                        active
                          ? 'border-[#0f4c5c] bg-[#f4faf9] ring-1 ring-[#0f4c5c]'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <div
                            className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                              active
                                ? 'bg-[#0f4c5c] text-white'
                                : 'bg-slate-100 text-[#0f4c5c]'
                            }`}
                          >
                            <Icon className="w-5 h-5" strokeWidth={1.9} />
                          </div>
                          {active && (
                            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-[3px] bg-[#ea5e13] text-white">
                              Selected
                            </span>
                          )}
                        </div>

                        <div className="space-y-1">
                          <h3 className="text-lg font-bold text-[#09323d]">
                            {type.title}
                          </h3>
                          <p className="text-xs font-semibold text-[#0c7a72]">
                            {type.tag}
                          </p>
                        </div>

                        <p className="text-sm text-slate-600 leading-relaxed">
                          {type.description}
                        </p>
                      </div>

                      <div className="pt-4 mt-5 border-t border-slate-200/70 text-xs font-medium text-slate-500">
                        Format: {type.printFormat}
                      </div>
                    </button>
                  );
                })}
              </div>

              {booking.ticketType === 'RESERVED' && (
                <div className="rounded-lg border border-slate-200 bg-[#f8fbfb] p-6 sm:p-7 space-y-6">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <div className="space-y-3">
                      <label className="block text-sm font-bold text-[#09323d]">
                        Reservation Quota
                      </label>
                      <div className="flex flex-wrap gap-2.5">
                        {QUOTAS.map((q) => {
                          const selected = booking.quota === q.code;
                          return (
                            <button
                              key={q.code}
                              type="button"
                              onClick={() =>
                                setBooking((prev) => ({
                                  ...prev,
                                  quota: q.code,
                                }))
                              }
                              className={`px-3.5 py-2 rounded-[4px] text-xs font-semibold border transition-colors cursor-pointer ${
                                selected
                                  ? 'bg-[#0f4c5c] border-[#0f4c5c] text-white'
                                  : 'bg-white border-slate-200 text-slate-700 hover:border-[#0f4c5c]/50'
                              }`}
                            >
                              {q.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-3">
                      <label className="block text-sm font-bold text-[#09323d]">
                        Official Print Output
                      </label>
                      <div className="flex flex-wrap gap-2.5">
                        {PRINT_MODES.map((m) => {
                          const selected = booking.printMode === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() =>
                                setBooking((prev) => ({
                                  ...prev,
                                  printMode: m.id,
                                }))
                              }
                              className={`px-3.5 py-2 rounded-[4px] text-xs font-semibold border transition-colors cursor-pointer ${
                                selected
                                  ? 'bg-[#ea5e13] border-[#ea5e13] text-white'
                                  : 'bg-white border-slate-200 text-slate-700 hover:border-[#ea5e13]/50'
                              }`}
                            >
                              {m.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100">
                <p className="text-sm text-slate-500">
                  Selected:{' '}
                  <strong className="text-[#09323d]">{selectedMeta?.title}</strong>
                  {booking.ticketType === 'RESERVED' && (
                    <>
                      {' '}
                      · Quota{' '}
                      <strong className="text-[#0f4c5c]">{booking.quota}</strong> ·{' '}
                      <strong className="text-[#ea5e13]">
                        {booking.printMode}
                      </strong>
                    </>
                  )}
                </p>

                <button
                  type="button"
                  onClick={() => setCurrentStep(2)}
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-[4px] bg-[#0f4c5c] hover:bg-[#09323d] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  Continue to Route &amp; Train
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ==================== STEP 2: ROUTE & TRAIN SELECTION ==================== */}
          {currentStep === 2 && (
            <Step2RouteTrain
              booking={booking}
              setBooking={setBooking}
              onBack={() => setCurrentStep(1)}
              onNext={(unitFare) => {
                setBooking((prev) => ({ ...prev, unitFare }));
                setCurrentStep(3);
              }}
            />
          )}

          {/* ==================== STEP 3: PASSENGER & ID BINDING ==================== */}
          {currentStep === 3 && (
            <Step3PassengerDetails
              booking={booking}
              setBooking={setBooking}
              onBack={() => setCurrentStep(2)}
              onNext={(totalFare) => {
                setBooking((prev) => ({ ...prev, totalFare }));
                setCurrentStep(4);
              }}
            />
          )}

          {/* ==================== STEP 4: REAL BACKEND SIGNING & OFFICIAL PRINT ==================== */}
          {currentStep === 4 && (
            <Step4TicketPrint
              key={viewingTicketId || 'new-ticket'}
              booking={booking}
              existingTicketId={viewingTicketId}
              onOpenStore={() => {
                setViewingTicketId(null);
                setViewMode('store');
                if (ticketIdFromUrl) setSearchParams({});
              }}
              onReset={() => {
                setViewingTicketId(null);
                if (ticketIdFromUrl) setSearchParams({});
                setCurrentStep(1);
              }}
            />
          )}
            </>
          )}
        </div>
      </section>
    </main>
  );
}
