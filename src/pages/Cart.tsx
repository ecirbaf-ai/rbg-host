import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, Trash2, ShoppingBag } from 'lucide-react';
import { PageHeader, EmptyState } from '@/components/ui';
import { getGiftCart, saveGiftCart, type CartItem } from '@/lib/giftCart';

export default function Cart() {
  const [items, setItems] = useState<CartItem[]>([]);
  const navigate = useNavigate();
  useEffect(() => setItems(getGiftCart()), []);

  const update = (next: CartItem[]) => {
    setItems(next);
    saveGiftCart(next);
  };
  const changeQuantity = (productId: string, delta: number) => {
    update(items.map((item) => item.product_id === productId
      ? { ...item, quantity: Math.min(99, Math.max(1, item.quantity + delta)) }
      : item));
  };
  const total = items.reduce((sum, item) => sum + item.price_rwf * item.quantity, 0);

  return (
    <div className="mx-auto max-w-5xl p-4 md:p-8">
      <PageHeader title="Shopping Cart" subtitle="Review your selected gifts before secure checkout." />
      {items.length === 0 ? (
        <EmptyState icon={<ShoppingBag size={28} />} title="Your cart is empty" hint="Discover gifts for 2027 and add them here." />
      ) : (
        <div className="grid gap-6 md:grid-cols-[1fr_280px]">
          <div className="space-y-3">
            {items.map((item) => (
              <div key={item.product_id} className="card flex gap-4 p-4">
                {item.image_url ? (
                  <img src={item.image_url} alt={item.name} className="h-24 w-24 rounded-xl object-cover" />
                ) : (
                  <div className="flex h-24 w-24 items-center justify-center rounded-xl bg-navy-600"><ShoppingBag className="text-gold" /></div>
                )}
                <div className="flex flex-1 flex-col justify-between">
                  <div>
                    <h2 className="font-bold text-primary">{item.name}</h2>
                    <p className="mt-1 text-sm font-extrabold text-gold">{item.price_rwf.toLocaleString()} RWF</p>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <div className="flex items-center rounded-full border border-subtle">
                      <button className="p-2" onClick={() => changeQuantity(item.product_id, -1)} aria-label="Decrease quantity"><Minus size={14} /></button>
                      <span className="w-8 text-center text-sm font-bold">{item.quantity}</span>
                      <button className="p-2" onClick={() => changeQuantity(item.product_id, 1)} aria-label="Increase quantity"><Plus size={14} /></button>
                    </div>
                    <button onClick={() => update(items.filter((entry) => entry.product_id !== item.product_id))} className="text-red-400" aria-label={`Remove ${item.name}`}><Trash2 size={18} /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <aside className="card h-fit p-5">
            <p className="text-sm font-bold text-primary">Order summary</p>
            <div className="mt-4 flex justify-between border-t border-subtle pt-4">
              <span className="text-sm text-secondary">Subtotal</span>
              <span className="font-extrabold text-gold">{total.toLocaleString()} RWF</span>
            </div>
            <button onClick={() => navigate('/checkout')} className="btn-gold mt-5 w-full">Proceed to checkout</button>
            <Link to="/marketplace" className="mt-3 block text-center text-xs font-semibold text-gold">Continue shopping</Link>
          </aside>
        </div>
      )}
    </div>
  );
}
