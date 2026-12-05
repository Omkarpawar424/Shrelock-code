function DetectiveSilhouette() {
  return (
    <div className="mascot-wrapper">
      <div className="mascot-bubble">Need help? I'm Sherlock!</div>
      <svg
        className="detective-silhouette"
        width="160"
        height="200"
        viewBox="0 0 160 200"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Body */}
        <rect x="45" y="90" width="70" height="80" rx="20" fill="url(#bodyGradient)" />

        {/* Head */}
        <rect x="35" y="30" width="90" height="70" rx="26" fill="url(#bodyGradient)" />

        {/* Hat */}
        <path d="M40 40 Q40 12 80 12 Q120 12 120 40 L125 46 Q80 34 35 46 Z" fill="url(#hatGradient)" />
        <rect x="30" y="42" width="20" height="10" rx="4" fill="url(#hatGradient)" />
        <rect x="110" y="42" width="20" height="10" rx="4" fill="url(#hatGradient)" />

        {/* Glowing eyes */}
        <circle cx="62" cy="65" r="7" fill="#d4a24c" opacity="0.9">
          <animate attributeName="opacity" values="0.5;1;0.5" dur="2.5s" repeatCount="indefinite" />
        </circle>
        <circle cx="98" cy="65" r="7" fill="#d4a24c" opacity="0.9">
          <animate attributeName="opacity" values="0.5;1;0.5" dur="2.5s" repeatCount="indefinite" />
        </circle>

        {/* Magnifying glass */}
        <circle cx="128" cy="130" r="16" stroke="#d4a24c" strokeWidth="4" fill="rgba(212,162,76,0.1)" />
        <line x1="139" y1="141" x2="150" y2="152" stroke="#d4a24c" strokeWidth="5" strokeLinecap="round" />
        <rect x="112" y="112" width="14" height="30" rx="6" fill="url(#bodyGradient)" />

        <defs>
          <linearGradient id="bodyGradient" x1="0" y1="0" x2="0" y2="200" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#343a4d" />
            <stop offset="100%" stopColor="#181a24" />
          </linearGradient>
          <linearGradient id="hatGradient" x1="0" y1="0" x2="0" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3a4055" />
            <stop offset="100%" stopColor="#20222e" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}

export default DetectiveSilhouette;