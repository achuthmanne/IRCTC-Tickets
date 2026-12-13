import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="no-print w-full bg-[#f8fbfb] border-t border-slate-200/80 px-6 sm:px-10 lg:px-14 py-12">
      <div className="w-full flex flex-col md:flex-row md:items-center justify-between gap-8">
        <div className="space-y-3 max-w-md">
          <Link to="/" className="inline-flex items-center focus:outline-none">
            <img
              src="/tktguard-logo.png"
              alt="TktGuard"
              className="h-9 w-auto object-contain select-none"
            />
          </Link>
          <p className="text-sm text-slate-500 leading-relaxed">
            Cryptographic ticket issuance, tamper-evident print layers, and
            offline-first TTE verification across IRCTC, PRS, and UTS.
          </p>
        </div>

        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap items-center gap-6 sm:gap-8 text-sm font-semibold text-[#09323d]"
        >
          <Link to="/issue" className="hover:text-[#ea5e13] transition-colors">
            Phase 1 · Issue Ticket
          </Link>
          <Link to="/tte" className="hover:text-[#ea5e13] transition-colors">
            Phase 2 · TTE Scanner
          </Link>
          <Link to="/central" className="hover:text-[#ea5e13] transition-colors">
            Phase 3 · Central Hub
          </Link>
        </nav>
      </div>

      <div className="mt-10 pt-6 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-400">
        <span>© {new Date().getFullYear()} TktGuard · Anti-Counterfeit Railway Ticketing</span>
        <span className="font-mono">ED25519 · ECC-H · OFFLINE READY</span>
      </div>
    </footer>
  );
}
