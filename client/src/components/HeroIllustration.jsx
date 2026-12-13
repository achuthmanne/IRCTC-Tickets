import { CheckCircle2, ShieldAlert, QrCode, ArrowRight } from 'lucide-react';

export default function HeroIllustration() {
  return (
    <div className="w-full max-w-[540px] mx-auto py-4">
      <div className="flex flex-col gap-5">
        {/* 1. VALID TICKET — Green (Zig) */}
        <div className="w-full sm:w-[88%] self-start rounded-lg border border-emerald-600/35 bg-white overflow-hidden">
          <div className="px-4 py-2.5 bg-emerald-600 text-white flex items-center justify-between">
            <span className="font-mono text-[11px] font-semibold tracking-wider uppercase">
              Authentic · Cryptographic Seal
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] bg-white/15 text-white font-mono text-[11px] font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              VALID TICKET
            </span>
          </div>

          <div className="p-4 flex items-center justify-between gap-4">
            <div className="space-y-2 min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-xl font-bold text-slate-900">SC</span>
                <ArrowRight className="w-4 h-4 text-emerald-600" strokeWidth={2.4} />
                <span className="text-xl font-bold text-slate-900">BZA</span>
                <span className="text-xs text-slate-500 truncate">
                  12728 · Godavari Exp
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
                <span className="text-slate-500">
                  Seat:{' '}
                  <strong className="font-mono text-slate-900">S4 · 32</strong>
                </span>
                <span className="text-slate-500">
                  ID:{' '}
                  <strong className="font-mono text-slate-900">
                    IR-8F4K-92M7
                  </strong>
                </span>
              </div>

              <p className="font-mono text-[11px] text-emerald-700 font-semibold">
                ✓ Ed25519 Signature Verified
              </p>
            </div>

            <div className="pl-4 border-l border-dashed border-slate-200 flex flex-col items-center shrink-0">
              <div className="p-2 rounded border border-emerald-600/25 bg-emerald-50">
                <QrCode className="w-11 h-11 text-emerald-800" strokeWidth={1.6} />
              </div>
              <span className="mt-1 font-mono text-[9px] font-semibold text-emerald-700">
                ECC-H OK
              </span>
            </div>
          </div>
        </div>

        {/* 2. FRAUD TICKET — Red (Zag) */}
        <div className="w-full sm:w-[88%] self-end rounded-lg border border-red-600/35 bg-white overflow-hidden">
          <div className="px-4 py-2.5 bg-red-600 text-white flex items-center justify-between">
            <span className="font-mono text-[11px] font-semibold tracking-wider uppercase">
              Altered / Duplicated Print
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] bg-white/15 text-white font-mono text-[11px] font-semibold">
              <ShieldAlert className="w-3.5 h-3.5" />
              FRAUD TICKET
            </span>
          </div>

          <div className="p-4 flex items-center justify-between gap-4">
            <div className="space-y-2 min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-xl font-bold text-slate-400">SC</span>
                <ArrowRight className="w-4 h-4 text-red-500" strokeWidth={2.4} />
                <span className="text-xl font-bold text-slate-400">BZA</span>
                <span className="text-xs text-slate-400 truncate">
                  12728 · Godavari Exp
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
                <span className="text-slate-500">
                  Seat:{' '}
                  <strong className="font-mono text-red-600 line-through">
                    B2 · 14
                  </strong>
                </span>
                <span className="text-slate-500">
                  ID:{' '}
                  <strong className="font-mono text-slate-500">
                    IR-8F4K-92M7
                  </strong>
                </span>
              </div>

              <p className="font-mono text-[11px] text-red-600 font-semibold">
                ✕ Signature Mismatch · Duplicate Blocked
              </p>
            </div>

            <div className="pl-4 border-l border-dashed border-slate-200 flex flex-col items-center shrink-0">
              <div className="relative p-2 rounded border border-red-600/25 bg-red-50">
                <QrCode className="w-11 h-11 text-red-400" strokeWidth={1.6} />
                <span
                  aria-hidden="true"
                  className="absolute inset-0 flex items-center justify-center"
                >
                  <span className="w-12 h-0.5 bg-red-600 rotate-[-35deg] rounded" />
                </span>
              </div>
              <span className="mt-1 font-mono text-[9px] font-semibold text-red-600">
                SIG FAIL
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
