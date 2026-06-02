import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { ShoppingBag, Clock, Package, Truck, CheckCircle2, XCircle, Loader2, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface OrderItem {
  id: number;
  name: string;
  quantity: number;
  price: number;
}

interface Order {
  id: number;
  customer_name: string;
  items: OrderItem[];
  total: number;
  status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  created_at: string;
}

export const OrdersView: React.FC = () => {
  const { token } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedOrder, setExpandedOrder] = useState<number | null>(null);
  const [filter, setFilter] = useState<'all' | 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled'>('all');

  const fetchOrders = async () => {
    try {
      const res = await fetch('/api/orders', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setOrders(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [token]);

  const updateStatus = async (id: number, status: string) => {
    try {
      const res = await fetch(`/api/orders/${id}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ status })
      });
      if (res.ok) {
        fetchOrders();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending': return <Clock size={16} className="text-orange-500" />;
      case 'processing': return <Package size={16} className="text-blue-500" />;
      case 'shipped': return <Truck size={16} className="text-purple-500" />;
      case 'delivered': return <CheckCircle2 size={16} className="text-green-500" />;
      case 'cancelled': return <XCircle size={16} className="text-red-500" />;
      default: return null;
    }
  };

  if (loading) return <div className="p-12 text-center"><Loader2 className="animate-spin mx-auto text-gold" size={48} /></div>;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <header className="mb-12">
        <h2 className="text-3xl font-serif text-stone-900">Order Management</h2>
        <p className="text-stone-500 italic">Track and update customer orders</p>
      </header>

      <div className="flex flex-wrap gap-2 mb-8">
        {['all', 'pending', 'processing', 'shipped', 'delivered', 'cancelled'].map((status) => (
          <button
            key={status}
            onClick={() => setFilter(status as any)}
            className={`px-6 py-2 rounded-full text-xs font-bold uppercase tracking-widest transition-all border ${
              filter === status 
                ? 'bg-stone-900 text-white border-stone-900' 
                : 'bg-white text-stone-600 border-stone-200 hover:border-gold'
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      <div className="space-y-6">
        {orders
          .filter(order => filter === 'all' || order.status === filter)
          .map((order) => (
          <div key={order.id} className="bg-white rounded-3xl shadow-sm border border-stone-100 overflow-hidden">
            <div 
              className="p-6 flex flex-wrap items-center justify-between cursor-pointer hover:bg-stone-50 transition-colors"
              onClick={() => setExpandedOrder(expandedOrder === order.id ? null : order.id)}
            >
              <div className="flex items-center space-x-6">
                <div className="p-3 bg-cream rounded-2xl text-terracotta">
                  <ShoppingBag size={24} />
                </div>
                <div>
                  <h3 className="font-bold text-stone-900">Order #{order.id}</h3>
                  <p className="text-sm text-stone-500">{order.customer_name}</p>
                </div>
              </div>

              <div className="flex items-center space-x-12">
                <div className="hidden md:block">
                  <p className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-1">Date</p>
                  <p className="text-sm font-medium">{new Date(order.created_at).toLocaleDateString()}</p>
                </div>
                <div className="hidden md:block">
                  <p className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-1">Total</p>
                  <p className="text-sm font-bold">₹{order.total.toLocaleString('en-IN')}</p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-1">Status</p>
                  <div className="flex items-center space-x-2">
                    {getStatusIcon(order.status)}
                    <span className="text-sm font-bold uppercase tracking-widest">{order.status}</span>
                  </div>
                </div>
                <div className={`transition-transform ${expandedOrder === order.id ? 'rotate-180' : ''}`}>
                  <ChevronDown size={20} className="text-stone-400" />
                </div>
              </div>
            </div>

            <AnimatePresence>
              {expandedOrder === order.id && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="border-t border-stone-50 overflow-hidden"
                >
                  <div className="p-8 bg-stone-50/50 grid grid-cols-1 lg:grid-cols-2 gap-12">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-widest text-stone-500 mb-4">Order Items</h4>
                      <div className="space-y-4">
                        {order.items.map((item, idx) => (
                          <div key={idx} className="flex justify-between items-center bg-white p-4 rounded-xl border border-stone-100">
                            <div>
                              <p className="font-medium text-stone-900">{item.name}</p>
                              <p className="text-xs text-stone-500 italic">Qty: {item.quantity} × ₹{item.price.toLocaleString('en-IN')}</p>
                            </div>
                            <p className="font-bold text-stone-900">₹{(item.price * item.quantity).toLocaleString('en-IN')}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-widest text-stone-500 mb-4">Update Status</h4>
                      <div className="grid grid-cols-2 gap-3">
                        {['pending', 'processing', 'shipped', 'delivered', 'cancelled'].map((s) => (
                          <button
                            key={s}
                            onClick={() => updateStatus(order.id, s)}
                            className={`px-4 py-3 rounded-xl text-xs font-bold uppercase tracking-widest transition-all ${
                              order.status === s 
                                ? 'bg-stone-900 text-white shadow-lg shadow-stone-900/20' 
                                : 'bg-white text-stone-600 border border-stone-200 hover:border-gold'
                            }`}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>
    </div>
  );
};
