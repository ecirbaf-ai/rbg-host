import { useEffect, useMemo, useState } from 'react';
import { Search, ShoppingBag, Gift, Package } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader, EmptyState, Skeleton } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useToast } from '@/lib/toast';
import { addGiftToCart } from '@/lib/giftCart';

interface Product {
  id: string;
  name: string;
  description: string;
  category: string;
  product_code: string;
  selling_price_rwf: number;
  image_url: string | null;
  stock_quantity: number;
  sizes: string[];
  colours: string[];
  collection_location: string;
  is_available: boolean;
}

export default function Marketplace() {
  const { toast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase
        .from('gift_products')
        .select('id, name, description, category, product_code, selling_price_rwf, image_url, stock_quantity, sizes, colours, collection_location, is_available')
        .eq('is_available', true)
        .eq('approved', true)
        .gt('stock_quantity', 0)
        .not('image_url', 'is', null)
        .order('name');
      if (!error) {
        const rows = (data as Product[]) ?? [];
        setProducts(rows);
        setCategories(['All', ...Array.from(new Set(rows.map((row) => row.category)))]);
      }
      setLoading(false);
    })();
  }, []);

  const visible = useMemo(() => products.filter((product) =>
    (category === 'All' || product.category === category)
    && `${product.name} ${product.description} ${product.product_code}`.toLowerCase().includes(search.toLowerCase())
  ), [products, category, search]);

  return (
    <div className="mx-auto max-w-6xl p-4 md:p-8">
      <PageHeader title="RBG Gift Shop" subtitle="Discover real gifts. Choose exactly what you want for New Year 2027." action={
        <Link to="/cart" className="btn-gold !py-2.5 !text-sm"><ShoppingBag size={16} /> View cart</Link>
      } />

      <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative md:max-w-sm md:flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-secondary" />
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} className="input pl-10" placeholder="Search gifts and product codes" />
        </div>
        <div className="flex flex-wrap gap-2">
          {categories.map((item) => (
            <button key={item} onClick={() => setCategory(item)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${category === item ? 'bg-gold text-navy-600' : 'border border-subtle text-secondary'}`}>{item}</button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3, 4, 5, 6].map((item) => <Skeleton key={item} className="h-72 rounded-2xl" />)}</div>
      ) : visible.length === 0 ? (
        <EmptyState icon={<Gift size={28} />} title="No gifts available" hint="The administrator can add real products from the Super Admin dashboard." />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((product) => (
            <article key={product.id} className="card group overflow-hidden transition-transform hover:-translate-y-1">
              {product.image_url ? (
                <img src={product.image_url} alt={product.name} className="h-48 w-full object-cover" loading="lazy" />
              ) : (
                <div className="flex h-48 items-center justify-center bg-gradient-to-br from-navy-600 to-charcoal"><Package size={42} className="text-gold/70" /></div>
              )}
              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-gold">{product.category}</p>
                    <h2 className="mt-1 font-bold text-primary">{product.name}</h2>
                  </div>
                  <span className="rounded-full bg-emerald/15 px-2 py-1 text-[10px] font-bold text-emerald-light">{product.stock_quantity} in stock</span>
                </div>
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-secondary">{product.description}</p>
                <p className="mt-1 text-[10px] text-secondary">Code: {product.product_code}</p>
                <p className="mt-3 text-xl font-extrabold text-gold">{product.selling_price_rwf.toLocaleString()} RWF</p>
                <button
                  disabled={product.stock_quantity < 1}
                  onClick={() => {
                    addGiftToCart(product);
                    toast(`${product.name} added to your cart.`, 'success');
                  }}
                  className="btn-primary mt-4 w-full"
                >
                  <ShoppingBag size={16} /> {product.stock_quantity > 0 ? 'Add to cart' : 'Out of stock'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
