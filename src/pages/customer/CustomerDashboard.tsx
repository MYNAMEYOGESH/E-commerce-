import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { ShoppingBag, Clock, Package, Truck, CheckCircle2, XCircle, Loader2, ChevronDown, Sparkles, Heart, TrendingUp, Star } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Link } from 'react-router-dom';
import { DASH_PICK_IMGS } from '../../utils/images';

interface OrderItem { id: number; name: string; quantity: number; price: number; }
interface Order { id: number; customer_name: string; items: OrderItem[]; total: number; status: string; created_at: string; }

const STATUS_CONFIG: Record<string, { icon: React.ReactNode; color: string; bg: string }> = {
  pending:    { icon: <Clock size={14} />,         color: 'text-orange-600', bg: 'bg-orange-100' },
  processing: { icon: <Package size={14} />,       color: 'text-blue-600',   bg: 'bg-blue-100'   },
  shipped:    { icon: <Truck size={14} />,         color: 'text-purple-600', bg: 'bg-purple-100' },
  delivered:  { icon: <CheckCircle2 size={14} />,  color: 'text-green-600',  bg: 'bg-green-100'  },
  cancelled:  { icon: <XCircle size={14} />,       color: 'text-red-600',    bg: 'bg-red-100'    },
};

const AI_PICKS = [
  { name: 'Banarasi Silk Saree',  price: 4499,  match: 97, img: DASH_PICK_IMGS[0] },
  { name: 'Designer Kurti Set',   price: 1899,  match: 93, img: DASH_PICK_IMGS[1] },
  { name: 'Bridal Lehenga',       price: 11999, match: 89, img: DASH_PICK_IMGS[2] },
  { name: 'Net Party Saree',      price: 2799,  match: 85, img: DASH_PICK_IMGS[3] },
];

