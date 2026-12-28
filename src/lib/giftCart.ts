export interface CartItem {
  product_id: string;
  name: string;
  price_rwf: number;
  image_url: string | null;
  quantity: number;
  size?: string;
  colour?: string;
}

const KEY = 'rbg_gift_cart';

export function getGiftCart(): CartItem[] {
  try {
    const value = localStorage.getItem(KEY);
    return value ? (JSON.parse(value) as CartItem[]) : [];
  } catch {
    return [];
  }
}

export function saveGiftCart(items: CartItem[]) {
  localStorage.setItem(KEY, JSON.stringify(items));
  window.dispatchEvent(new Event('rbg-cart-updated'));
}

export function addGiftToCart(product: {
  id: string;
  name: string;
  selling_price_rwf: number;
  image_url: string | null;
}, quantity = 1) {
  const cart = getGiftCart();
  const existing = cart.find((item) => item.product_id === product.id);
  if (existing) existing.quantity = Math.min(99, existing.quantity + quantity);
  else cart.push({
    product_id: product.id,
    name: product.name,
    price_rwf: product.selling_price_rwf,
    image_url: product.image_url,
    quantity,
  });
  saveGiftCart(cart);
}
