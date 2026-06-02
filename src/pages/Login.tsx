import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Lock, Mail, AlertCircle, Loader2, Sparkles, KeyRound } from 'lucide-react';
import { motion } from 'motion/react';

export const Login: React.FC = () => {
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [error,    setError]    = useState<string | null>(null);
  const [loading,  setLoading]  = useState(false);
  const { login } = useAuth();
  const navigate  = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(null); setLoading(true);
    try {
      const res = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
      const data = await res.json();
      if (res.ok) {
        login(data.token, data.user);
        if (data.user.role === 'admin') navigate('/admin/dashboard');
        else if (data.user.role === 'employee') navigate('/employee/dashboard');
        else navigate('/customer/dashboard');
      } else { 
        setError(data.error || 'Login failed'); 
      }
    } catch { 
      setError('Something went wrong. Please try again.'); 
    }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-cream flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 gap-0 bg-white rounded-3xl shadow-2xl overflow-hidden border border-stone-200">
        {/* Left Panel */}
        <div className="bg-charcoal p-12 flex flex-col justify-between">
          <div>
            <Link to="/" className="inline-block mb-12">
              <p className="font-serif text-3xl font-bold text-gold">Sanskriti</p>
              <p className="text-[10px] tracking-[0.4em] text-gold/50 uppercase">Boutique</p>
            </Link>
            <h2 className="font-serif text-4xl text-white mb-4 leading-tight">Welcome<br />back!</h2>
            <p className="text-white/50 text-sm leading-relaxed">Sign in to access your personalised recommendations, wishlist, and order history.</p>
          </div>
          <div className="bg-white/5 border border-white/10 rounded-2xl p-5 mt-8">
            <div className="flex items-center gap-2 text-gold mb-3"><Sparkles size={16} /> <span className="text-xs font-bold uppercase tracking-widest">Demo Credentials</span></div>
            <div className="space-y-2 text-xs text-white/60">
              <p><span className="text-white/40">Admin:</span> 2001yogesh2001yogesh@gmail.com / admin123</p>
              <p><span className="text-white/40">Customer:</span> customer@example.com / customer123</p>
            </div>
          </div>
        </div>

        {/* Right Panel */}
        <div className="p-12">
          <h3 className="font-serif text-3xl text-charcoal mb-2">Sign In</h3>
          <p className="text-stone-400 text-sm mb-8">Don't have an account? <Link to="/register" className="text-maroon font-semibold hover:underline">Register free</Link></p>

          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="flex items-center gap-3 bg-red-50 border border-red-200 text-red-600 p-4 rounded-xl text-sm">
                <AlertCircle size={18} /> {error}
              </div>
            )}
                <div>
                  <label className="text-xs font-bold text-stone-500 uppercase tracking-widest block mb-2">Email Address</label>
                  <div className="relative">
                    <Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400" />
                    <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"
                      className="w-full pl-11 pr-4 py-3.5 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-maroon/30 bg-smoke" />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-bold text-stone-500 uppercase tracking-widest block mb-2">M-PIN / Password</label>
                  <div className="relative">
                    <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400" />
                    <input type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••"
                      className="w-full pl-11 pr-4 py-3.5 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-maroon/30 bg-smoke" />
                  </div>
                </div>
            <button type="submit" disabled={loading}
              className="w-full bg-maroon text-white py-4 rounded-xl font-bold text-sm hover:bg-maroon-dark transition-colors shadow-lg shadow-maroon/20 flex items-center justify-center gap-2 disabled:bg-stone-300">
              {loading ? <Loader2 size={20} className="animate-spin" /> : 'Sign In to Sanskriti'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
