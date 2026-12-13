/** Marca PlanejaDu: casa com telhado em teal sobre um quadrado navy, com check de "planejado". */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" role="img" aria-label="PlanejaDu" className="shrink-0">
      <defs>
        <linearGradient id="pdBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#24375F" />
          <stop offset="1" stopColor="#152138" />
        </linearGradient>
        <linearGradient id="pdBody" x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="#13928C" />
          <stop offset="1" stopColor="#0A5A5C" />
        </linearGradient>
        <linearGradient id="pdRoof" x1="0" y1="0" x2="1" y2="0.6">
          <stop offset="0" stopColor="#56D6CB" />
          <stop offset="1" stopColor="#23A79F" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="112" fill="url(#pdBg)" />
      <path d="M96 258 256 120l160 138" fill="none" stroke="url(#pdRoof)" strokeWidth="34" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M142 240v152a22 22 0 0 0 22 22h184a22 22 0 0 0 22-22V240L256 150Z" fill="url(#pdBody)" />
      <path d="m196 300 44 44 80-92" fill="none" stroke="#fff" strokeWidth="32" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
