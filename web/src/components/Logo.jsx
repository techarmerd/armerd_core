// The Armerd mark: a bold, crossbar-less "Λ" (an A reduced to its two strokes and a peak).
// Drawn from the brand artwork as a single path, so it stays sharp at any size. Colour comes from
// currentColor, so it drops into the ink sidebar, the light shop header, or on lime.
export const LOGO_LIME = '#c6ff00';

export function Mark({ className, ...rest }) {
  return (
    <svg viewBox="0 0 294 381" className={className} aria-hidden="true" preserveAspectRatio="xMidYMid meet" {...rest}>
      <path d="M147 0 L294 381 L242 381 L147 92 L51 381 L0 381 Z" fill="currentColor" />
    </svg>
  );
}
