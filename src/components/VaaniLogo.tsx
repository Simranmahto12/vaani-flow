export default function VaaniLogo({ size = 36 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Vaani Flow logo"
      className="shrink-0 shadow-sm"
    >
      <defs>
        <linearGradient id="vfBgInline" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="55%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#2563EB" />
        </linearGradient>
        <linearGradient id="vfWaveInline" x1="16" y1="18" x2="48" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#BFDBFE" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#vfBgInline)" />
      <path
        d="M18 22L28.5 43C29.6 45.2 32.4 45.2 33.5 43L44 22"
        stroke="url(#vfWaveInline)"
        strokeWidth="5.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M31 19V31" stroke="#34D399" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M13 28V35" stroke="#93C5FD" strokeWidth="3.2" strokeLinecap="round" opacity="0.85" />
      <path d="M51 28V35" stroke="#93C5FD" strokeWidth="3.2" strokeLinecap="round" opacity="0.85" />
    </svg>
  );
}
