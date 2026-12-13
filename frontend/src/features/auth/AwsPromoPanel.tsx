"use client";

interface AwsPromoPanelProps {
  onFillIamDemo?: () => void;
}

export function AwsPromoPanel({ onFillIamDemo }: AwsPromoPanelProps) {
  return (
    <aside
      aria-label="Route 53 Sandbox overview"
      className="relative flex h-[380px] w-full max-w-[570px] flex-col justify-center overflow-hidden bg-[#000000] px-8 py-10 text-white sm:h-[450px] sm:px-12"
    >
      {/* Curved warm amber/orange light-streak backdrop inspired by AWS Sign-In */}
      <svg
        aria-hidden="true"
        viewBox="0 0 570 450"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <radialGradient id="amberGlow" cx="78%" cy="18%" r="72%">
            <stop offset="0%" stopColor="#fef08a" stopOpacity="0.95" />
            <stop offset="22%" stopColor="#f59e0b" stopOpacity="0.72" />
            <stop offset="52%" stopColor="#9a3412" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="streak1" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#000000" stopOpacity="0" />
            <stop offset="50%" stopColor="#ea580c" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#fde047" stopOpacity="0.85" />
          </linearGradient>
        </defs>
        <rect width="570" height="450" fill="#000000" />
        <rect width="570" height="310" fill="url(#amberGlow)" />
        <path
          d="M-30 270 Q 260 220 580 15"
          stroke="url(#streak1)"
          strokeWidth="22"
          fill="none"
        />
        <path
          d="M30 295 Q 300 245 585 45"
          stroke="url(#streak1)"
          strokeWidth="9"
          fill="none"
          opacity="0.8"
        />
        <path
          d="M90 315 Q 340 265 590 78"
          stroke="#fb923c"
          strokeWidth="3"
          fill="none"
          opacity="0.65"
        />
        <rect y="280" width="570" height="170" fill="#000000" opacity="0.82" />
      </svg>

      {/* Main copy */}
      <div className="relative z-10 max-w-[360px]">
        <h2 className="text-[28px] font-bold leading-tight tracking-tight text-white sm:text-[32px]">
          Route 53 Sandbox
        </h2>
        <p className="mt-3 text-[16px] leading-snug text-[#f1f5f9] sm:text-[18px]">
          Route 53 Sandbox is the easiest way to test Hosted Zones and DNS records locally
        </p>

        <div className="mt-6">
          <button
            type="button"
            onClick={onFillIamDemo}
            className="inline-flex cursor-pointer items-center gap-1.5 border border-white bg-black/40 px-4 py-2 text-[13px] font-semibold text-white transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff9900]"
          >
            <span>Fill IAM demo</span>
            <span aria-hidden="true">&raquo;</span>
          </button>
        </div>
      </div>

      {/* White line-art DNS node illustration in bottom-right corner */}
      <svg
        aria-hidden="true"
        viewBox="0 0 180 145"
        className="pointer-events-none absolute right-5 bottom-4 z-10 h-[120px] w-[150px] sm:right-8 sm:bottom-5 sm:h-[140px] sm:w-[175px]"
        fill="none"
      >
        <line x1="12" y1="132" x2="148" y2="132" stroke="#ffffff" strokeWidth="1.75" />
        <line x1="154" y1="132" x2="162" y2="132" stroke="#ffffff" strokeWidth="1.75" />
        <line x1="168" y1="132" x2="173" y2="132" stroke="#ffffff" strokeWidth="1.75" />

        {/* Central DNS server/bot node */}
        <line x1="88" y1="16" x2="88" y2="28" stroke="#ffffff" strokeWidth="1.75" />
        <circle cx="88" cy="14" r="2.2" fill="#ffffff" />
        <rect x="62" y="28" width="52" height="38" rx="14" stroke="#ffffff" strokeWidth="1.8" fill="#000000" />
        <path d="M73 46 C73 41, 82 41, 82 46 Z" stroke="#ffffff" strokeWidth="1.6" />
        <path d="M94 46 C94 41, 103 41, 103 46 Z" stroke="#ffffff" strokeWidth="1.6" />
        <path d="M74 54 Q88 61 102 54" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />

        {/* Body */}
        <rect x="69" y="72" width="38" height="36" rx="4" stroke="#ffffff" strokeWidth="1.8" fill="#000000" />
        <circle cx="88" cy="90" r="8" stroke="#ffffff" strokeWidth="1.6" />
        <circle cx="88" cy="90" r="2.8" stroke="#ffffff" strokeWidth="1.6" />

        {/* Thumbs-up arm */}
        <path d="M107 84 L124 84 L128 74 C129 70, 134 71, 134 75 L133 82 L139 82 C142 82, 142 87, 139 88 L138 95 C137 98, 134 99, 130 99 L107 95" stroke="#ffffff" strokeWidth="1.7" strokeLinejoin="round" fill="#000000" />
        {/* Left arm */}
        <path d="M69 82 L54 92 L58 100 L69 95" stroke="#ffffff" strokeWidth="1.7" strokeLinejoin="round" fill="#000000" />

        {/* Base/legs */}
        <line x1="79" y1="108" x2="75" y2="132" stroke="#ffffff" strokeWidth="1.8" />
        <line x1="97" y1="108" x2="101" y2="132" stroke="#ffffff" strokeWidth="1.8" />
      </svg>
    </aside>
  );
}
