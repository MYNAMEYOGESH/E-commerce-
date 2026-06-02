import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, Package, Clock, ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '../../context/AuthContext';

export const EmployeeDashboard: React.FC = () => {
  const { user, token } = useAuth();
  const [recentOrders, setRecentOrders] = useState<any[]>([]);

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const res = await fetch('/api/orders', {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setRecentOrders(data.slice(0, 5));
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchOrders();
  }, [token]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <header className="mb-12">
        <h2 className="text-3xl font-serif text-stone-900">Namaste, {user?.name}</h2>
        <p className="text-stone-500 italic">Welcome to your employee portal</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-12">
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="lg:col-span-2 bg-stone-900 text-cream p-10 rounded-3xl relative overflow-hidden"
        >
          <div className="relative z-10">
            <h3 className="text-2xl font-serif mb-4">Ready to manage today's orders?</h3>
            <p className="text-stone-400 mb-8 max-w-md italic">Keep our customers happy by ensuring timely processing and updates for every order.</p>
            <Link 
              to="/employee/orders" 
              className="inline-flex items-center space-x-2 bg-gold text-stone-900 px-6 py-3 rounded-full font-bold uppercase tracking-widest text-xs hover:bg-white transition-colors"
            >
              <span>View All Orders</span>
              <ArrowRight size={16} />
            </Link>
          </div>
          <ShoppingBag className="absolute -right-8 -bottom-8 text-gold/10 w-64 h-64 rotate-12" />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="bg-white p-8 rounded-3xl border border-stone-100 flex flex-col justify-center"
        >
          <div className="flex items-center space-x-4 mb-6">
            <div className="p-3 bg-orange-50 text-orange-500 rounded-2xl">
              <Clock size={24} />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-stone-400">Pending Tasks</p>
              <p className="text-2xl font-bold text-stone-900">{recentOrders.filter(o => o.status === 'pending').length} New Orders</p>
            </div>
          </div>
          <div className="flex items-center space-x-4">
            <div className="p-3 bg-blue-50 text-blue-500 rounded-2xl">
              <Package size={24} />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-stone-400">In Progress</p>
              <p className="text-2xl font-bold text-stone-900">{recentOrders.filter(o => o.status === 'processing').length} Processing</p>
            </div>
          </div>
        </motion.div>
      </div>

      <div className="bg-white rounded-3xl border border-stone-100 overflow-hidden shadow-sm">
        <div className="p-8 border-b border-stone-50 flex justify-between items-center">
          <h3 className="text-xl font-serif text-stone-900">Recent Orders</h3>
          <Link to="/employee/orders" className="text-sm text-terracotta font-semibold hover:underline">View All</Link>
        </div>
        <div className="divide-y divide-stone-50">
          {recentOrders.map((order) => (
            <div key={order.id} className="p-6 flex items-center justify-between hover:bg-stone-50/50 transition-colors">
              <div className="flex items-center space-x-4">
                <div className="w-10 h-10 bg-cream rounded-xl flex items-center justify-center text-terracotta font-bold">
                  #{order.id}
                </div>
                <div>
                  <p className="font-medium text-stone-900">{order.customer_name}</p>
                  <p className="text-xs text-stone-500">{new Date(order.created_at).toLocaleDateString()}</p>
                </div>
              </div>
              <div className="flex items-center space-x-8">
                <p className="text-sm font-bold">₹{order.total.toLocaleString('en-IN')}</p>
                <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest ${
                  order.status === 'pending' ? 'bg-orange-100 text-orange-700' : 
                  order.status === 'delivered' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'
                }`}>
                  {order.status}
                </span>
              </div>
            </div>
          ))}
          {recentOrders.length === 0 && (
            <div className="p-12 text-center text-stone-400 italic">No orders found.</div>
          )}
        </div>
      </div>
    </div>
  );
};
