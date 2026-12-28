import { Database, AlertCircle } from 'lucide-react';

export default function DbSetupNotice() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-secondary p-4">
      <div className="card w-full max-w-lg p-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-gold/15 text-gold">
          <Database size={26} />
        </div>
        <h1 className="text-xl font-extrabold text-primary">RBG REWARDS</h1>
        <p className="mt-1 text-xs font-semibold uppercase tracking-[0.2em] text-gold">Loyalty that gives more</p>
        <div className="mt-6 flex items-start gap-3 rounded-xl border border-gold/40 bg-gold/10 p-4 text-left">
          <AlertCircle size={18} className="mt-0.5 shrink-0 text-gold" />
          <p className="text-sm leading-relaxed text-secondary">
            The database connection is not configured yet, so the app cannot load customer data. Once the Supabase
            connection is enabled for this project, this screen will disappear and the full platform will load
            automatically — no code changes needed.
          </p>
        </div>
        <p className="mt-6 text-xs text-secondary">
          Expected variables: <span className="font-mono text-gold">VITE_SUPABASE_URL</span> and{' '}
          <span className="font-mono text-gold">VITE_SUPABASE_ANON_KEY</span>
        </p>
      </div>
    </div>
  );
}
