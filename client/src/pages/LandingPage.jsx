import { Link } from 'react-router-dom';
import {
  ArrowRight,
  QrCode,
  ScanLine,
  Server,
  KeyRound,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import HeroIllustration from '../components/HeroIllustration.jsx';
import Footer from '../components/Footer.jsx';

const PHASES = [
  {
    title: 'Ticket Issuance & Print',
    subtitle: 'IRCTC · Partners · PRS & UTS',
    description:
      'Issues official tickets with an Ed25519-signed QR (Level-H), a Manual Security Code fallback, and a hash-seeded Guilloche print layer.',
    cta: 'Open Phase 1',
    to: '/issue',
    icon: QrCode,
    accent: 'text-[#0f4c5c]',
    iconBg: 'bg-[#e6f3f2]',
    borderHover: 'hover:border-[#0f4c5c]/60',
    btnClass: 'bg-[#0f4c5c] hover:bg-[#09323d] text-white',
  },
  {
    title: 'TTE Scanner & Verify',
    subtitle: 'Online + Zero-Signal HHT',
    description:
      'Syncs active train manifests and cancellation lists to TTE devices. Verifies QR or Manual IDs in milliseconds to flag edits and duplicates.',
    cta: 'Open Phase 2',
    to: '/tte',
    icon: ScanLine,
    accent: 'text-[#ea5e13]',
    iconBg: 'bg-[#fdf0ea]',
    borderHover: 'hover:border-[#ea5e13]/60',
    btnClass: 'bg-[#ea5e13] hover:bg-[#cf510e] text-white',
  },
  {
    title: 'Central Audit Hub',
    subtitle: 'CRIS Core Registry',
    description:
      'Logs every TTE verification and offline sync batch in real time. Tracks ticket lifecycle, broadcasts revocations, and flags multi-coach alerts.',
    cta: 'Open Phase 3',
    to: '/central',
    icon: Server,
    accent: 'text-[#0f4c5c]',
    iconBg: 'bg-[#e6f3f2]',
    borderHover: 'hover:border-[#0f4c5c]/60',
    btnClass: 'bg-[#09323d] hover:bg-[#0f4c5c] text-white',
  },
];

const API_ENDPOINTS = [
  {
    method: 'POST',
    path: '/api/tickets/issue',
    purpose: 'Signs payload with Private Key & returns Level-H QR + Manual ID',
    badgeClass: 'bg-[#e6f3f2] text-[#0f4c5c]',
  },
  {
    method: 'GET',
    path: '/api/tte/manifest',
    purpose: 'Syncs Public Key, active train IDs & Cancelled Ticket List (CRL)',
    badgeClass: 'bg-slate-100 text-slate-700',
  },
  {
    method: 'POST',
    path: '/api/tickets/verify',
    purpose: 'Logs TTE check-in (live or offline batch) & flags duplicates',
    badgeClass: 'bg-[#fdf0ea] text-[#ea5e13]',
  },
  {
    method: 'POST',
    path: '/api/tickets/revoke',
    purpose: 'Blacklists cancelled/refunded tickets across all TTE devices',
    badgeClass: 'bg-red-50 text-red-700',
  },
];

export default function LandingPage() {
  return (
    <main className="bg-white">
      {/* ==================== HERO SECTION ==================== */}
      <section className="w-full min-h-[calc(100dvh-5rem)] sm:min-h-[calc(100dvh-5.5rem)] flex items-center px-6 sm:px-10 lg:px-14 py-14 border-b border-slate-100">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Left Content */}
          <div className="lg:col-span-6 space-y-8">
            <h1 className="text-4xl sm:text-5xl lg:text-[54px] xl:text-[60px] font-bold tracking-tight text-[#09323d] leading-[1.12]">
              Railway Tickets That{' '}
              <span className="text-[#ea5e13]">Cannot Be Forged</span> or
              Duplicated.
            </h1>

            <p className="text-lg sm:text-[19px] text-slate-600 leading-[1.7] max-w-2xl">
              Every ticket issued across IRCTC, Counter PRS, and UTS carries a
              cryptographic digital seal and tamper-evident print layer —
              verified by TTEs in milliseconds, online or completely offline.
            </p>

            <div className="pt-2">
              <Link
                to="/issue"
                className="inline-flex items-center gap-3 px-8 py-4 rounded-[4px] bg-[#0f4c5c] hover:bg-[#09323d] text-white text-base font-semibold transition-colors"
              >
                Get Started
                <ArrowRight className="w-5 h-5" />
              </Link>
            </div>
          </div>

          {/* Right Flat Valid vs Fraud Ticket Pair */}
          <div className="lg:col-span-6 flex items-center justify-center">
            <HeroIllustration />
          </div>
        </div>
      </section>

      {/* ==================== 3-PHASE PIPELINE & ROUTING ==================== */}
      <section className="w-full px-6 sm:px-10 lg:px-14 py-24 sm:py-28 lg:py-32 bg-[#f8fbfb] border-b border-slate-100">
        <div className="w-full space-y-14">
          <div className="max-w-2xl mx-auto text-center space-y-4">
            <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-[#09323d] leading-[1.18]">
              Three Connected Phases. One Security Core.
            </h2>
            <p className="text-base sm:text-lg text-slate-600 leading-[1.7]">
              Step into any stage of the TktGuard pipeline — from secure ticket
              issuance to offline TTE verification and central audit sync.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10 items-stretch">
            {PHASES.map((phase) => {
              const Icon = phase.icon;
              return (
                <div
                  key={phase.to}
                  className={`flex flex-col rounded-lg border border-slate-200 bg-white p-8 sm:p-9 transition-colors ${phase.borderHover}`}
                >
                  {/* Row 1: Icon + Title + Subtitle */}
                  <div className="flex items-start gap-4 min-h-[60px]">
                    <div
                      className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${phase.iconBg}`}
                    >
                      <Icon
                        className={`w-5 h-5 ${phase.accent}`}
                        strokeWidth={1.9}
                      />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xl font-bold text-[#09323d] leading-snug">
                        {phase.title}
                      </h3>
                      <p className="mt-1 text-xs font-semibold text-[#0c7a72] tracking-wide">
                        {phase.subtitle}
                      </p>
                    </div>
                  </div>

                  {/* Row 2: Description */}
                  <p className="mt-6 flex-1 text-[15px] text-slate-600 leading-[1.75]">
                    {phase.description}
                  </p>

                  {/* Row 3: Action Button */}
                  <div className="pt-7 mt-8 border-t border-slate-100">
                    <Link
                      to={phase.to}
                      className={`w-full inline-flex items-center justify-between px-5 py-3.5 rounded-[4px] text-sm font-semibold transition-colors ${phase.btnClass}`}
                    >
                      <span>{phase.cta}</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ==================== SERVICE, API & CRYPTOGRAPHIC KEYS ==================== */}
      <section className="w-full px-6 sm:px-10 lg:px-14 py-24 sm:py-28 lg:py-32 bg-white border-b border-slate-100">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Left: Service & Asymmetric Key Security */}
          <div className="lg:col-span-6 space-y-8">
            <div className="space-y-4">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#09323d] leading-[1.18]">
                One Security Service Across Every Ticketing Channel.
              </h2>
              <p className="text-base sm:text-lg text-slate-600 leading-[1.75]">
                TktGuard plugs directly into the CRIS / IRCTC core layer. Whether
                a passenger books on IRCTC, Ixigo, or a station UTS/PRS counter,
                every ticket receives the exact same cryptographic guarantee with
                zero printer replacement.
              </p>
            </div>

            {/* Asymmetric Key Pair Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="rounded-lg border border-slate-200 p-6 space-y-3 bg-[#f8fbfb]">
                <div className="w-10 h-10 rounded-lg bg-[#e6f3f2] flex items-center justify-center">
                  <KeyRound className="w-5 h-5 text-[#0f4c5c]" strokeWidth={1.9} />
                </div>
                <h3 className="text-base font-bold text-[#09323d]">
                  Private Signing Key
                </h3>
                <p className="text-sm text-slate-600 leading-[1.7]">
                  Stays locked inside the central CRIS server vault. Signs every
                  ticket payload using <span className="font-mono text-xs font-semibold text-[#0f4c5c]">Ed25519</span> before printing.
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 p-6 space-y-3 bg-[#f8fbfb]">
                <div className="w-10 h-10 rounded-lg bg-[#fdf0ea] flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5 text-[#ea5e13]" strokeWidth={1.9} />
                </div>
                <h3 className="text-base font-bold text-[#09323d]">
                  Public Verification Key
                </h3>
                <p className="text-sm text-slate-600 leading-[1.7]">
                  Distributed safely to TTE HHT devices for <span className="font-mono text-xs font-semibold text-[#ea5e13]">&lt;0.5ms</span> offline checks — cannot be used to forge tickets.
                </p>
              </div>
            </div>
          </div>

          {/* Right: Clean Middleware API Reference Card */}
          <div className="lg:col-span-6">
            <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
              <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Terminal className="w-4 h-4 text-[#0f4c5c]" />
                  <span className="text-sm font-bold text-[#09323d]">
                    Middleware Security API
                  </span>
                </div>
                <span className="font-mono text-xs font-semibold text-slate-500">
                  REST · JSON · ECC-H
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {API_ENDPOINTS.map((ep) => (
                  <div
                    key={ep.path}
                    className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded-[3px] ${ep.badgeClass}`}
                        >
                          {ep.method}
                        </span>
                        <code className="font-mono text-sm font-semibold text-[#09323d]">
                          {ep.path}
                        </code>
                      </div>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        {ep.purpose}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
