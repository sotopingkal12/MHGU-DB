import React from 'react';
import type { ArmorPart, WeaponClassKey } from '../types/mhgu';

interface IconProps {
  className?: string;
  size?: number;
}

const baseProps = (size: number, className: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.65,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className,
  'aria-hidden': true,
});

/** Cohesive 24x24 geometric industrial icons for all 14 MHGU weapon classes */
export const WeaponIcon: React.FC<IconProps & { type: WeaponClassKey }> = ({
  type,
  size = 20,
  className = '',
}) => {
  const p = baseProps(size, className);
  switch (type) {
    case 'gs':
      return (
        <svg {...p}>
          <path d="M5 19l3-3" />
          <path d="M7 13l4 4" />
          <path d="M8.5 14.5L17 4l3 3-9.5 11.5" />
          <path d="M12.5 10.5l2 2" />
        </svg>
      );
    case 'ls':
      return (
        <svg {...p}>
          <path d="M4 20l4-4" />
          <path d="M7 15l2 2" />
          <path d="M8.5 15.5Q13 11 19 4" />
          <path d="M9.5 16.5Q14.5 12 20 5.5" />
        </svg>
      );
    case 'sns':
      return (
        <svg {...p}>
          <path d="M4 20l3-3" />
          <path d="M5.5 15.5l3 3" />
          <path d="M7.5 16.5L14 7" />
          <path d="M14 11h5v4c0 3-2.5 4.5-2.5 4.5S14 18 14 15v-4z" />
        </svg>
      );
    case 'db':
      return (
        <svg {...p}>
          <path d="M4 19l11-11 2 2-11 11" />
          <path d="M20 19L9 8 7 10l11 11" />
          <path d="M6 16l2 2" />
          <path d="M16 18l2-2" />
        </svg>
      );
    case 'ham':
      return (
        <svg {...p}>
          <path d="M5 19l8.5-8.5" />
          <path d="M10.5 6.5l7 7 3.5-3.5-7-7-3.5 3.5z" />
          <path d="M12.5 8.5l3 3" />
        </svg>
      );
    case 'hh':
      return (
        <svg {...p}>
          <path d="M6 19l9-9" />
          <circle cx="16.5" cy="7.5" r="3.5" />
          <path d="M13 5l-2-2" />
          <path d="M19 11l2 2" />
          <path d="M5 11v4m0-4l3-1v4" />
        </svg>
      );
    case 'lan':
      return (
        <svg {...p}>
          <path d="M3 20l16-16" />
          <path d="M6 13l5 5-2 2-5-5 2-2z" />
          <path d="M14 12h6v4c0 2.5-3 4-3 4s-3-1.5-3-4v-4z" />
        </svg>
      );
    case 'gl':
      return (
        <svg {...p}>
          <path d="M4 20l11-11" />
          <path d="M11 6l7 7-3 3-7-7 3-3z" />
          <path d="M16 5l3 3" />
          <path d="M19 4l1 1" />
          <path d="M5 14l5 5" />
        </svg>
      );
    case 'sa':
      return (
        <svg {...p}>
          <path d="M4 20l12-12" />
          <path d="M13 4c4 0 7 3 7 7l-6 1-2-2 1-6z" />
          <path d="M6 15l3 3" />
          <path d="M11 10l3 3" />
        </svg>
      );
    case 'cb':
      return (
        <svg {...p}>
          <path d="M12 3l6 4v5c0 4.5-6 8-6 8s-6-3.5-6-8V7l6-4z" />
          <path d="M12 6v11" />
          <path d="M8.5 10.5h7" />
        </svg>
      );
    case 'ig':
      return (
        <svg {...p}>
          <path d="M4 20L20 4" />
          <path d="M17 4l3 3" />
          <path d="M4 17l3 3" />
          <circle cx="8" cy="7.5" r="2" />
          <path d="M6 7.5H3.5M10 7.5h2.5M8 5.5l-1.5-2M8 9.5l1.5 2" />
        </svg>
      );
    case 'lbg':
      return (
        <svg {...p}>
          <path d="M3 12h12" />
          <path d="M15 9v6" />
          <path d="M15 12h5" />
          <path d="M7 12l-2 6h3l1.5-6" />
          <path d="M11 9.5V8h4" />
        </svg>
      );
    case 'hbg':
      return (
        <svg {...p}>
          <rect x="3" y="8" width="13" height="6" rx="1" />
          <path d="M16 9.5h5v3h-5" />
          <path d="M6 14l-1.5 5h3l1-5" />
          <path d="M11 14v3h3" />
          <path d="M6 8V6h6v2" />
        </svg>
      );
    case 'bow':
      return (
        <svg {...p}>
          <path d="M9 3c6 3.5 6 14.5 0 18" />
          <path d="M9 3v18" />
          <path d="M4 12h15" />
          <path d="M16 9l3 3-3 3" />
        </svg>
      );
  }
};

