import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Sparkles, Loader2, AlertCircle } from 'lucide-react';
import { resolveImageUrl } from './ProductImage';

interface RecommendedProduct {
  id: number;
  name: string;
  price: number;
  rating: number;
  category: string;
  image_url: string;
}

interface ProductRecommendationsProps {
  productId: number;
}

export const ProductRecommendations: React.FC<ProductRecommendationsProps> = ({ productId }) => {
  const [recommendations, setRecommendations] = useState<RecommendedProduct[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // If we don't have a product ID, don't attempt to fetch
    if (!productId) return;

    const fetchRecommendations = async () => {
      setLoading(true);
      setError(null);
      
      try {
        // Route through the Express proxy — avoids CORS issues and works on any host
        const product = await fetch(`/api/products/${productId}`).then(r => r.json());
        const description = product?.description || product?.name || '';

        const response = await fetch('/api/ai/recommend', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ description }),
        });
        
        if (!response.ok) {
          const errData = await response.json();
          throw new Error(errData.error || 'Failed to fetch recommendations');
        }
        
        const data = await response.json();
        // Filter out the current product from the recommendations
        const recs = (data.recommendations || []).filter((p: RecommendedProduct) => p.id !== productId);
        setRecommendations(recs);
      } catch (err: any) {
        console.error("AI Recommendation Error:", err);
        setError(err.message || 'Unable to load recommendations at this time.');
      } finally {
        setLoading(false);
      }
    };

    fetchRecommendations();
  }, [productId]); // Re-run whenever the productId prop changes

  // 1. Loading State
  if (loading) {
    return (
      <div className="py-12 flex flex-col items-center justify-center text-stone-500 space-y-4">
        <Loader2 className="animate-spin text-maroon" size={32} />
        <p className="text-sm tracking-widest uppercase font-bold">AI is curating styles for you...</p>
      </div>
    );
  }

  // 2. Error State
  if (error) {
    return (
      <div className="py-12 flex items-center justify-center">
        <div className="bg-red-50 border border-red-100 text-red-600 px-6 py-4 rounded-xl flex items-center space-x-3 text-sm">
          <AlertCircle size={20} />
          <span>{error}</span>
        </div>
      </div>
    );
  }

  // 3. Empty State
  if (recommendations.length === 0) {
    return null;
  }

  // 4. Success State
  return (
    <section className="py-16 border-t border-stone-200 mt-12">
      <div className="flex items-center space-x-2 mb-8">
        <Sparkles className="text-gold" size={24} />
        <h3 className="font-serif text-3xl text-charcoal">You Might Also Like</h3>
      </div>
      
      {/* Responsive Grid Layout */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-6">
        {recommendations.map((product, index) => (
          <motion.div 
            key={product.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: index * 0.1 }} // Staggered animation
            className="group cursor-pointer"
          >
            {/* Image Container with Hover Zoom */}
            <div className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-stone-100 mb-4 shadow-sm">
              <img 
                src={resolveImageUrl(product.image_url)} 
                alt={product.name}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                loading="lazy"
                onError={e => { (e.target as HTMLImageElement).src = `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='400' viewBox='0 0 300 400'><rect width='300' height='400' fill='%23f5f0eb'/><text x='150' y='195' font-family='Georgia,serif' font-size='13' fill='%23c9a84c' text-anchor='middle'>Sanskriti Boutique</text></svg>`; }}
              />
              <div className="absolute top-3 left-3 bg-white/90 backdrop-blur-sm px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider text-charcoal">
                {product.category}
              </div>
            </div>
            
            {/* Product Details */}
            <div className="space-y-1 px-1">
              <h4 className="text-sm font-medium text-charcoal line-clamp-1 group-hover:text-maroon transition-colors">
                {product.name}
              </h4>
              <p className="text-sm font-bold text-stone-900">
                ₹{product.price.toLocaleString('en-IN')}
              </p>
            </div>
          </motion.div>
        ))}
      </div>
    </section>
  );
};

export default ProductRecommendations;
