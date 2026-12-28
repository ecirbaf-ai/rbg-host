import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Gift, ShoppingBag, Smartphone, QrCode } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';

interface Product {
  id: string;
  name: string;
  description: string;
  selling_price_rwf: number;
  image_url: string | null;
}

export default function Home() {
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from('gift_products')
        .select('id, name, description, selling_price_rwf, image_url')
        .eq('is_available', true)
        .gt('stock_quantity', 0)
        .order('created_at', { ascending: false })
        .limit(6);
      setProducts((data as Product[]) ?? []);
    })();
  }, []);

  return (
    <div className="mx-auto max-w-6xl p-4 md:p-8">
      <section className="relative overflow-hidden rounded-3xl border border-gold/30 bg-gradient-to-br from-navy-600 via-charcoal to-navy-800 p-7 md:p-14">
        <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-gold/10 blur-3xl" />
        <div className="relative max-w-3xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.35em] text-gold">RBG New Year Gifts 2027</p>
          <h1 className="mt-5 text-4xl font-extrabold leading-tight text-white md:text-6xl">
            WELCOME TO RBG NEW YEAR CELEBRATION <span className="text-gold">2027.</span>
          </h1>
          <p className="mt-5 max-w-xl text-sm leading-relaxed text-grey-light md:text-base">
            Discover. Shop. Celebrate. Share. Choose real gifts, pay securely with MTN Mobile Money, and collect your order with a verified QR code.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/marketplace" className="btn-gold">Shop gifts <ArrowRight size={16} /></Link>
            <Link to="/new-year-card" className="btn-outline"><Gift size={16} /> Create greeting card</Link>
          </div>
        </div>
      </section>

      <section className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          { icon: ShoppingBag, title: 'Choose your gift', text: 'Shop the exact product or gift package you want.' },
          { icon: Smartphone, title: 'Pay with MTN MoMo', text: 'Authorize the official payment on your Rwanda mobile number.' },
          { icon: QrCode, title: 'Collect securely', text: 'Present your verified QR reference at the collection point.' },
        ].map((item) => (
          <div key={item.title} className="card p-5">
            <item.icon className="text-gold" size={22} />
            <h2 className="mt-3 font-bold text-primary">{item.title}</h2>
            <p className="mt-1 text-xs leading-relaxed text-secondary">{item.text}</p>
          </div>
        ))}
      </section>

      <section className="mt-12">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-gold">Featured gifts</p>
            <h2 className="mt-1 text-2xl font-bold text-primary">Made for a special 2027</h2>
          </div>
          <Link to="/marketplace" className="hidden text-sm font-semibold text-gold md:block">View all gifts →</Link>
        </div>
        {products.length === 0 ? (
          <div className="card mt-6 p-8 text-center text-sm text-secondary">The gift catalogue is ready for real products from the administrator.</div>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <Link key={product.id} to="/marketplace" className="card group overflow-hidden transition-transform hover:-translate-y-1">
                {product.image_url && <img src={product.image_url} alt={product.name} className="h-44 w-full object-cover" loading="lazy" />}
                <div className="p-5">
                  <h3 className="font-bold text-primary">{product.name}</h3>
                  <p className="mt-1 line-clamp-2 text-xs text-secondary">{product.description}</p>
                  <p className="mt-3 font-extrabold text-gold">{product.selling_price_rwf.toLocaleString()} RWF</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {!user && (
        <section className="mt-12 rounded-3xl border border-gold/30 bg-gradient-to-r from-navy-600 to-charcoal p-8 text-center">
          <h2 className="text-2xl font-extrabold text-white">Celebrate 2027 with RBG</h2>
          <p className="mt-2 text-sm text-grey-light">Create your customer account, add gifts to your cart and track every order.</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/register" className="btn-gold">Create account</Link>
            <Link to="/login" className="btn-outline">Log in</Link>
          </div>
        </section>
      )}
    </div>
  );
}
