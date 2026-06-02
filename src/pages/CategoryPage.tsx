import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  ShoppingBag, Heart, Star, Loader2, AlertCircle,
  Sparkles, X, SlidersHorizontal
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ProductRecommendations } from '../components/ProductRecommendations';
import { resolveImageUrl } from '../components/ProductImage';

// ─── Category Config ──────────────────────────────────────────────────────────
export const CATEGORY_CONFIG: Record<string, {
  slug: string; label: string; color: string; emoji: string;
  gender: string; dbCategory: string; occasions: string[];
  description: string; heroGradient: string;
}> = {
  'bridal-lehenga': {
    slug: 'bridal-lehenga', label: 'Bridal Lehenga', color: '#B91C1C',
    emoji: '👰', gender: 'Women', dbCategory: 'Lehenga', occasions: ['Wedding', 'Reception', 'Engagement', 'Festive'],
    description: 'Exquisite bridal lehengas crafted for your perfect day.',
    heroGradient: 'from-rose-900/80 via-red-800/60 to-transparent',
  },
  'banarasi-saree': {
    slug: 'banarasi-saree', label: 'Banarasi Saree', color: '#92400E',
    emoji: '🧣', gender: 'Women', dbCategory: 'Saree', occasions: ['Wedding', 'Festive', 'Puja', 'Casual'],
    description: 'Handwoven Banarasi silk sarees with zari gold borders.',
    heroGradient: 'from-amber-900/80 via-amber-800/60 to-transparent',
  },
  'anarkali': {
    slug: 'anarkali', label: 'Anarkali Suit', color: '#065F46',
    emoji: '✨', gender: 'Women', dbCategory: 'Anarkali', occasions: ['Casual', 'Festive', 'Party', 'Office'],
    description: 'Flowing Anarkali suits that blend tradition with elegance.',
    heroGradient: 'from-emerald-900/80 via-emerald-800/60 to-transparent',
  },
  'party-suit': {
    slug: 'party-suit', label: 'Party Suit', color: '#6D28D9',
    emoji: '🎉', gender: 'Women', dbCategory: 'Suit', occasions: ['Party', 'Cocktail', 'Festive', 'Reception'],
    description: 'Glamorous party suits for every celebration.',
    heroGradient: 'from-purple-900/80 via-purple-800/60 to-transparent',
  },
};

const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free Size'];
const PRICE_RANGES = [
  { label: 'Under ₹2,000',    min: 0,     max: 2000   },
  { label: '₹2,000 – 5,000',  min: 2000,  max: 5000   },
  { label: '₹5,000 – 10,000', min: 5000,  max: 10000  },
  { label: '₹10,000 – 20,000',min: 10000, max: 20000  },
  { label: 'Above ₹20,000',   min: 20000, max: 999999 },
];
const COLORS = ['Red', 'Pink', 'Blue', 'Green', 'Yellow', 'Orange', 'Purple', 'Gold', 'White', 'Black', 'Maroon'];

interface Product {
  id: number; name: string; category: string; gender_category: string;
  sub_category: string; size: string; description: string;
  price: number; stock: number; image_url: string;
}
interface CategoryPageProps { addToCart: (p: Product) => void; }

