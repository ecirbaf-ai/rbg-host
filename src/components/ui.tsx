import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-primary md:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-secondary">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ icon, title, hint }: { icon: ReactNode; title: string; hint?: string }) {
  return (
    <div className="card flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      <div className="rounded-full bg-gold/10 p-4 text-gold">{icon}</div>
      <p className="font-semibold text-primary">{title}</p>
      {hint && <p className="max-w-sm text-sm text-secondary">{hint}</p>}
    </div>
  );
}

export function Skeleton({ className = 'h-4 w-full' }: { className?: string }) {
  return <div className={`skeleton ${className}`} />;
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-10 text-center">
      <p className="text-sm text-red-400">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="btn-outline !py-2 !text-xs">
          Try again
        </button>
      )}
    </div>
  );
}

export function StatCard({ label, value, icon, accent = 'gold' }: { label: string; value: string | number; icon: ReactNode; accent?: 'gold' | 'emerald' }) {
  return (
    <div className="card flex items-center gap-4 p-4">
      <div className={`rounded-xl p-3 ${accent === 'gold' ? 'bg-gold/15 text-gold' : 'bg-emerald/15 text-emerald-light'}`}>{icon}</div>
      <div className="min-w-0">
        <p className="truncate text-xs font-medium uppercase tracking-wide text-secondary">{label}</p>
        <p className="truncate text-xl font-bold text-primary">{value}</p>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  onConfirm,
  onCancel,
  busy = false,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true">
      <div className="card w-full max-w-sm p-6">
        <h3 className="text-lg font-bold text-primary">{title}</h3>
        <p className="mt-2 text-sm text-secondary">{message}</p>
        <div className="mt-6 flex justify-end gap-3">
          <button onClick={onCancel} className="btn-outline !py-2 !text-sm" disabled={busy}>
            Cancel
          </button>
          <button onClick={onConfirm} className="btn-primary !py-2 !text-sm" disabled={busy}>
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function QrBox({ value, size = 128 }: { value: string; size?: number }) {
  return <QrCode value={value} size={size} />;
}

import { QRCodeSVG } from 'qrcode.react';
function QrCode({ value, size }: { value: string; size: number }) {
  return <QRCodeSVG value={value} size={size} bgColor="transparent" fgColor="#D6B15D" level="M" />;
}

export function RequireAuth({ children }: { children: ReactNode; fallback?: string }) {
  return <>{children}</>;
}

export function LoginPrompt({ message }: { message: string }) {
  return (
    <div className="card flex flex-col items-center gap-4 px-6 py-14 text-center">
      <p className="max-w-sm text-sm text-secondary">{message}</p>
      <div className="flex gap-3">
        <Link to="/login" className="btn-gold !py-2 !text-sm">Login</Link>
        <Link to="/register" className="btn-outline !py-2 !text-sm">Register</Link>
      </div>
    </div>
  );
}
