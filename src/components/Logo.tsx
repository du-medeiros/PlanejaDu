/** Marca PlanejaDu: casa com telhado em teal sobre um quadrado navy, com check de "planejado". */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" role="img" aria-label="PlanejaDu" className="shrink-0">
      <rect width="512" height="512" rx="112" fill="#1B2A4A" />
      <path d="M96 258 256 120l160 138" fill="none" stroke="#2FB5AC" strokeWidth="34" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M142 240v152a22 22 0 0 0 22 22h184a22 22 0 0 0 22-22V240L256 150Z" fill="#0D6E6E" />
      <path d="m196 300 44 44 80-92" fill="none" stroke="#fff" strokeWidth="32" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
