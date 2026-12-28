import { useEffect, useMemo, useState } from 'react';
import { Gift, Phone, Trophy } from 'lucide-react';
import { PageHeader } from '@/components/ui';
import { apiRequest } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/lib/toast';

interface GiftRow {
  id: string;
  name: string;
  tier: number;
  stock_quantity: number;
  image_url: string | null;
  approved: boolean;
}

export default function SpinWin() {
  const { toast } = useToast();
  const [tier, setTier] = useState(500);
  const [code, setCode] = useState('');
  const [gifts, setGifts] = useState<GiftRow[]>([]);
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [result, setResult] = useState<{ outcome: string; gift_name?: string; gift_id?: string; image_url?: string; claim_code?: string; reason?: string } | null>(null);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from('gift_products')
        .select('id,name,tier,stock_quantity,image_url,approved')
        .eq('approved', true)
        .eq('tier', tier)
        .gt('stock_quantity', 0)
        .not('image_url', 'is', null);
      if (!error) setGifts((data as GiftRow[]) ?? []);
    })();
  }, [tier]);

  const segments = useMemo(() => [
    ...gifts.slice(0, 5).map((gift) => ({ id: gift.id, label: gift.name })),
    { id: 'lose', label: 'No Prize — Try Again' },
  ], [gifts]);

  const spin = async () => {
    if (!code.trim()) {
      toast('Enter the one-time Spin Code issued after approval.', 'error');
      return;
    }
    setSpinning(true);
    setResult(null);
    try {
      const outcome = await apiRequest('/api/spins/execute', {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      const exactSegment = outcome.outcome === 'WIN'
        ? segments.findIndex((segment) => segment.id === outcome.gift_id)
        : segments.findIndex((segment) => segment.id === 'lose');
      const index = exactSegment >= 0 ? exactSegment : segments.length - 1;
      const segmentAngle = 360 / segments.length;
      setRotation((current) => current + 1440 + (360 - (index * segmentAngle)));
      setTimeout(() => {
        setResult(outcome);
        setSpinning(false);
      }, 3200);
    } catch (error) {
      setSpinning(false);
      toast(error instanceof Error ? error.message : 'Spin failed.', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-5xl p-4 md:p-8">
      <PageHeader title="Spin & Win" subtitle="Only approved, in-stock gifts for your verified paid tier can appear." action={
        <a href="/verify-payment" className="btn-gold !py-2.5 !text-sm">Get Spin Code</a>
      } />
      <div className="grid gap-6 md:grid-cols-[1fr_320px]">
        <div className="card p-6">
          <div className="mb-5 flex flex-wrap gap-2">
            {[500, 1000, 2000].map((value) => (
              <button key={value} onClick={() => setTier(value)} className={`rounded-full px-4 py-2 text-xs font-bold ${tier === value ? 'bg-gold text-navy-600' : 'border border-subtle text-secondary'}`}>{value.toLocaleString()} RWF</button>
            ))}
          </div>
          <div className="relative mx-auto h-72 w-72 max-w-full">
            <div className="absolute left-1/2 top-[-12px] z-10 -translate-x-1/2 text-gold">▼</div>
            <div
              className="absolute inset-0 rounded-full border-8 border-gold bg-gradient-to-br from-navy-600 via-emerald-dark to-charcoal shadow-[0_0_40px_rgba(214,177,93,.25)] transition-transform duration-[3200ms]"
              style={{ transform: `rotate(${rotation}deg)` }}
            >
              <div className="absolute inset-8 rounded-full border border-gold/30" />
              <Gift className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-gold" size={48} />
            </div>
          </div>
          <div className="mt-5">
            <label className="label" htmlFor="spin-code">One-time Spin Code</label>
            <input id="spin-code" className="input" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} placeholder="RBG123456" />
          </div>
          <button onClick={spin} disabled={spinning || segments.length === 0} className="btn-gold mt-4 w-full">{spinning ? 'Spinning…' : 'Spin'}</button>
        </div>
        <aside className="space-y-4">
          <div className="card p-5">
            <p className="text-xs font-bold uppercase tracking-widest text-gold">{tier.toLocaleString()} RWF tier gifts</p>
            <div className="mt-3 space-y-2">{gifts.map((gift) => (
              <div key={gift.id} className="flex items-center gap-3 rounded-xl border border-subtle p-2">
                {gift.image_url ? <img src={gift.image_url} alt={gift.name} className="h-12 w-12 rounded-lg object-cover" /> : null}
                <div className="min-w-0"><p className="truncate text-xs font-bold text-primary">{gift.name}</p><p className="text-[10px] text-secondary">{gift.stock_quantity} in stock</p></div>
              </div>
            ))}</div>
            {gifts.length === 0 && <p className="mt-3 text-xs text-secondary">No approved gifts are currently available for this tier.</p>}
          </div>
          {result && (
            <div className="card p-5 text-center">
              {result.outcome === 'WIN' ? <Trophy className="mx-auto text-gold" size={36} /> : <Gift className="mx-auto text-secondary" size={36} />}
              <p className="mt-3 text-lg font-extrabold text-primary">{result.outcome === 'WIN' ? result.gift_name : 'No Prize — Try Again'}</p>
              {result.claim_code && <p className="mt-2 font-mono text-sm font-bold text-gold">{result.claim_code}</p>}
              <a href="https://wa.me/250781556904" target="_blank" rel="noreferrer" className="btn-outline mt-4 w-full"><Phone size={16} /> Contact RBG</a>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