export const CustomerDashboard: React.FC = () => {
  const { token, user } = useAuth();
  const [orders,  setOrders]  = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<number | null>(null);

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const res = await fetch('/api/customer/orders', { headers: { Authorization: `Bearer ${token}` } });
        if (res.ok) setOrders(await res.json());
      } catch {} finally { setLoading(false); }
    };
    fetchOrders();
  }, [token]);

  if (loading) return <div className="min-h-[60vh] flex items-center justify-center"><Loader2 size={48} className="animate-spin text-maroon" /></div>;

  return (
    <div className="bg-cream min-h-screen">
      {/* Header */}
      <div className="bg-charcoal text-white px-6 py-10">
        <div className="max-w-screen-2xl mx-auto flex items-start justify-between flex-wrap gap-4">
          <div>
            <p className="text-gold text-sm font-semibold mb-1">Welcome back,</p>
            <h1 className="font-serif text-4xl">{user?.name}</h1>
            <p className="text-white/50 text-sm mt-1">Member since 2024 • Premium Shopper</p>
          </div>
          <div className="flex gap-4">
            <div className="bg-white/10 rounded-2xl p-4 text-center min-w-[90px]">
              <p className="text-3xl font-bold text-gold">{orders.length}</p>
              <p className="text-white/60 text-xs mt-1">Orders</p>
            </div>
            <div className="bg-white/10 rounded-2xl p-4 text-center min-w-[90px]">
              <p className="text-3xl font-bold text-gold">0</p>
              <p className="text-white/60 text-xs mt-1">Wishlist</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-screen-2xl mx-auto px-4 py-10 grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* ─ Main Column ─ */}
        <div className="lg:col-span-2 space-y-8">

          {/* Order History */}
          <section>
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-serif text-2xl text-charcoal flex items-center gap-2"><Package size={22} className="text-maroon" /> Order History</h2>
              <Link to="/products" className="text-maroon text-sm font-semibold hover:underline">+ New Order</Link>
            </div>

            {orders.length === 0 ? (
              <div className="bg-white rounded-3xl border border-stone-200 p-12 text-center">
                <ShoppingBag size={48} className="mx-auto text-stone-200 mb-4" />
                <p className="font-serif text-xl text-stone-500">No orders yet</p>
                <Link to="/products" className="mt-4 inline-block text-maroon font-semibold text-sm hover:underline">Start Shopping →</Link>
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map(order => {
                  const sc = STATUS_CONFIG[order.status] || STATUS_CONFIG.pending;
                  return (
                    <div key={order.id} className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                      <div className="p-5 flex flex-wrap items-center justify-between gap-4 cursor-pointer" onClick={() => setExpanded(expanded === order.id ? null : order.id)}>
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 bg-smoke rounded-xl flex items-center justify-center text-maroon"><ShoppingBag size={22} /></div>
                          <div>
                            <p className="font-bold text-charcoal">Order #{order.id}</p>
                            <p className="text-xs text-stone-400">{new Date(order.created_at).toLocaleDateString('en-IN', { dateStyle: 'medium' })}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-6 ml-auto">
                          <div className="text-right">
                            <p className="text-xs text-stone-400">Total</p>
                            <p className="font-bold text-charcoal">₹{order.total.toLocaleString('en-IN')}</p>
                          </div>
                          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${sc.bg} ${sc.color}`}>
                            {sc.icon} {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                          </div>
                          <ChevronDown size={16} className={`text-stone-400 transition-transform ${expanded === order.id ? 'rotate-180' : ''}`} />
                        </div>
                      </div>

                      <AnimatePresence>
                        {expanded === order.id && (
                          <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden border-t border-stone-100">
                            <div className="p-5 bg-smoke space-y-2">
                              {order.items.map((item, idx) => (
                                <div key={idx} className="flex justify-between items-center bg-white p-3 rounded-xl border border-stone-100 text-sm">
                                  <div>
                                    <p className="font-medium text-charcoal">{item.name}</p>
                                    <p className="text-xs text-stone-400">Qty: {item.quantity} × ₹{item.price.toLocaleString('en-IN')}</p>
                                  </div>
                                  <p className="font-bold">₹{(item.price * item.quantity).toLocaleString('en-IN')}</p>
                                </div>
                              ))}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* ─ Sidebar ─ */}
        <div className="space-y-6">
          {/* AI Recommendations */}
          <section className="bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-sm">
            <div className="bg-maroon text-white px-5 py-4 flex items-center gap-2">
              <Sparkles size={18} className="text-gold" />
              <h2 className="font-serif text-lg">Recommended for You</h2>
            </div>
            <div className="p-4 space-y-3">
              {AI_PICKS.map((item, i) => (
                <div key={i} className="flex gap-3 group cursor-pointer hover:bg-smoke p-2 rounded-xl transition-colors">
                  <div className="relative w-16 h-16 rounded-xl overflow-hidden flex-shrink-0 border border-stone-200 bg-stone-100">
                    <img
                      src={item.img}
                      alt=""
                      className="w-full h-full object-cover"
                      loading="lazy"
                      onError={(e) => { (e.target as HTMLImageElement).src = `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><rect width='64' height='64' fill='%23f5f0eb'/><text x='32' y='36' font-family='Georgia,serif' font-size='6' fill='%23c9a84c' text-anchor='middle'>Sanskriti</text></svg>`; }}
                    />
                    <div className="absolute top-0 left-0 bg-green-600 text-white text-[8px] font-bold px-1 leading-4">{item.match}%</div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-charcoal truncate group-hover:text-maroon transition-colors">{item.name}</p>
                    <div className="flex items-center gap-0.5 my-0.5">{[...Array(5)].map((_, si) => <Star key={si} size={8} fill="#C9A84C" className="text-gold" />)}</div>
                    <p className="text-maroon font-bold text-sm">₹{item.price.toLocaleString('en-IN')}</p>
                  </div>
                </div>
              ))}
              <Link to="/products" className="block text-center text-maroon text-sm font-semibold py-2 border-t border-stone-100 hover:underline mt-2">
                View All Picks →
              </Link>
            </div>
          </section>

          {/* Quick Links */}
          <section className="bg-white rounded-3xl border border-stone-200 p-5">
            <h2 className="font-serif text-lg text-charcoal mb-4 flex items-center gap-2"><TrendingUp size={18} className="text-maroon" /> Quick Links</h2>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Wishlist', icon: Heart, to: '/wishlist' },
                { label: 'Visual Search', icon: Sparkles, to: '/visual-search' },
                { label: 'New Arrivals', icon: TrendingUp, to: '/products?category=' },
                { label: 'Sale Items', icon: ShoppingBag, to: '/products?category=Sale' },
              ].map(({ label, icon: Icon, to }) => (
                <Link key={label} to={to} className="flex flex-col items-center gap-2 p-4 rounded-2xl bg-smoke hover:bg-maroon/10 hover:border-maroon border border-transparent transition-all group text-center">
                  <Icon size={20} className="text-maroon" />
                  <span className="text-xs font-semibold text-charcoal group-hover:text-maroon">{label}</span>
                </Link>
              ))}
            </div>
          </section>

          {/* Support */}
          <div className="bg-gold/10 border border-gold/20 rounded-3xl p-5">
            <h3 className="font-serif text-lg text-charcoal mb-2">Need Help?</h3>
            <p className="text-sm text-stone-600 mb-4">Our support team is available 9am-9pm daily.</p>
            <button className="w-full bg-maroon text-white py-2.5 rounded-xl text-sm font-semibold hover:bg-maroon-dark transition-colors">Contact Support</button>
          </div>
        </div>
      </div>
    </div>
  );
};
