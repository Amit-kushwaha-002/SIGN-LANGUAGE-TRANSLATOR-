import React from 'react';

type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'accent';

const TONE_CLASSES: Record<Tone, string> = {
  neutral: 'bg-surface-subtle text-text-secondary border-border',
  success: 'bg-emerald-500/10 text-success border-emerald-500/25',
  warning: 'bg-amber-500/10 text-warning border-amber-500/25',
  danger: 'bg-red-500/10 text-danger border-red-500/25',
  accent: 'bg-blue-500/10 text-accent border-blue-500/25',
};

export function StatusBadge({
  tone = 'neutral',
  children,
}: {
  tone?: Tone;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium rounded-md border ${TONE_CLASSES[tone]}`}
    >
      {children}
    </span>
  );
}
