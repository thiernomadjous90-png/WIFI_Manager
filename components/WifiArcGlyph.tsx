import type { ReactElement } from "react";

type WifiArcGlyphProps = {
  readonly className?: string;
};

// NOTE: seul élément animé de la page admin (rules.md #4 esprit — un seul
// moment orchestré plutôt que des transitions dispersées partout). Respecte
// prefers-reduced-motion via la variante Tailwind motion-reduce:.
export function WifiArcGlyph({ className }: WifiArcGlyphProps): ReactElement {
  return (
    <svg
      viewBox="0 0 200 160"
      fill="none"
      aria-hidden="true"
      className={`motion-safe:animate-pulse motion-reduce:animate-none ${className ?? ""}`}
    >
      <path d="M20 140 A80 80 0 0 1 180 140" stroke="currentColor" strokeWidth="3" />
      <path d="M50 140 A50 50 0 0 1 150 140" stroke="currentColor" strokeWidth="3" />
      <path d="M80 140 A20 20 0 0 1 120 140" stroke="currentColor" strokeWidth="3" />
      <circle cx="100" cy="140" r="6" fill="currentColor" />
    </svg>
  );
}
