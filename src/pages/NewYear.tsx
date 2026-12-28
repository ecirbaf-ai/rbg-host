import { Link } from 'react-router-dom';
import { Gift, ShoppingBag, ArrowRight, Sparkles } from 'lucide-react';

export default function NewYear() {
  return (
    <div className="mx-auto max-w-6xl p-4 md:p-8">
      <section className="relative overflow-hidden rounded-3xl border border-gold/30 bg-gradient-to-br from-navy-600 via-charcoal to-navy-800 p-8 text-center md:p-14">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          {Array.from({ length: 20 }).map((_, index) => (
            <Sparkles key={index} size={14 + (index % 4) * 6} className="absolute text-gold/30" style={{ left: `${(index * 43) % 96}%`, top: `${(index * 31) % 90}%` }} />
          ))}
        </div>
        <p className="relative text-[11px] font-bold uppercase tracking-[0.35em] text-gold">RBG NEW YEAR CELEBRATION 2027</p>
        <h1 className="relative mx-auto mt-5 max-w-4xl text-4xl font-extrabold leading-tight text-white md:text-6xl">
          WELCOME TO RBG NEW YEAR CELEBRATION <span className="text-gold">2027.</span>
        </h1>
        <p className="relative mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-grey-light md:text-base">
          Celebrate more. Gift more. Make 2027 special with real products and thoughtfully prepared gift packages from Rebero Business Group.
        </p>
        <div className="relative mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/marketplace" className="btn-gold"><ShoppingBag size={16} /> Shop gifts <ArrowRight size={16} /></Link>
          <Link to="/new-year-card" className="btn-outline"><Gift size={16} /> Create greeting card</Link>
        </div>
      </section>
      <section className="mt-8 grid gap-4 md:grid-cols-3">
        {[
          ['Discover', 'Browse real gifts in a complete, searchable catalogue.'],
          ['Shop', 'Add exact products to your cart and pay at the verified price.'],
          ['Share', 'Create and share a personalized New Year 2027 greeting.'],
        ].map(([title, text]) => (
          <div key={title} className="card p-6"><p className="text-xs font-bold uppercase tracking-widest text-gold">{title}</p><p className="mt-2 text-sm leading-relaxed text-secondary">{text}</p></div>
        ))}
      </section>
    </div>
  );
}