export const CategoryPage: React.FC<CategoryPageProps> = ({ addToCart }) => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { token } = useAuth();
  const config = CATEGORY_CONFIG[slug || ''];

  // redirect unknown slugs
  useEffect(() => { if (!config) navigate('/products'); }, [config, navigate]);

  // ── State ──────────────────────────────────────────────────────────────────
  const [products,      setProducts]      = useState<Product[]>([]);
  const [wishlistIds,   setWishlistIds]   = useState<number[]>([]);
  const [loading,       setLoading]       = useState(true);
  const [error,         setError]         = useState<string | null>(null);
  const [addedId,       setAddedId]       = useState<number | null>(null);
  const [showFilters,   setShowFilters]   = useState(false);
  const [firstProductId, setFirstProductId] = useState<number | null>(null);

  // Filters
  const [activeSize,      setActiveSize]      = useState('');
  const [activeOccasion,  setActiveOccasion]  = useState('');
  const [activeColor,     setActiveColor]     = useState('');
  const [priceRange,      setPriceRange]      = useState<{ min: number; max: number } | null>(null);
  const [sort,            setSort]            = useState('Featured');



  // ── Fetch ──────────────────────────────────────────────────────────────────
  const fetchProducts = useCallback(async () => {
    if (!config) return;
    setLoading(true); setError(null);
    try {
      const q = new URLSearchParams();
      q.set('gender', config.gender);
      q.set('category', config.dbCategory);
      if (activeSize)     q.set('size',      activeSize);
      if (priceRange)     { q.set('min_price', String(priceRange.min)); q.set('max_price', String(priceRange.max)); }
      if (activeColor)    q.set('search',    activeColor);

      const res = await fetch(`/api/products?${q}`);
      if (!res.ok) throw new Error();
      const data: Product[] = await res.json();
      setProducts(data);
      if (data.length > 0) setFirstProductId(data[0].id);
    } catch { setError('Could not load products. Please try again.'); }
    finally  { setLoading(false); }
  }, [config, activeSize, priceRange, activeColor]);

  const fetchWishlist = async () => {
    if (!token) return;
    const res = await fetch('/api/wishlist', { headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) setWishlistIds((await res.json()).map((p: any) => p.id));
  };

  useEffect(() => { fetchProducts(); fetchWishlist(); }, [fetchProducts, token]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const toggleWishlist = async (productId: number) => {
    if (!token) return;
    const has = wishlistIds.includes(productId);
    const res = await fetch(has ? `/api/wishlist/${productId}` : '/api/wishlist', {
      method: has ? 'DELETE' : 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: has ? undefined : JSON.stringify({ product_id: productId }),
    });
    if (res.ok) setWishlistIds(prev => has ? prev.filter(id => id !== productId) : [...prev, productId]);
  };

  const handleAddToCart = (product: Product) => {
    addToCart(product);
    setAddedId(product.id);
    setTimeout(() => setAddedId(null), 1500);
  };



  // ── Sort ───────────────────────────────────────────────────────────────────
  const sorted = [...products]
    .filter(p => !activeOccasion || p.description?.toLowerCase().includes(activeOccasion.toLowerCase()))
    .sort((a, b) => {
      if (sort === 'Price: Low to High')  return a.price - b.price;
      if (sort === 'Price: High to Low')  return b.price - a.price;
      return 0;
    });

  const hasFilters = !!(activeSize || activeOccasion || activeColor || priceRange);

  if (!config) return null;

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="bg-cream min-h-screen">

      {/* ── HERO BANNER ── */}
      <div className="relative h-56 overflow-hidden" style={{ backgroundColor: config.color }}>
        <div className={`absolute inset-0 bg-gradient-to-r ${config.heroGradient}`} />
        <div className="relative z-10 h-full flex items-center">
          <div className="max-w-screen-2xl mx-auto px-6 w-full">
            <motion.div initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6 }}>
              <span className="inline-flex items-center gap-2 bg-white/20 border border-white/30 text-white text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-4">
                <Sparkles size={12} /> {config.gender}'s Collection
              </span>
              <h1 className="font-serif text-5xl text-white mb-2">{config.emoji} {config.label}</h1>
              <p className="text-white/70 text-sm">{config.description} &nbsp;·&nbsp; <span className="font-bold text-white">{sorted.length} styles</span></p>
            </motion.div>
          </div>
        </div>
      </div>

      <div className="max-w-screen-2xl mx-auto px-4 py-8 flex gap-6">

        {/* ── SIDEBAR ── */}
        <aside className={`flex-shrink-0 w-64 space-y-5 ${showFilters ? 'block' : 'hidden'} md:block`}>

          {/* Active Filters */}
          {hasFilters && (
            <div className="bg-white border border-stone-200 rounded-2xl p-4">
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-black uppercase tracking-widest text-charcoal">Active Filters</p>
                <button onClick={() => { setActiveSize(''); setActiveOccasion(''); setActiveColor(''); setPriceRange(null); }}
                  className="text-xs text-maroon font-bold hover:underline">Clear All</button>
              </div>
              <div className="flex flex-wrap gap-2">
                {activeSize     && <span className="flex items-center gap-1 bg-maroon text-white text-[10px] font-bold px-2 py-1 rounded-full">Size: {activeSize}<button onClick={() => setActiveSize('')}><X size={10}/></button></span>}
                {activeOccasion && <span className="flex items-center gap-1 bg-maroon text-white text-[10px] font-bold px-2 py-1 rounded-full">{activeOccasion}<button onClick={() => setActiveOccasion('')}><X size={10}/></button></span>}
                {activeColor    && <span className="flex items-center gap-1 bg-maroon text-white text-[10px] font-bold px-2 py-1 rounded-full">{activeColor}<button onClick={() => setActiveColor('')}><X size={10}/></button></span>}
              </div>
            </div>
          )}

          {/* Occasion */}
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-stone-200">
            <p className="text-xs font-black uppercase tracking-widest text-charcoal mb-4">Occasion</p>
            {config.occasions.map(occ => (
              <button key={occ} onClick={() => setActiveOccasion(occ === activeOccasion ? '' : occ)}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm mb-1 transition-colors
                  ${activeOccasion === occ ? 'bg-maroon text-white font-bold' : 'text-stone-600 hover:bg-stone-50'}`}>
                {occ}
              </button>
            ))}
          </div>

          {/* Size */}
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-stone-200">
            <p className="text-xs font-black uppercase tracking-widest text-charcoal mb-4">Size</p>
            <div className="flex flex-wrap gap-2">
              {SIZES.map(sz => (
                <button key={sz} onClick={() => setActiveSize(sz === activeSize ? '' : sz)}
                  className={`px-3 py-1.5 border rounded-lg text-xs font-semibold transition-colors
                    ${activeSize === sz ? 'bg-maroon text-white border-maroon' : 'border-stone-200 text-charcoal hover:border-maroon'}`}>
                  {sz}
                </button>
              ))}
            </div>
          </div>

          {/* Color */}
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-stone-200">
            <p className="text-xs font-black uppercase tracking-widest text-charcoal mb-4">Color</p>
            <div className="flex flex-wrap gap-2">
              {COLORS.map(c => (
                <button key={c} onClick={() => setActiveColor(c === activeColor ? '' : c)}
                  className={`px-3 py-1 border rounded-full text-xs font-semibold transition-colors
                    ${activeColor === c ? 'bg-charcoal text-white border-charcoal' : 'border-stone-200 text-stone-600 hover:border-charcoal'}`}>
                  {c}
                </button>
              ))}
            </div>
          </div>

          {/* Price */}
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-stone-200">
            <p className="text-xs font-black uppercase tracking-widest text-charcoal mb-4">Price Range</p>
            {PRICE_RANGES.map(pr => (
              <button key={pr.label} onClick={() => setPriceRange(priceRange?.min === pr.min ? null : pr)}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm mb-1 transition-colors
                  ${priceRange?.min === pr.min ? 'bg-maroon text-white font-bold' : 'text-stone-600 hover:bg-stone-50'}`}>
                {pr.label}
              </button>
            ))}
          </div>


        </aside>

        {/* ── MAIN CONTENT ── */}
        <div className="flex-1 min-w-0">

          {/* Toolbar */}
          <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
            <button onClick={() => setShowFilters(!showFilters)}
              className="md:hidden flex items-center gap-2 bg-white border border-stone-200 rounded-xl px-4 py-2.5 text-sm font-bold text-charcoal">
              <SlidersHorizontal size={16} /> Filters
            </button>
            <div className="flex items-center gap-2 ml-auto">
              <span className="text-xs text-stone-500 hidden sm:block">Sort:</span>
              {['Featured', 'Price: Low to High', 'Price: High to Low'].map(opt => (
                <button key={opt} onClick={() => setSort(opt)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors hidden md:block
                    ${sort === opt ? 'bg-maroon text-white' : 'bg-white border border-stone-200 text-charcoal hover:border-maroon'}`}>
                  {opt}
                </button>
              ))}
              <select value={sort} onChange={e => setSort(e.target.value)}
                className="md:hidden border border-stone-200 rounded-lg px-3 py-2 text-xs bg-white focus:outline-none">
                {['Featured', 'Price: Low to High', 'Price: High to Low'].map(o => <option key={o}>{o}</option>)}
              </select>
            </div>
          </div>

          {/* Skeleton */}
          {loading && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="bg-white rounded-2xl overflow-hidden border border-stone-100">
                  <div className="aspect-[3/4] animate-pulse bg-stone-100" />
                  <div className="p-4 space-y-2">
                    <div className="h-3 animate-pulse bg-stone-100 rounded" />
                    <div className="h-4 animate-pulse bg-stone-100 rounded w-2/3" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Error */}
          {error && !loading && (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <AlertCircle size={48} className="text-red-300 mb-4" />
              <h3 className="font-serif text-2xl text-charcoal mb-2">Something went wrong</h3>
              <p className="text-stone-500 mb-6">{error}</p>
              <button onClick={fetchProducts} className="bg-maroon text-white px-6 py-2.5 rounded-xl font-bold">Retry</button>
            </div>
          )}

          {/* Empty */}
          {!loading && !error && sorted.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <ShoppingBag size={56} className="text-stone-300 mb-4" />
              <h3 className="font-serif text-3xl text-charcoal mb-2">No products found</h3>
              <p className="text-stone-500 mb-6">Try adjusting your filters.</p>
              <button onClick={() => { setActiveSize(''); setActiveOccasion(''); setActiveColor(''); setPriceRange(null); }}
                className="bg-maroon text-white px-6 py-2.5 rounded-xl font-bold">Clear Filters</button>
            </div>
          )}

          {/* Grid */}
          {!loading && !error && sorted.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
              <AnimatePresence mode="popLayout">
                {sorted.map((product, i) => (
                  <motion.div key={product.id} layout
                    initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ delay: i * 0.04 }}
                    className="group bg-white rounded-2xl overflow-hidden border border-stone-200 hover:border-gold hover:shadow-xl transition-all">

                    {/* Image */}
                    <div className="relative aspect-[3/4] overflow-hidden bg-stone-100">
                      <img src={resolveImageUrl(product.image_url)} alt={product.name}
                        className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-700"
                        loading="lazy"
                        onError={e => { (e.target as HTMLImageElement).src = `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='400' viewBox='0 0 300 400'><rect width='300' height='400' fill='%23f5f0eb'/><text x='150' y='195' font-family='Georgia,serif' font-size='13' fill='%23c9a84c' text-anchor='middle'>Sanskriti Boutique</text><rect x='100' y='210' width='100' height='1' fill='%23c9a84c'/><text x='150' y='230' font-family='Georgia,serif' font-size='9' fill='%23b09050' text-anchor='middle'>Image Unavailable</text></svg>`; }}
                      />

                      {/* Watermark */}
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.04] mix-blend-overlay rotate-[-30deg] scale-150 select-none">
                        <span className="font-serif text-8xl font-black text-black tracking-[0.2em]">SANSKRITI</span>
                      </div>

                      {product.stock < 5 && product.stock > 0 && (
                        <span className="absolute top-2 right-2 bg-orange-500 text-white text-[9px] font-black px-2 py-0.5 rounded-full">Only {product.stock} left</span>
                      )}
                      {product.stock === 0 && (
                        <div className="absolute inset-0 bg-white/70 flex items-center justify-center">
                          <span className="bg-stone-800 text-white text-xs font-bold px-3 py-1 rounded-full">Out of Stock</span>
                        </div>
                      )}

                      {/* Hover actions */}
                      <div className="absolute inset-x-0 bottom-0 p-3 translate-y-full group-hover:translate-y-0 transition-transform duration-300 flex flex-col gap-2">
                        <div className="flex gap-2">
                          <button onClick={() => handleAddToCart(product)} disabled={product.stock === 0}
                            className="flex-1 bg-charcoal text-white text-xs font-bold py-2 rounded-xl hover:bg-gold hover:text-charcoal transition-colors disabled:bg-stone-300">
                            {addedId === product.id ? '✓ Added!' : 'Add to Cart'}
                          </button>
                          <button onClick={() => toggleWishlist(product.id)}
                            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${wishlistIds.includes(product.id) ? 'bg-maroon text-white' : 'bg-white text-charcoal hover:bg-maroon hover:text-white'}`}>
                            <Heart size={14} fill={wishlistIds.includes(product.id) ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Info */}
                    <div className="p-4">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-gold mb-0.5">{config.label}</p>
                      <h3 className="text-sm font-semibold text-charcoal mb-1 line-clamp-2">{product.name}</h3>
                      <div className="flex items-center gap-0.5 mb-2">
                        {[...Array(5)].map((_, si) => <Star key={si} size={9} fill="#C9A84C" className="text-gold" />)}
                        <span className="text-[10px] text-stone-400 ml-1">(12)</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-maroon text-base">₹{product.price.toLocaleString('en-IN')}</span>
                        <button onClick={() => handleAddToCart(product)} disabled={product.stock === 0}
                          className="p-2 bg-stone-50 rounded-full hover:bg-gold transition-colors text-charcoal disabled:text-stone-300">
                          <ShoppingBag size={15} />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}

          {/* AI Recommendations Section */}
          {firstProductId && !loading && (
            <ProductRecommendations productId={firstProductId} />
          )}
        </div>
      </div>

    </div>
  );
};
