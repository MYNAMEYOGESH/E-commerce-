import React, { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2, Plus, Minus, ShoppingBag, ArrowLeft, CheckCircle2, ShieldCheck, Truck, Tag } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { resolveImageUrl } from '../components/ProductImage';

interface CartItem { id: number; name: string; price: number; image_url: string; quantity: number; }
interface CartProps {
  items: CartItem[];
  updateQuantity: (id: number, delta: number) => void;
  removeItem: (id: number) => void;
  clearCart: () => void;
}

export const Cart: React.FC<CartProps> = ({ items, updateQuantity, removeItem, clearCart }) => {
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const [isCheckingOut, setIsCheckingOut] = React.useState(false);
  const [orderSuccess,  setOrderSuccess]  = React.useState(false);
  const [customerName,  setCustomerName]  = React.useState('');

  useEffect(() => { if (user) setCustomerName(user.name); }, [user]);

  const subtotal  = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const discount  = Math.round(subtotal * 0.05);
  const shipping  = subtotal > 1999 ? 0 : 99;
  const total     = subtotal - discount + shipping;

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName) return;
    setIsCheckingOut(true);
    try {
      const headers: any = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch('/api/orders', {
        method: 'POST', headers,
        body: JSON.stringify({ customer_name: customerName, items: items.map(i => ({ id: i.id, name: i.name, quantity: i.quantity, price: i.price })), total }),
      });
      if (res.ok) { setOrderSuccess(true); clearCart(); }
    } catch { } finally { setIsCheckingOut(false); }
  };

  if (orderSuccess) return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 bg-cream">
      <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-white p-12 rounded-3xl shadow-2xl border border-gold/20 text-center max-w-md w-full">
        <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <CheckCircle2 size={48} className="text-green-500" />
        </div>
        <h2 className="font-serif text-4xl text-charcoal mb-3">Order Confirmed!</h2>
        <p className="text-stone-500 mb-8">Namaste, <span className="font-semibold">{customerName}</span>. Your order has been placed and will be dispatched within 2-3 business days.</p>
        <div className="flex flex-col gap-3">
          <Link to="/customer/dashboard" className="w-full bg-maroon text-white py-3.5 rounded-xl font-bold hover:bg-maroon-dark transition-colors">Track My Order</Link>
          <button onClick={() => navigate('/products')} className="w-full border border-stone-200 text-charcoal py-3.5 rounded-xl font-semibold hover:bg-smoke transition-colors">Continue Shopping</button>
        </div>
      </motion.div>
    </div>
  );

  if (items.length === 0) return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center bg-cream px-4">
      <div className="bg-smoke w-32 h-32 rounded-full flex items-center justify-center mb-6"><ShoppingBag size={56} className="text-stone-300" /></div>
      <h2 className="font-serif text-3xl text-charcoal mb-2">Your cart is empty</h2>
      <p className="text-stone-500 mb-8">Explore our collection and add something beautiful.</p>
      <Link to="/products" className="bg-maroon text-white px-8 py-3.5 rounded-xl font-bold hover:bg-maroon-dark transition-colors flex items-center gap-2">
        <ArrowLeft size={18} /> Start Shopping
      </Link>
    </div>
  );

  return (
    <div className="bg-cream min-h-screen">
      {/* Header */}
      <div className="bg-charcoal text-white py-8 px-6">
        <div className="max-w-screen-2xl mx-auto">
          <h1 className="font-serif text-4xl">Shopping Cart</h1>
          <p className="text-white/50 text-sm mt-1">{items.length} item{items.length > 1 ? 's' : ''}</p>
        </div>
      </div>

      <div className="max-w-screen-2xl mx-auto px-4 py-10 grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Cart Items */}
        <div className="lg:col-span-2 space-y-4">
          <AnimatePresence>
            {items.map(item => (
              <motion.div key={item.id} layout initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}
                className="bg-white rounded-2xl border border-stone-200 p-5 flex items-center gap-5 shadow-sm hover:shadow-md transition-shadow">
                <img src={resolveImageUrl(item.image_url)} alt={item.name} className="w-24 h-24 rounded-xl object-cover border border-stone-200 flex-shrink-0"
                  onError={e => { (e.target as HTMLImageElement).src = `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96'><rect width='96' height='96' fill='%23f5f0eb'/><text x='48' y='52' font-family='Georgia,serif' font-size='8' fill='%23c9a84c' text-anchor='middle'>Sanskriti</text></svg>`; }}
                />
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-charcoal mb-1 truncate">{item.name}</h3>
                  <p className="text-maroon font-bold text-lg mb-3">₹{item.price.toLocaleString('en-IN')}</p>
                  <div className="flex items-center gap-4">
                    <div className="flex items-center border border-stone-200 rounded-xl overflow-hidden">
                      <button onClick={() => updateQuantity(item.id, -1)} className="w-9 h-9 flex items-center justify-center hover:bg-smoke text-charcoal transition-colors"><Minus size={14} /></button>
                      <span className="w-10 text-center font-bold text-sm">{item.quantity}</span>
                      <button onClick={() => updateQuantity(item.id,  1)} className="w-9 h-9 flex items-center justify-center hover:bg-smoke text-charcoal transition-colors"><Plus size={14} /></button>
                    </div>
                    <button onClick={() => removeItem(item.id)} className="text-stone-400 hover:text-red-500 transition-colors p-1.5">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="font-bold text-charcoal text-lg">₹{(item.price * item.quantity).toLocaleString('en-IN')}</p>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          <div className="flex justify-between items-center pt-2">
            <button onClick={clearCart} className="text-sm text-stone-400 hover:text-red-500 transition-colors font-medium">Clear Cart</button>
            <Link to="/products" className="text-maroon text-sm font-semibold flex items-center gap-1 hover:underline"><ArrowLeft size={14} /> Continue Shopping</Link>
          </div>
        </div>

        {/* Order Summary */}
        <div>
          <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm sticky top-40">
            <h2 className="font-serif text-2xl text-charcoal mb-6">Order Summary</h2>

            <div className="space-y-3 text-sm mb-5">
              <div className="flex justify-between text-stone-600"><span>Subtotal ({items.length} items)</span><span>₹{subtotal.toLocaleString('en-IN')}</span></div>
              <div className="flex justify-between text-green-600"><span>Discount (5%)</span><span>− ₹{discount.toLocaleString('en-IN')}</span></div>
              <div className="flex justify-between text-stone-600"><span>Shipping</span><span className={shipping === 0 ? 'text-green-600 font-semibold' : ''}>{shipping === 0 ? 'FREE' : `₹${shipping}`}</span></div>
              <hr className="border-stone-100" />
              <div className="flex justify-between text-lg font-bold text-charcoal"><span>Total</span><span>₹{total.toLocaleString('en-IN')}</span></div>
            </div>

            {shipping > 0 && (
              <div className="flex items-center gap-2 bg-gold/10 text-maroon text-xs p-3 rounded-xl mb-5">
                <Truck size={14} /> Add ₹{(1999 - subtotal).toLocaleString('en-IN')} more for <span className="font-bold">FREE shipping</span>
              </div>
            )}

            {/* Coupon */}
            <div className="flex gap-2 mb-5">
              <div className="relative flex-1">
                <Tag size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                <input type="text" placeholder="Coupon code" className="w-full pl-8 pr-3 py-2.5 text-sm border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-maroon/30" />
              </div>
              <button className="px-4 py-2.5 bg-smoke border border-stone-200 rounded-xl text-xs font-bold text-charcoal hover:bg-gold/20 transition-colors">Apply</button>
            </div>

            <form onSubmit={handleCheckout} className="space-y-3">
              {!user && (
                <div>
                  <label className="text-xs font-bold text-stone-500 uppercase tracking-widest block mb-1.5">Your Name</label>
                  <input type="text" required value={customerName} onChange={e => setCustomerName(e.target.value)} placeholder="Full Name"
                    className="w-full px-4 py-2.5 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-maroon/30 text-sm" />
                </div>
              )}
              <button type="submit" disabled={isCheckingOut}
                className="w-full bg-maroon text-white py-4 rounded-xl font-bold text-sm hover:bg-maroon-dark transition-colors shadow-lg shadow-maroon/20 disabled:bg-stone-300">
                {isCheckingOut ? 'Placing Order…' : `Place Order • ₹${total.toLocaleString('en-IN')}`}
              </button>
            </form>

            <div className="mt-4 flex items-center justify-center gap-2 text-xs text-stone-400">
              <ShieldCheck size={14} className="text-green-500" /> Secure Checkout • 100% Genuine Products
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
