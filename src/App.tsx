import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Navbar } from './components/Navbar';
import { AIAssistant } from './components/AIAssistant';
import { Home } from './pages/Home';
import { Products } from './pages/Products';
import { Cart } from './pages/Cart';
import { Login } from './pages/Login';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { EmployeeList } from './pages/admin/EmployeeList';
import { ProductManager } from './pages/admin/ProductManager';
import { OrdersView } from './pages/admin/OrdersView';
import { EmployeeDashboard } from './pages/employee/EmployeeDashboard';
import { Register } from './pages/Register';
import { CustomerDashboard } from './pages/customer/CustomerDashboard';
import { Wishlist } from './pages/Wishlist';
import { ImageSearch } from './pages/ImageSearch';
import { CategoryPage } from './pages/CategoryPage';
import { ProductDetail } from './pages/ProductDetail';
import { StitchStudio } from './pages/StitchStudio';


interface Product {
  id: number;
  name: string;
  category: string;
  description: string;
  price: number;
  stock: number;
  image_url: string;
}

interface CartItem extends Product {
  quantity: number;
}

export default function App() {
  const [cart, setCart] = useState<CartItem[]>(() => {
    const saved = localStorage.getItem('cart');
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    localStorage.setItem('cart', JSON.stringify(cart));
  }, [cart]);

  const addToCart = (product: Product) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        return prev.map(item => 
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { ...product, quantity: 1 }];
    });
  };

  const updateQuantity = (id: number, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.id === id) {
        const newQty = Math.max(1, item.quantity + delta);
        return { ...item, quantity: newQty };
      }
      return item;
    }));
  };

  const removeItem = (id: number) => {
    setCart(prev => prev.filter(item => item.id !== id));
  };

  const clearCart = () => setCart([]);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <AuthProvider>
      <Router>
        <div className="min-h-screen flex flex-col">
          <Navbar cartCount={cartCount} />
          <main className="flex-grow">
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<Home />} />
              <Route path="/products" element={<Products addToCart={addToCart} />} />
              <Route path="/products/:id" element={<ProductDetail addToCart={addToCart} />} />
              <Route path="/visual-search" element={<ImageSearch addToCart={addToCart} />} />
              {/* Category-specific pages */}
              <Route path="/category/:slug" element={<CategoryPage addToCart={addToCart} />} />
              <Route path="/cart" element={<Cart items={cart} updateQuantity={updateQuantity} removeItem={removeItem} clearCart={clearCart} />} />
              <Route path="/wishlist" element={<ProtectedRoute><Wishlist addToCart={addToCart} /></ProtectedRoute>} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              <Route path="/stitch" element={<StitchStudio addToCart={addToCart} />} />

              {/* Admin Routes */}
              <Route path="/admin" element={<ProtectedRoute requiredRole="admin"><Navigate to="/admin/dashboard" /></ProtectedRoute>} />
              <Route path="/admin/dashboard" element={<ProtectedRoute requiredRole="admin"><AdminDashboard /></ProtectedRoute>} />
              <Route path="/admin/employees" element={<ProtectedRoute requiredRole="admin"><EmployeeList /></ProtectedRoute>} />
              <Route path="/admin/products" element={<ProtectedRoute requiredRole={['admin', 'employee']}><ProductManager /></ProtectedRoute>} />
              <Route path="/admin/orders" element={<ProtectedRoute requiredRole="admin"><OrdersView /></ProtectedRoute>} />

              {/* Employee Routes */}
              <Route path="/employee" element={<ProtectedRoute requiredRole="employee"><Navigate to="/employee/dashboard" /></ProtectedRoute>} />
              <Route path="/employee/dashboard" element={<ProtectedRoute requiredRole="employee"><EmployeeDashboard /></ProtectedRoute>} />
              <Route path="/employee/orders" element={<ProtectedRoute requiredRole="employee"><OrdersView /></ProtectedRoute>} />

              {/* Customer Routes */}
              <Route path="/customer" element={<ProtectedRoute requiredRole="customer"><Navigate to="/customer/dashboard" /></ProtectedRoute>} />
              <Route path="/customer/dashboard" element={<ProtectedRoute requiredRole="customer"><CustomerDashboard /></ProtectedRoute>} />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" />} />
            </Routes>
          </main>
          <footer className="bg-charcoal text-white mt-auto">
            {/* Top Footer */}
            <div className="max-w-screen-2xl mx-auto px-6 py-12 grid grid-cols-2 md:grid-cols-4 gap-8 border-b border-white/10">
              <div>
                <p className="font-serif text-2xl text-gold mb-1">Sanskriti</p>
                <p className="text-[9px] tracking-[0.4em] text-gold/40 uppercase mb-4">Boutique</p>
                <p className="text-white/40 text-xs leading-relaxed">Celebrating India's rich textile heritage through curated ethnic fashion since 2024.</p>
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-white/50 mb-4">Shop</p>
                {['New Arrivals', 'Sarees', 'Lehengas', 'Suits', 'Accessories'].map(l => (
                  <Link key={l} to="/products" className="block text-white/60 text-sm hover:text-gold transition-colors mb-2">{l}</Link>
                ))}
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-white/50 mb-4">Features</p>
                {[{l:'Visual AI Search', to:'/visual-search'},{l:'AI Stylist Chat',to:'/'},{l:'Stitch Studio',to:'/stitch'},{l:'My Account',to:'/login'},{l:'Wishlist',to:'/wishlist'}].map(item => (
                  <Link key={item.l} to={item.to} className="block text-white/60 text-sm hover:text-gold transition-colors mb-2">{item.l}</Link>
                ))}
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-white/50 mb-4">Support</p>
                {['Contact Us', 'Order Tracking', 'Returns & Refunds', 'Size Guide', 'FAQs'].map(l => (
                  <p key={l} className="text-white/60 text-sm hover:text-gold transition-colors mb-2 cursor-pointer">{l}</p>
                ))}
              </div>
            </div>
            {/* Bottom Strip */}
            <div className="max-w-screen-2xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-white/30">
              <p>© 2026 Sanskriti Boutique. All rights reserved.</p>
              <p className="flex items-center gap-2">🔒 Secure Payments &nbsp;|&nbsp; 100% Genuine Products &nbsp;|&nbsp; Easy Returns</p>
            </div>
          </footer>
          <AIAssistant />
        </div>
      </Router>
    </AuthProvider>
  );
}
