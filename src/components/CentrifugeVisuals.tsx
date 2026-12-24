import React from 'react';
import { motion } from 'motion/react';

/** Classic Platinum-beveled geometric emblem for MHGU Desk */
export const CentrifugeBrandMark: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 28 28"
    fill="none"
    aria-hidden="true"
    className="shrink-0"
  >
    <rect
      x="1.5"
      y="1.5"
      width="25"
      height="25"
      rx="3"
      fill="var(--surface)"
      stroke="var(--border-strong)"
      strokeWidth="1.5"
    />
    <rect
      x="3"
      y="3"
      width="22"
      height="22"
      rx="2"
      fill="none"
      stroke="var(--bevel-light)"
      strokeWidth="1"
    />
    <circle cx="14" cy="14" r="7.5" fill="var(--surface-well)" stroke="var(--border-strong)" strokeWidth="1.4" />
    <circle cx="14" cy="14" r="3.4" fill="var(--accent)" stroke="var(--border-strong)" strokeWidth="1" />
    <line x1="14" y1="4.5" x2="14" y2="8" stroke="var(--border-strong)" strokeWidth="1.3" />
    <line x1="14" y1="20" x2="14" y2="23.5" stroke="var(--border-strong)" strokeWidth="1.3" />
  </svg>
);

/** Crisp Platinum-framed radial slot ratio gauge */
export const CentrifugeSlotGauge: React.FC<{
  used: number;
  total: number;
  size?: number;
  label?: string;
}> = ({ used, total, size = 92, label = 'SLOTS' }) => {
  const stroke = 8;
  const r = (size - stroke * 2) / 2 - 3;
  const circ = 2 * Math.PI * r;
  const ratio = total > 0 ? Math.min(1, used / total) : 0;
  const offset = circ * (1 - ratio);

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0 panel-well"
      style={{ width: size, height: size, borderRadius: '50%' }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--surface-alt)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={stroke}
          strokeLinecap="butt"
          strokeDasharray={circ}
          initial={{ strokeDashoffset: circ }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r + stroke / 2 + 0.5}
          fill="none"
          stroke="var(--border-strong)"
          strokeWidth="1"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r - stroke / 2 - 0.5}
          fill="none"
          stroke="var(--border-strong)"
          strokeWidth="1"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
        <span className="font-mono text-sm font-bold tabnum text-[var(--text)]">
          {used}/{total}
        </span>
        <span className="mt-1 font-mono text-[9px] tracking-[0.12em] text-[var(--text-muted)] uppercase">
          {label}
        </span>
      </div>
    </div>
  );
};

/** Classic Mac OS 8/9 Platinum Alert-style Empty State Box */
export const CentrifugeEmptyState: React.FC<{
  title: string;
  description?: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="flex flex-col items-center justify-center py-10 px-6 text-center panel-well">
    <svg width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden="true" className="mb-3">
      <rect x="4" y="6" width="48" height="44" rx="2" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1.5" />
      <rect x="4" y="6" width="48" height="10" fill="var(--surface-alt)" stroke="var(--border-strong)" strokeWidth="1.5" />
      <circle cx="28" cy="33" r="10" fill="var(--surface-well)" stroke="var(--border-strong)" strokeWidth="1.5" />
      <circle cx="28" cy="33" r="3.5" fill="var(--accent)" />
    </svg>
    <p className="text-sm font-bold tracking-tight text-[var(--text)]">{title}</p>
    {description && (
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-[var(--text-muted)]">{description}</p>
    )}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

/** Crisp Platinum-beveled CSS linear-gradient sharpness bar (7 MHGU colors) */
export const SharpnessBar: React.FC<{
  bar: number[];
  height?: number;
  label?: string;
}> = ({ bar, height = 10, label }) => {
  const colors = ['#b82626', '#d46b1a', '#c9b326', '#3e9c4a', '#2c6ec4', '#f2f4f7', '#9c57d8'];
  const total = 40;
  let acc = 0;
  const stops: string[] = [];
  for (let i = 0; i < 7; i++) {
    const val = bar[i] || 0;
    if (val <= 0) continue;
    const startPct = (acc / total) * 100;
    acc += val;
    const endPct = Math.min(100, (acc / total) * 100);
    stops.push(`${colors[i]} ${startPct.toFixed(1)}% ${endPct.toFixed(1)}%`);
  }
  const finalPct = Math.min(100, (acc / total) * 100);
  if (finalPct < 100) {
    stops.push(`#1d1f22 ${finalPct.toFixed(1)}% 100%`);
  }
  const bg = stops.length ? `linear-gradient(to right, ${stops.join(', ')})` : '#1d1f22';

  return (
    <div className="flex items-center gap-2">
      {label && (
        <span className="w-8 shrink-0 font-mono text-[10px] font-semibold text-[var(--text)] uppercase">
          {label}
        </span>
      )}
      <div
        className="w-full border border-[var(--border-strong)] shadow-[inset_1px_1px_0_rgba(0,0,0,0.4)]"
        style={{ height, background: bg }}
        role="img"
        aria-label={label ? `Sharpness ${label}` : 'Sharpness bar'}
      />
    </div>
  );
};
