// The SKYFORGE ARENA logo: two stacked words with a thick ink stroke behind a
// hot gradient fill, an italic racing slant, and the signature cross-slash.
interface Props { className?: string; cross?: boolean; tag?: string }

function Word({ text, indent = false }: { text: string; indent?: boolean }) {
  return (
    <span className="relative block leading-[0.92]" style={{ marginLeft: indent ? '0.55em' : 0 }}>
      {/* stroke layer */}
      <span aria-hidden className="absolute inset-0" style={{ WebkitTextStroke: '0.16em #16121f', color: '#16121f', textShadow: '0 0.09em 0 #16121f, 0 0.16em 0.22em rgba(0,0,0,0.55)' }}>{text}</span>
      {/* fill layer */}
      <span className="relative" style={{ background: 'linear-gradient(180deg, #fffbe0 0%, #ffe27a 30%, #ffb02e 52%, #ff7a1f 72%, #ff3d55 100%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>{text}</span>
    </span>
  );
}

export function CrossSlash({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 200 200" className={className} style={style} aria-hidden>
      <g transform="rotate(18 100 100)">
        <path d="M100 6 L112 88 L194 100 L112 112 L100 194 L88 112 L6 100 L88 88 Z" fill="#ffc93a" stroke="#16121f" strokeWidth="7" strokeLinejoin="round" />
        <path d="M100 26 L109 91 L174 100 L109 109 L100 174 L91 109 L26 100 L91 91 Z" fill="#fff6d8" />
      </g>
    </svg>
  );
}

export function GameLogo({ className = '', cross = true, tag }: Props) {
  return (
    <div className={`relative inline-block ${className}`} style={{ transform: 'skewX(-6deg)' }}>
      {cross && <CrossSlash className="absolute -right-[0.5em] -top-[0.42em] h-[0.9em] w-[0.9em] opacity-95" style={{ filter: 'drop-shadow(0 4px 0 rgba(22,18,31,0.9))' }} />}
      <div className="font-display italic" style={{ fontSize: 'inherit' }}>
        <div style={{ fontSize: '0.52em', letterSpacing: '0.05em' }}><Word text="SKYFORGE" /></div>
        <div style={{ fontSize: '1em', letterSpacing: '0.015em' }}><Word text="ARENA" indent /></div>
      </div>
      {tag && (
        <div className="mt-[0.14em] inline-block border-2 border-[#16121f] bg-[#16121f] px-[0.5em] py-[0.12em] font-ui text-[0.16em] font-bold uppercase tracking-[0.34em] text-amber-300" style={{ transform: 'skewX(6deg)', boxShadow: '0 3px 0 rgba(22,18,31,0.8)' }}>
          {tag}
        </div>
      )}
    </div>
  );
}
