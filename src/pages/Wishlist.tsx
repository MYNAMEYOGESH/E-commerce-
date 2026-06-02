import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingCart, Trash2, Loader2, ArrowRight, ShoppingBag } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { resolveImageUrl } from '../components/ProductImage';

interface Product {
  id: number;
  name: string;
  category: string;
  description: string;
  price: number;
  stock: number;
  image_url: string;
}

export const Wishlist: React.FC<{ addToCart: (p: any) => void }> = ({ addToCart }) => {
  const { token, user } = useAuth();
  const [items, setItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchWishlist = async () => {
    try {
      const res = await fetch('/api/wishlist', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setItems(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const removeFromWishlist = async (productId: number) => {
    try {
      const res = await fetch(`/api/wishlist/${productId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setItems(prev => prev.filter(item => item.id !== productId));
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (token) fetchWishlist();
  }, [token]);

  if (loading) return <div className="p-12 text-center"><Loader2 className="animate-spin mx-auto text-gold" size={48} /></div>;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
      <header className="mb-12">
        <h2 className="text-4xl font-serif text-stone-900 flex items-center">
          <Heart className="mr-4 text-terracotta fill-terracotta" size={32} />
          My Wishlist
        </h2>
        <p className="text-stone-500 italic mt-2">Your curated collection of traditional treasures</p>
      </header>

      {items.length === 0 ? (
        <div className="bg-white p-16 rounded-3xl border border-stone-100 text-center shadow-sm">
          <div className="w-20 h-20 bg-cream rounded-full flex items-center justify-center mx-auto mb-6">
            <Heart size={40} className="text-stone-300" />
          </div>
          <h3 className="text-2xl font-serif text-stone-900 mb-4">Your wishlist is empty</h3>
          <p className="text-stone-500 mb-10 italic max-w-md mx-auto">
            Save items you love to your wishlist and they'll appear here for easy access later.
          </p>
          <Link
            to="/products"
            className="inline-flex items-center space-x-2 bg-stone-900 text-white px-8 py-4 rounded-full hover:bg-terracotta transition-all uppercase tracking-widest font-bold text-sm"
          >
            <span>Explore Collection</span>
            <ArrowRight size={18} />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
          <AnimatePresence>
            {items.map((product) => (
              <motion.div
                key={product.id}
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="group bg-white rounded-xl overflow-hidden shadow-sm border border-stone-100 flex flex-col hover:shadow-xl transition-all duration-500"
              >
                <div className="aspect-square relative overflow-hidden">
                  <img
                    src={resolveImageUrl(product.image_url)}
                    alt={product.name}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                    onError={e => { (e.target as HTMLImageElement).src = `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300' viewBox='0 0 300 300'><rect width='300' height='300' fill='%23f5f0eb'/><text x='150' y='145' font-family='Georgia,serif' font-size='13' fill='%23c9a84c' text-anchor='middle'>Sanskriti Boutique</text><rect x='100' y='160' width='100' height='1' fill='%23c9a84c'/><text x='150' y='180' font-family='Georgia,serif' font-size='9' fill='%23b09050' text-anchor='middle'>Image Unavailable</text></svg>`; }}
                  />
                  <div className="absolute top-4 right-4">
                    <button
                      onClick={() => removeFromWishlist(product.id)}
                      className="p-3 bg-white/90 backdrop-blur-sm rounded-full text-red-500 hover:bg-red-500 hover:text-white transition-all shadow-lg"
                      title="Remove from wishlist"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
                <div className="p-6 flex-1 flex flex-col">
                  <div className="flex justify-between items-start mb-2">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-gold">{product.category}</span>
                    <span className="font-bold text-stone-900">₹{product.price.toLocaleString('en-IN')}</span>
                  </div>
                  <h3 className="text-lg font-serif text-stone-900 mb-4 group-hover:text-terracotta transition-colors">
                    {product.name}
                  </h3>
                  <div className="mt-auto space-y-3">
                    <button
                      onClick={() => addToCart(product)}
                      className="w-full bg-stone-900 text-white py-3 rounded-xl flex items-center justify-center space-x-2 hover:bg-terracotta transition-all font-bold uppercase tracking-widest text-xs"
                    >
                      <ShoppingCart size={16} />
                      <span>Move to Cart</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
};
