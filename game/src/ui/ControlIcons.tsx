// Touch-control glyphs: chunky outlined game icons, drawn on a 32px grid.
// White faces + ink outlines + per-button accent so they read at any size.
import type { Action } from '../engine/types';

const INK = '#16121f';

interface P { size: number; col: string }

function AttackGlyph({ size, col }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden style={{ filter: 'drop-shadow(0 2px 0 rgba(0,0,0,0.4))' }}>
      {/* slash arc */}
      <path d="M17 4 Q25 2.5 28.5 9.5" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity="0.75" />
      {/* blade */}
      <path d="M27.5 4.5 L27.5 9 L14.5 22 L10 17.5 Z" fill="#fff" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M25.2 7 L13.2 19" stroke={col} strokeWidth="1.8" strokeLinecap="round" />
      {/* guard */}
      <path d="M6.5 16.5 L15.5 25.5" stroke={INK} strokeWidth="5.4" strokeLinecap="round" />
      <path d="M7.5 17.5 L14.5 24.5" stroke={col} strokeWidth="2.4" strokeLinecap="round" />
      {/* grip + pommel */}
      <path d="M9.5 21.5 L5.5 25.5" stroke={INK} strokeWidth="5.4" strokeLinecap="round" />
      <path d="M9.5 21.5 L5.5 25.5" stroke="#8a5a3a" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="4.6" cy="26.4" r="2.1" fill={col} stroke={INK} strokeWidth="1.8" />
    </svg>
  );
}

function SpecialGlyph({ size, col }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden style={{ filter: 'drop-shadow(0 2px 0 rgba(0,0,0,0.4))' }}>
      <path d="M16 2.5 L19.2 12.8 L29.5 16 L19.2 19.2 L16 29.5 L12.8 19.2 L2.5 16 L12.8 12.8 Z" fill="#fff" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M16 9 L17.9 14.1 L23 16 L17.9 17.9 L16 23 L14.1 17.9 L9 16 L14.1 14.1 Z" fill={col} />
      <circle cx="26" cy="6" r="1.7" fill="#fff" stroke={INK} strokeWidth="1.4" />
      <circle cx="6.5" cy="25.5" r="1.4" fill="#fff" stroke={INK} strokeWidth="1.4" />
    </svg>
  );
}

function JumpGlyph({ size }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden style={{ filter: 'drop-shadow(0 2px 0 rgba(0,0,0,0.4))' }}>
      <path d="M7.5 17.5 L16 9 L24.5 17.5" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7.5 17.5 L16 9 L24.5 17.5" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7.5 25.5 L16 17 L24.5 25.5" fill="none" stroke={INK} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7.5 25.5 L16 17 L24.5 25.5" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" opacity="0.85" />
      <path d="M9 29.5 L12.5 29.5 M19.5 29.5 L23 29.5" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}

function ShieldGlyph({ size, col }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden style={{ filter: 'drop-shadow(0 2px 0 rgba(0,0,0,0.4))' }}>
      <path d="M16 2.8 L27 6.8 V15 C27 22 22.2 26.6 16 29.2 C9.8 26.6 5 22 5 15 V6.8 Z" fill="#fff" stroke={INK} strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M16 5.4 L24.6 8.6 V15 C24.6 20.4 20.9 24.2 16 26.4 C11.1 24.2 7.4 20.4 7.4 15 V8.6 Z" fill="none" stroke={col} strokeWidth="1.6" opacity="0.8" />
      <path d="M10.5 13 L16 17.8 L21.5 13" fill="none" stroke={col} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="16" cy="21.5" r="1.6" fill={col} />
    </svg>
  );
}

function GrabGlyph({ size, col }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden style={{ filter: 'drop-shadow(0 2px 0 rgba(0,0,0,0.4))' }}>
      {/* fingers */}
      {[8.2, 12.4, 16.6, 20.8].map((x, i) => (
        <rect key={i} x={x} y={5 + (i === 0 || i === 3 ? 2 : 0)} width="3.6" height={11 - (i === 0 || i === 3 ? 2 : 0)} rx="1.8" fill="#fff" stroke={INK} strokeWidth="1.9" />
      ))}
      {/* palm */}
      <path d="M8 14 H24.4 V20 C24.4 25 21 28 16.2 28 C11.4 28 8 25 8 20 Z" fill="#fff" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
      {/* thumb */}
      <ellipse cx="6.6" cy="18.4" rx="2.9" ry="4.4" transform="rotate(-24 6.6 18.4)" fill="#fff" stroke={INK} strokeWidth="2" />
      {/* palm detail */}
      <path d="M12 19.5 Q16 22 20.4 19.5" fill="none" stroke={col} strokeWidth="1.8" strokeLinecap="round" />
      {/* grab ticks */}
      <path d="M26.5 9 L28.8 6.8 M27.5 13.5 L30 12.6" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity="0.7" />
    </svg>
  );
}

function SmashGlyph({ size, col }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden style={{ filter: 'drop-shadow(0 2px 0 rgba(0,0,0,0.4))' }}>
      <path d="M16 2 L18.8 9 L25.5 4.8 L23.6 11.8 L30 13.8 L23.8 17 L27.2 23.8 L20.2 21.8 L18.2 29.8 L15 22.8 L8.2 27.2 L10.2 19.4 L2 16.4 L9.4 13 L6.2 6.2 L13.2 9.2 Z" fill="#fff" stroke={INK} strokeWidth="2.3" strokeLinejoin="round" />
      <circle cx="16" cy="16" r="4.6" fill={col} stroke={INK} strokeWidth="1.8" />
      <circle cx="14.8" cy="14.8" r="1.5" fill="#fff" />
    </svg>
  );
}

export function ActionGlyph({ a, size, col }: { a: Action } & P) {
  switch (a) {
    case 'attack': return <AttackGlyph size={size} col={col} />;
    case 'special': return <SpecialGlyph size={size} col={col} />;
    case 'jump': return <JumpGlyph size={size} col={col} />;
    case 'shield': return <ShieldGlyph size={size} col={col} />;
    case 'grab': return <GrabGlyph size={size} col={col} />;
    case 'smash': return <SmashGlyph size={size} col={col} />;
  }
}

/** Small directional chevron used on the analog stick ring. */
export function StickChevrons({ active }: { active: 'up' | 'down' | 'left' | 'right' | null }) {
  const col = (d: string) => (active === d ? '#ffc93a' : 'rgba(255,255,255,0.5)');
  const w = (d: string) => (active === d ? 3.4 : 2.2);
  return (
    <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
      <path d="M43 14 L50 7 L57 14" fill="none" stroke={col('up')} strokeWidth={w('up')} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M43 86 L50 93 L57 86" fill="none" stroke={col('down')} strokeWidth={w('down')} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14 43 L7 50 L14 57" fill="none" stroke={col('left')} strokeWidth={w('left')} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M86 43 L93 50 L86 57" fill="none" stroke={col('right')} strokeWidth={w('right')} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