export const ArmorPartIcon: React.FC<IconProps & { part: ArmorPart | 'Charm' | 'Jewel' }> = ({
  part,
  size = 18,
  className = '',
}) => {
  const p = baseProps(size, className);
  switch (part) {
    case 'Head':
      return (
        <svg {...p}>
          <path d="M5 13a7 7 0 0114 0v5H5v-5z" />
          <path d="M5 13h14" />
          <path d="M12 6v4" />
        </svg>
      );
    case 'Chest':
      return (
        <svg {...p}>
          <path d="M6 5l3-1h6l3 1 2 4-3 2v9H7v-9L4 9l2-4z" />
          <path d="M9 4l3 4 3-4" />
        </svg>
      );
    case 'Arms':
      return (
        <svg {...p}>
          <path d="M7 10V6a2 2 0 114 0v4" />
          <path d="M11 9V5a2 2 0 114 0v5" />
          <path d="M15 10V7a2 2 0 114 0v7a6 6 0 01-6 6H9a5 5 0 01-5-5v-3a2 2 0 114 0" />
        </svg>
      );
    case 'Waist':
      return (
        <svg {...p}>
          <rect x="4" y="6" width="16" height="4" rx="0.5" />
          <path d="M5 10l-1 8h6l2-4 2 4h6l-1-8" />
          <rect x="10" y="6.5" width="4" height="3" />
        </svg>
      );
    case 'Legs':
      return (
        <svg {...p}>
          <path d="M6 4h5v9l-1 7H5l1-7V4z" />
          <path d="M13 4h5v9l1 7h-5l-1-7V4z" />
          <path d="M6 12h5M13 12h5" />
        </svg>
      );
    case 'Charm':
      return (
        <svg {...p}>
          <circle cx="12" cy="14" r="5" />
          <path d="M9 9.5L7 4h10l-2 5.5" />
          <circle cx="12" cy="14" r="1.8" />
        </svg>
      );
    case 'Jewel':
      return (
        <svg {...p}>
          <path d="M7 4h10l4 5-9 11L3 9l4-5z" />
          <path d="M3 9h18M7 4l5 16 5-16" />
        </svg>
      );
  }
};

export const ElementBadgeIcon: React.FC<IconProps & { element: string }> = ({
  element,
  size = 14,
  className = '',
}) => {
  const el = (element || '').toLowerCase();
  const color =
    el === 'fire'
      ? '#c84b28'
      : el === 'water'
        ? '#2a6fb8'
        : el === 'thunder'
          ? '#b88616'
          : el === 'ice'
            ? '#3d8fa8'
            : el === 'dragon'
              ? '#7043a8'
              : el === 'poison'
                ? '#7a4594'
                : el === 'paralysis'
                  ? '#a3821c'
                  : el === 'sleep'
                    ? '#4e6f9c'
                    : el === 'blast'
                      ? '#b85a1c'
                      : 'currentColor';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle cx="8" cy="8" r="6" stroke={color} strokeWidth="1.5" fill={`${color}22`} />
      {el === 'fire' && <path d="M8 4c2 2.2 2.5 4.2 1.2 5.7-.4.5-1 .8-1.2.8s-.8-.3-1.2-.8C5.5 8.2 6 6.2 8 4z" fill={color} />}
      {el === 'water' && <path d="M8 4c1.8 2.4 2.5 4 2.5 5a2.5 2.5 0 01-5 0c0-1 .7-2.6 2.5-5z" fill={color} />}
      {el === 'thunder' && <path d="M9 3.5L5.5 8.5H8L7 12.5l3.5-5H8L9 3.5z" fill={color} />}
      {el === 'ice' && <path d="M8 3.5v9M4 5.7l8 4.6M12 5.7l-8 4.6" stroke={color} strokeWidth="1.4" strokeLinecap="round" />}
      {el === 'dragon' && <path d="M8 3.8l3.2 4.2L8 12.2 4.8 8 8 3.8z" fill={color} />}
      {(el === 'poison' || el === 'paralysis' || el === 'sleep' || el === 'blast') && (
        <circle cx="8" cy="8" r="2.4" fill={color} />
      )}
    </svg>
  );
};

export const MonsterIcon: React.FC<IconProps> = ({ size = 20, className = '' }) => (
  <svg {...baseProps(size, className)}>
    <path d="M4 18l3-5-2-5 4 2 3-5 3 5 4-2-2 5 3 5H4z" />
    <path d="M9.5 13h5" />
    <circle cx="9.5" cy="11" r="0.8" fill="currentColor" />
    <circle cx="14.5" cy="11" r="0.8" fill="currentColor" />
  </svg>
);

export const SlotGlyph: React.FC<{ count: number; size?: number }> = ({ count, size = 11 }) => {
  const n = Math.max(0, Math.min(3, Math.floor(count || 0)));
  return (
    <span className="inline-flex items-center gap-[3px] align-middle" aria-label={`${n} slots`}>
      {[0, 1, 2].map((i) =>
        i < n ? (
          <svg key={i} width={size} height={size} viewBox="0 0 12 12" aria-hidden="true">
            <circle cx="6" cy="6" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.4" />
            <circle cx="6" cy="6" r="1.4" fill="currentColor" />
          </svg>
        ) : (
          <svg key={i} width={size} height={size} viewBox="0 0 12 12" aria-hidden="true" className="opacity-35">
            <line x1="2" y1="6" x2="10" y2="6" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        ),
      )}
    </span>
  );
};
