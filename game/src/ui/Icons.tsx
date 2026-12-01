// Hand-drawn SVG icon set — consistent 24px grid, round joins, 2.2 stroke.
// Replaces emoji glyphs across the whole UI.
import type { SVGProps } from 'react';

interface IconProps extends SVGProps<SVGSVGElement> { size?: number }

function Base({ size = 20, children, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden {...rest}>
      {children}
    </svg>
  );
}

export const SwordsIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M3.5 3.5 14 14" />
    <path d="M14 14l2.6 2.6" />
    <path d="M12.2 15.8 15.8 12.2" />
    <path d="M17.5 17.5 20 20" />
    <path d="M20.5 3.5 10 14" />
    <path d="M10 14l-2.6 2.6" />
    <path d="M8.2 12.2 11.8 15.8" />
    <path d="M6.5 17.5 4 20" />
    <path d="M3.5 3.5h2.2M3.5 3.5v2.2" strokeWidth={1.6} />
    <path d="M20.5 3.5h-2.2M20.5 3.5v2.2" strokeWidth={1.6} />
  </Base>
);

export const TimerIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx={12} cy={13.5} r={7.5} />
    <path d="M12 9.5v4l2.8 1.8" />
    <path d="M9.5 2.5h5" />
    <path d="M12 2.5v3" />
    <path d="M19 6l1.5 1.5" />
  </Base>
);

export const TargetIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx={12} cy={12} r={8.5} />
    <circle cx={12} cy={12} r={4.8} />
    <circle cx={12} cy={12} r={1.2} fill="currentColor" stroke="none" />
    <path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3" strokeWidth={1.8} />
  </Base>
);

export const GearIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx={12} cy={12} r={3.2} />
    <path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.9 1.9M16.6 16.6l1.9 1.9M18.5 5.5l-1.9 1.9M7.4 16.6l-1.9 1.9" />
    <circle cx={12} cy={12} r={7} strokeWidth={1.6} />
  </Base>
);

export const QuestionIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx={12} cy={12} r={9} />
    <path d="M9.2 9.2c.3-1.7 1.5-2.6 3-2.5 1.6.1 2.7 1.2 2.7 2.6 0 2.1-2.7 2.4-2.7 4.2" />
    <circle cx={12.1} cy={17} r={0.6} fill="currentColor" stroke="none" />
  </Base>
);

export const FilmIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x={2.5} y={4.5} width={19} height={15} rx={2.5} />
    <path d="M7 4.5v15M17 4.5v15" />
    <path d="M2.5 9h4.5M2.5 15h4.5M17 9h4.5M17 15h4.5" strokeWidth={1.7} />
    <path d="M10.7 10.2v3.6l3.1-1.8z" fill="currentColor" stroke="none" />
  </Base>
);

export const HomeIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M3.5 11 12 3.5 20.5 11" />
    <path d="M5.5 10v9.5h13V10" />
    <path d="M10 19.5v-5h4v5" />
  </Base>
);

export const UsersIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx={9} cy={8} r={3.4} />
    <path d="M3 20c.5-3.6 2.8-5.4 6-5.4s5.5 1.8 6 5.4" />
    <circle cx={17} cy={9} r={2.6} />
    <path d="M16.4 14.7c2.6.3 4.2 1.9 4.6 4.6" />
  </Base>
);

export const RefreshIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" />
    <path d="M19.8 3.5v3.7h-3.7" />
  </Base>
);

export const XIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Base>
);

export const ChevronLeftIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M14.5 5.5 8 12l6.5 6.5" />
  </Base>
);

export const ChevronRightIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M9.5 5.5 16 12l-6.5 6.5" />
  </Base>
);

export const PlayIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M7.5 5.2v13.6L19 12z" fill="currentColor" stroke="none" />
  </Base>
);

export const PauseIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x={6} y={4.5} width={4} height={15} rx={1.4} fill="currentColor" stroke="none" />
    <rect x={14} y={4.5} width={4} height={15} rx={1.4} fill="currentColor" stroke="none" />
  </Base>
);

export const WarningIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 3.5 22 20H2z" />
    <path d="M12 9.5v4.5" />
    <circle cx={12} cy={17} r={0.6} fill="currentColor" stroke="none" />
  </Base>
);

export const GamepadIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M7 7h10c3 0 4.8 2.4 4.8 5.4 0 2.6-1.4 4.6-3.2 4.6-1.5 0-2.2-1.6-3.6-1.6H9c-1.4 0-2.1 1.6-3.6 1.6-1.8 0-3.2-2-3.2-4.6C2.2 9.4 4 7 7 7z" />
    <path d="M7.5 10.2v3.6M5.7 12h3.6" strokeWidth={1.8} />
    <circle cx={15.4} cy={11} r={0.7} fill="currentColor" stroke="none" />
    <circle cx={18} cy={13} r={0.7} fill="currentColor" stroke="none" />
  </Base>
);

export const KeyboardIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x={2.5} y={6.5} width={19} height={11} rx={2} />
    <path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M6 13.5h.01M18 10h.01" strokeWidth={2.6} />
    <path d="M8.5 14h7" strokeWidth={1.8} />
  </Base>
);

