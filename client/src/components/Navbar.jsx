import { Link } from 'react-router-dom';
import { Ticket } from 'lucide-react';

export default function Navbar() {
  return (
    <header className="no-print sticky top-0 z-50 w-full bg-white/95 backdrop-blur-md border-b border-slate-100">
      <div className="w-full px-6 sm:px-10 h-20 sm:h-22 flex items-center justify-between gap-4">
        <Link
          to="/"
          className="inline-flex items-center focus:outline-none"
          aria-label="TktGuard Home"
        >
          <img
            src="/tktguard-logo.png"
            alt="TktGuard"
            className="h-12 sm:h-14 w-auto object-contain select-none"
          />
        </Link>

        <Link
          to="/issue"
          className="inline-flex items-center gap-2.5 px-7 py-3 rounded-[4px] bg-[#ea5e13] hover:bg-[#cf510e] text-white text-[15px] font-semibold tracking-wide transition-colors duration-150"
        >
          <Ticket className="w-4 h-4 text-white" />
          Issue Ticket
        </Link>
      </div>
    </header>
  );
}
