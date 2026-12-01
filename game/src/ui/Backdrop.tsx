// Menu backdrop: deep arena navy + racing stripes, halftone, a slow sunburst
// and drifting embers. Tinted per-screen via `hue`. No blur-blobs.
const EMBERS = Array.from({ length: 14 }, (_, i) => {
  const r = (n: number) => { const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return x - Math.floor(x); };
  return { left: r(1) * 100, delay: r(2) * 12, dur: 9 + r(3) * 10, size: 2 + r(4) * 4, drift: (r(5) - 0.5) * 120, a: 0.35 + r(6) * 0.5, warm: r(7) > 0.35 };
});

export function Backdrop({ hue = 0 }: { hue?: number }) {
  const tint = `hsl(${(38 + hue) % 360} 95% 58%)`;
  const tint2 = `hsl(${(200 + hue) % 360} 90% 60%)`;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" style={{ background: 'linear-gradient(160deg, #1b1440 0%, #0e0a24 55%, #070512 100%)' }}>
      {/* sunburst from upper right — kept modest so the rotating layer stays small */}
      <div className="rays" style={{ width: '92vmax', height: '92vmax', right: '-40vmax', top: '-46vmax', ['--ray-col' as string]: `color-mix(in srgb, ${tint} 14%, transparent)`, animationDuration: '44s' }} />
      {/* livery bands */}
      <div className="absolute inset-0" style={{ background: `linear-gradient(115deg, transparent 0 62%, color-mix(in srgb, ${tint} 9%, transparent) 62% 72%, transparent 72% 78%, color-mix(in srgb, ${tint2} 7%, transparent) 78% 83%, transparent 83%)` }} />
      <div className="bg-stripes absolute inset-0" />
      <div className="bg-halftone bg-gridfade absolute inset-0" />
      {/* embers */}
      {EMBERS.map((e, i) => (
        <i key={i} className="absolute rounded-full" style={{ left: e.left + '%', bottom: '-2vh', width: e.size, height: e.size, background: e.warm ? '#ffb347' : '#7ad8ff', boxShadow: `0 0 ${e.size * 2.5}px ${e.warm ? '#ff9a3a' : '#5ec8ff'}`, animation: `emberup ${e.dur}s linear ${e.delay}s infinite`, ['--em-x' as string]: e.drift + 'px', ['--em-a' as string]: e.a }} />
      ))}
      {/* vignette */}
      <div className="absolute inset-0" style={{ background: 'radial-gradient(110% 95% at 50% 42%, transparent 52%, rgba(2,1,10,0.6) 100%)' }} />
    </div>
  );
}
