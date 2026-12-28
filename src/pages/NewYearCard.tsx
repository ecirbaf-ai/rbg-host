import { useMemo, useState } from 'react';
import { Gift, Copy, Share2, Sparkles, Snowflake, Star } from 'lucide-react';
import { PageHeader } from '@/components/ui';
import { useToast } from '@/lib/toast';

const DESIGNS = [
  { id: 'gold', name: 'Golden Dawn', bg: 'from-navy-600 via-charcoal to-navy-800', accent: 'text-gold', ring: 'border-gold/50', icon: Star },
  { id: 'emerald', name: 'Emerald Night', bg: 'from-emerald-dark via-navy-700 to-navy-600', accent: 'text-emerald-light', ring: 'border-emerald/50', icon: Sparkles },
  { id: 'frost', name: 'Frost Celebration', bg: 'from-navy-500 via-navy-600 to-charcoal', accent: 'text-gold-light', ring: 'border-gold-light/50', icon: Snowflake },
];

const GENERAL_GREETING =
  'Happy New Year 2027! May this year bring you happiness, success, peace, and exciting opportunities. May your dreams become achievements and your days be filled with wonderful moments. Best wishes from Rebero Business Group!';

export default function NewYearCard() {
  const { toast } = useToast();
  const [recipient, setRecipient] = useState('');
  const [design, setDesign] = useState('gold');

  const personalGreeting = useMemo(
    () => `Happy New Year, ${recipient.trim() || 'Friend'}! May 2027 bring you success, happiness, good health, and exciting opportunities. Best wishes from Rebero Business Group!`,
    [recipient],
  );

  const selected = DESIGNS.find((d) => d.id === design) ?? DESIGNS[0];
  const DesignIcon = selected.icon;

  const message = recipient.trim() ? personalGreeting : GENERAL_GREETING;
  const shareText = encodeURIComponent(`${message}\n\n— RBG New Year Gifts 2027, by Rebero Business Group`);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      toast('Greeting copied to clipboard!', 'success');
    } catch {
      toast('Could not copy — please select the text manually.', 'info');
    }
  };

  return (
    <div className="mx-auto max-w-4xl p-4 md:p-8">
      <PageHeader title="New Year Greeting Card" subtitle="Create a personalized 2027 greeting from Rebero Business Group and share it in seconds." />

      <div className="grid gap-6 md:grid-cols-2">
        {/* Controls */}
        <div className="card p-6">
          <h3 className="flex items-center gap-2 font-bold text-primary">
            <Gift size={18} className="text-gold" /> Design your card
          </h3>
          <div className="mt-5 space-y-5">
            <div>
              <label className="label" htmlFor="recipient">Recipient name (optional)</label>
              <input
                id="recipient"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                className="input"
                placeholder="e.g. Aline"
                maxLength={40}
              />
              <p className="mt-1 text-[11px] text-secondary">Leave empty to use the general RBG greeting.</p>
            </div>
            <div>
              <span className="label">Card design</span>
              <div className="grid grid-cols-3 gap-2">
                {DESIGNS.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => setDesign(d.id)}
                    className={`rounded-xl border-2 bg-gradient-to-br ${d.bg} p-3 text-center transition ${design === d.id ? 'ring-2 ring-gold' : 'opacity-75 hover:opacity-100'}`}
                    aria-pressed={design === d.id}
                  >
                    <d.icon size={18} className={`mx-auto ${d.accent}`} />
                    <span className="mt-1 block text-[10px] font-semibold text-white">{d.name}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Preview */}
        <div>
          <div className={`relative overflow-hidden rounded-3xl border-2 ${selected.ring} bg-gradient-to-br ${selected.bg} p-8 text-center shadow-xl`}>
            <div className="pointer-events-none absolute inset-0 opacity-20">
              {Array.from({ length: 14 }).map((_, i) => (
                <Sparkles
                  key={i}
                  size={10 + ((i * 7) % 16)}
                  className="absolute text-gold"
                  style={{ left: `${(i * 37) % 95}%`, top: `${(i * 53) % 90}%` }}
                />
              ))}
            </div>
            <p className="relative text-[10px] font-bold uppercase tracking-[0.3em] text-gold">Rebero Business Group</p>
            <h2 className="relative mt-4 text-3xl font-extrabold leading-tight text-white">Happy New Year <span className="text-gold">2027</span></h2>
            <p className="relative mt-4 min-h-[120px] text-sm leading-relaxed text-grey-light">{message}</p>
            <div className="relative mt-6 flex items-center justify-center gap-2">
              <DesignIcon size={16} className="text-gold" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-gold">RBG New Year Gifts</span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            <a href={`https://wa.me/?text=${shareText}`} target="_blank" rel="noopener noreferrer" className="btn-primary flex-1 !py-2.5 !text-sm">
              <Share2 size={16} /> Share on WhatsApp
            </a>
            <button onClick={copy} className="btn-outline flex-1 !py-2.5 !text-sm">
              <Copy size={16} /> Copy message
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