export const TouchIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M9.5 11.5V5.8a1.8 1.8 0 0 1 3.6 0v5" />
    <path d="M13.1 10.2a1.7 1.7 0 0 1 3.3.6v.4a1.6 1.6 0 0 1 3.1.8c0 3.4-.7 5.4-1.9 6.9-.9 1.1-2.2 1.8-4.1 1.8-2.6 0-3.8-1.1-5.2-3.2L6 13.9c-.8-1.2.8-2.6 2-1.7l1.5 1.3" />
    <path d="M6.5 5.5a5 5 0 0 1 8.6-1" strokeWidth={1.6} />
  </Base>
);

export const SpeakerIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z" fill="currentColor" stroke="none" />
    <path d="M15 9a4.4 4.4 0 0 1 0 6" />
    <path d="M17.8 6.5a8.2 8.2 0 0 1 0 11" />
  </Base>
);

export const MonitorIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x={2.5} y={4} width={19} height={13} rx={2} />
    <path d="M9 20.5h6M12 17v3.5" />
  </Base>
);

export const TrophyIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M7 4h10v5.5a5 5 0 0 1-10 0z" />
    <path d="M7 5.5H3.5c0 3 1.5 4.7 3.7 5M17 5.5h3.5c0 3-1.5 4.7-3.7 5" />
    <path d="M12 14.5v3M8.5 20.5h7M9.5 17.5h5" />
  </Base>
);

export const DiceIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x={3.5} y={3.5} width={17} height={17} rx={3.5} />
    <circle cx={8.3} cy={8.3} r={0.8} fill="currentColor" stroke="none" />
    <circle cx={15.7} cy={8.3} r={0.8} fill="currentColor" stroke="none" />
    <circle cx={12} cy={12} r={0.8} fill="currentColor" stroke="none" />
    <circle cx={8.3} cy={15.7} r={0.8} fill="currentColor" stroke="none" />
    <circle cx={15.7} cy={15.7} r={0.8} fill="currentColor" stroke="none" />
  </Base>
);

export const FlagIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M5.5 21V3.5" />
    <path d="M5.5 4h12l-2.5 3.5L17.5 11h-12" fill="currentColor" stroke="none" />
    <path d="M5.5 4h12l-2.5 3.5L17.5 11h-12" />
  </Base>
);

export const BoltIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M13 2.5 4.5 13.5h6L11 21.5l8.5-11h-6z" fill="currentColor" stroke="none" />
  </Base>
);

export const GlobeIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx={12} cy={12} r={8.5} />
    <path d="M3.5 12h17M12 3.5c2.6 2.3 3.9 5.1 3.9 8.5s-1.3 6.2-3.9 8.5c-2.6-2.3-3.9-5.1-3.9-8.5s1.3-6.2 3.9-8.5Z" />
  </Base>
);

export const CopyIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x={8.5} y={8.5} width={11} height={11} rx={2} />
    <path d="M5.5 14.5h-1a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1" />
  </Base>
);

export const SearchIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx={10.5} cy={10.5} r={6.5} />
    <path d="m15.3 15.3 5.2 5.2" />
  </Base>
);

export const WifiIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M2.5 9.5C8 4.5 16 4.5 21.5 9.5M5.5 13c3.7-3.3 9.3-3.3 13 0M8.6 16.4c2-1.7 4.8-1.7 6.8 0" />
    <circle cx={12} cy={19.5} r={1.3} fill="currentColor" stroke="none" />
  </Base>
);

export const LinkIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M9.5 14.5 14.5 9.5M8 12l-2.8 2.8a3.8 3.8 0 0 0 5.4 5.4L13.4 17.4M10.6 6.6l2.8-2.8a3.8 3.8 0 0 1 5.4 5.4L16 12" />
  </Base>
);

export const SunIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx={12} cy={12} r={4.2} />
    <path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5 5l1.7 1.7M17.3 17.3 19 19M19 5l-1.7 1.7M6.7 17.3 5 19" />
  </Base>
);

export const MapIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Z" />
    <path d="M9 4v14M15 6v14" />
  </Base>
);

export const StarIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.2 6L12 16.7 6.5 19.6l1.2-6L3.2 9.4l6.1-.8L12 3Z" />
  </Base>
);

export const LockIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x={5} y={10.5} width={14} height={9.5} rx={2} />
    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    <circle cx={12} cy={15} r={1.3} fill="currentColor" stroke="none" />
  </Base>
);

export const KeyIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx={8} cy={15.5} r={4.5} />
    <path d="M11.2 12.3 20 3.5m-3.2 3.2 2.7 2.7m-5.9-.1 2.2 2.2" />
  </Base>
);

export const SparkleIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 3c.7 3.9 2.1 5.3 6 6-3.9.7-5.3 2.1-6 6-.7-3.9-2.1-5.3-6-6 3.9-.7 5.3-2.1 6-6Z" />
    <path d="M18.5 14.5c.3 1.7.9 2.3 2.6 2.6-1.7.3-2.3.9-2.6 2.6-.3-1.7-.9-2.3-2.6-2.6 1.7-.3 2.3-.9 2.6-2.6Z" strokeWidth={1.6} />
  </Base>
);
