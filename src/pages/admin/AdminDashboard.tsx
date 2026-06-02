import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Package, ShoppingBag, TrendingUp, ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '../../context/AuthContext';

interface Stats {
  employees: number;
  products: number;
  orders: number;
}

export const AdminDashboard: React.FC = () => {
  const { token } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await fetch('/api/admin/stats', {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setStats(data);
        }
      } catch (err) {
        console.error('Failed to fetch stats', err);
      }
    };
    fetchStats();
  }, [token]);

  const cards = [
    { title: 'Total Employees', value: stats?.employees || 0, icon: Users, color: 'bg-blue-500', link: '/admin/employees' },
    { title: 'Total Products', value: stats?.products || 0, icon: Package, color: 'bg-purple-500', link: '/admin/products' },
    { title: 'Total Orders', value: stats?.orders || 0, icon: ShoppingBag, color: 'bg-orange-500', link: '/admin/orders' },
    { title: 'Revenue (Est.)', value: '₹1.2L', icon: TrendingUp, color: 'bg-green-500', link: '#' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <header className="mb-12">
        <h2 className="text-3xl font-serif text-stone-900">Admin Dashboard</h2>
        <p className="text-stone-500 italic">Overview of Sanskriti Boutique operations</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-12">
        {cards.map((card, i) => (
          <motion.div
            key={card.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="bg-white p-8 rounded-3xl shadow-sm border border-stone-100 hover:shadow-md transition-shadow"
          >
            <div className={`w-12 h-12 ${card.color} text-white rounded-2xl flex items-center justify-center mb-6`}>
              <card.icon size={24} />
            </div>
            <p className="text-stone-500 text-sm font-bold uppercase tracking-widest mb-1">{card.title}</p>
            <p className="text-3xl font-bold text-stone-900">{card.value}</p>
            {card.link !== '#' && (
              <Link to={card.link} className="mt-6 flex items-center text-sm text-terracotta font-semibold hover:underline">
                <span>Manage</span>
                <ArrowRight size={16} className="ml-1" />
              </Link>
            )}
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-stone-900 text-cream p-8 rounded-3xl">
          <h3 className="text-xl font-serif mb-6">Quick Actions</h3>
          <div className="grid grid-cols-2 gap-4">
            <Link to="/admin/employees" className="bg-stone-800 p-6 rounded-2xl hover:bg-stone-700 transition-colors text-center">
              <Users className="mx-auto mb-3 text-gold" />
              <span className="text-sm font-medium">Add Employee</span>
            </Link>
            <Link to="/admin/products" className="bg-stone-800 p-6 rounded-2xl hover:bg-stone-700 transition-colors text-center">
              <Package className="mx-auto mb-3 text-gold" />
              <span className="text-sm font-medium">Add Product</span>
            </Link>
          </div>
        </div>
        
        <div className="bg-white p-8 rounded-3xl border border-stone-100">
          <h3 className="text-xl font-serif text-stone-900 mb-6">Recent Activity</h3>
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="flex items-center space-x-4 py-3 border-b border-stone-50 last:border-0">
                <div className="w-2 h-2 rounded-full bg-gold"></div>
                <p className="text-sm text-stone-600">New order received from Customer #{100 + i}</p>
                <span className="text-[10px] text-stone-400 ml-auto uppercase tracking-widest font-bold">2h ago</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
