import React, { useEffect, useState, useCallback } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import {
  ShoppingBag, Heart, Star, Filter, ChevronDown,
  Loader2, AlertCircle, Sparkles, X, SlidersHorizontal
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CATEGORY_MAP, ALL_GENDERS, type Gender } from '../utils/categories';
import { resolveImageUrl } from '../components/ProductImage';

interface Product {
  id: number; name: string; category: string;
  gender_category: string; sub_category: string;
  size: string; age_group: string;
  description: string; price: number; stock: number; image_url: string;
}
interface ProductsProps { addToCart: (p: Product) => void; }

const SORT_OPTIONS = ['Featured', 'Price: Low to High', 'Price: High to Low', 'Newest First'];
const PRICE_RANGES = [
  { label: 'Under ₹1,000',   min: 0,     max: 1000   },
  { label: '₹1,000 – 3,000', min: 1000,  max: 3000   },
  { label: '₹3,000 – 7,000', min: 3000,  max: 7000   },
  { label: '₹7,000 – 15,000',min: 7000,  max: 15000  },
  { label: 'Above ₹15,000',  min: 15000, max: 999999 },
];

export const Products: React.FC<ProductsProps> = ({ addToCart }) => {
  const { token } = useAuth();
  const location   = useLocation();
  const navigate   = useNavigate();
  const params     = new URLSearchParams(location.search);

  // ── Filter State ─────────────────────────────────────────────────────────
  const [activeGender,   setActiveGender]   = useState<string>(params.get('gender')   || '');
  const [activeCategory, setActiveCategory] = useState<string>(params.get('category') || '');
  const [activeSize,     setActiveSize]     = useState<string>(params.get('size')     || '');
  const [activeAgeGroup, setActiveAgeGroup] = useState<string>(params.get('age_group')|| '');
  const [activeSort,     setActiveSort]     = useState('Featured');
  const [priceRange,     setPriceRange]     = useState<{min:number,max:number}|null>(null);
  const [showFilter,     setShowFilter]     = useState(false);

  // ── Data State ────────────────────────────────────────────────────────────
  const [products,    setProducts]    = useState<Product[]>([]);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState<string | null>(null);
  const [addedId,     setAddedId]     = useState<number | null>(null);

  // ── Derived ───────────────────────────────────────────────────────────────
  const genderGroup = CATEGORY_MAP.find(g => g.gender === activeGender);

  const buildQuery = useCallback(() => {
    const q = new URLSearchParams();
    if (activeGender)   q.set('gender',   activeGender);
    if (activeCategory) q.set('category', activeCategory);
    if (activeSize)     q.set('size',     activeSize);
    if (activeAgeGroup) q.set('age_group',activeAgeGroup);
    if (priceRange)     { q.set('min_price', String(priceRange.min)); q.set('max_price', String(priceRange.max)); }
    return q.toString();
  }, [activeGender, activeCategory, activeSize, activeAgeGroup, priceRange]);

  const fetchProducts = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const search = params.get('search') || '';
      const q = buildQuery();
      const url = `/api/products?${q}${search ? `&search=${encodeURIComponent(search)}` : ''}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error();
      setProducts(await res.json());
    } catch { setError('Could not load products. Please try again.'); }
    finally  { setLoading(false); }
  }, [buildQuery, location.search]);

  const fetchWishlist = async () => {
    if (!token) return;
    const res = await fetch('/api/wishlist', { headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) setWishlistIds((await res.json()).map((p: any) => p.id));
  };

  useEffect(() => { fetchProducts(); fetchWishlist(); }, [token, activeGender, activeCategory, activeSize, activeAgeGroup, priceRange]);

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

  // Client-side sort
  const sorted = [...products].sort((a, b) => {
    if (activeSort === 'Price: Low to High')  return a.price - b.price;
    if (activeSort === 'Price: High to Low')  return b.price - a.price;
    return 0;
  });

  const resetFilters = () => {
    setActiveGender(''); setActiveCategory(''); setActiveSize('');
    setActiveAgeGroup(''); setPriceRange(null);
  };

  const hasFilters = !!(activeGender || activeCategory || activeSize || activeAgeGroup || priceRange);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="bg-cream min-h-screen">
      {/* Header */}
      <div className="bg-charcoal text-white py-10 px-6">
        <div className="max-w-screen-2xl mx-auto">
          <div className="flex items-end justify-between">
            <div>
              <div className="flex items-center gap-2 text-gold mb-2 text-xs font-bold uppercase tracking-widest">
                <Sparkles size={12} /> {activeGender || 'All'} Collection
              </div>
              <h1 className="font-serif text-4xl">
                {activeCategory || (activeGender ? `${activeGender}'s Wear` : 'All Products')}
              </h1>
              <p className="text-white/50 text-sm mt-1">{sorted.length} items found</p>
            </div>

            {/* Gender Quick Tabs */}
            <div className="hidden md:flex gap-2">
              <button onClick={() => { setActiveGender(''); setActiveCategory(''); }}
                className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all
                  ${!activeGender ? 'bg-gold text-charcoal' : 'bg-white/10 text-white/70 hover:bg-white/20'}`}>
                All
              </button>
              {ALL_GENDERS.map(g => (
                <button key={g} onClick={() => { setActiveGender(g); setActiveCategory(''); setActiveSize(''); setActiveAgeGroup(''); }}
                  className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all
                    ${activeGender === g ? 'bg-gold text-charcoal' : 'bg-white/10 text-white/70 hover:bg-white/20'}`}>
                  {g}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-screen-2xl mx-auto px-4 py-8 flex gap-6">

        {/* ── SIDEBAR FILTER ── */}
        <aside className={`flex-shrink-0 w-64 space-y-6 ${showFilter ? 'block' : 'hidden'} md:block`}>

          {/* Active Filters */}
          {hasFilters && (
            <div className="bg-gold/10 border border-gold/30 rounded-2xl p-4">
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-black uppercase tracking-widest text-charcoal">Active Filters</p>
                <button onClick={resetFilters} className="text-xs text-maroon font-bold hover:underline">Clear All</button>
              </div>
              <div className="flex flex-wrap gap-2">
                {activeGender   && <span className="flex items-center gap-1 bg-maroon text-white text-[10px] font-bold px-2 py-1 rounded-full">{activeGender}<button onClick={() => setActiveGender('')}><X size={10}/></button></span>}
                {activeCategory && <span className="flex items-center gap-1 bg-maroon text-white text-[10px] font-bold px-2 py-1 rounded-full">{activeCategory}<button onClick={() => setActiveCategory('')}><X size={10}/></button></span>}
                {activeSize     && <span className="flex items-center gap-1 bg-maroon text-white text-[10px] font-bold px-2 py-1 rounded-full">{activeSize}<button onClick={() => setActiveSize('')}><X size={10}/></button></span>}
                {activeAgeGroup && <span className="flex items-center gap-1 bg-maroon text-white text-[10px] font-bold px-2 py-1 rounded-full">{activeAgeGroup}<button onClick={() => setActiveAgeGroup('')}><X size={10}/></button></span>}
              </div>
            </div>
          )}

          {/* Gender */}
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-stone-200">
            <p className="text-xs font-black uppercase tracking-widest text-charcoal mb-4">Gender</p>
            {['', ...ALL_GENDERS].map(g => (
              <button key={g} onClick={() => { setActiveGender(g); setActiveCategory(''); setActiveSize(''); setActiveAgeGroup(''); }}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm mb-1 transition-colors
                  ${activeGender === g ? 'bg-maroon text-white font-bold' : 'text-stone-600 hover:bg-smoke'}`}>
                {g || 'All Genders'}
              </button>
            ))}
          </div>

          {/* Sub-Category */}
          {genderGroup && (
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-stone-200">
              <p className="text-xs font-black uppercase tracking-widest text-charcoal mb-4">Category</p>
              {genderGroup.categories.map(cat => (
                <button key={cat.value} onClick={() => setActiveCategory(cat.value === activeCategory ? '' : cat.value)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm mb-1 transition-colors
                    ${activeCategory === cat.value ? 'bg-maroon text-white font-bold' : 'text-stone-600 hover:bg-smoke'}`}>
                  {cat.label}
                </button>
              ))}
            </div>
          )}

          {/* Sizes */}
          {genderGroup && (
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-stone-200">
              <p className="text-xs font-black uppercase tracking-widest text-charcoal mb-4">Size</p>
              <div className="flex flex-wrap gap-2">
                {genderGroup.sizes.map(sz => (
                  <button key={sz} onClick={() => setActiveSize(sz === activeSize ? '' : sz)}
                    className={`px-3 py-1.5 border rounded-lg text-xs font-semibold transition-colors
                      ${activeSize === sz ? 'bg-maroon text-white border-maroon' : 'border-stone-200 text-charcoal hover:border-maroon hover:text-maroon'}`}>
                    {sz}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Age Group (Kids only) */}
          {activeGender === 'Kids' && genderGroup?.ageGroups && (
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-stone-200">
              <p className="text-xs font-black uppercase tracking-widest text-charcoal mb-4">Age Group</p>
              {genderGroup.ageGroups.map(ag => (
                <button key={ag} onClick={() => setActiveAgeGroup(ag === activeAgeGroup ? '' : ag)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-sm mb-1 transition-colors
                    ${activeAgeGroup === ag ? 'bg-maroon text-white font-bold' : 'text-stone-600 hover:bg-smoke'}`}>
                  {ag}
                </button>
              ))}
            </div>
          )}

          {/* Price Range */}
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-stone-200">
            <p className="text-xs font-black uppercase tracking-widest text-charcoal mb-4">Price Range</p>
            {PRICE_RANGES.map(pr => (
              <button key={pr.label}
                onClick={() => setPriceRange(priceRange?.min === pr.min ? null : pr)}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm mb-1 transition-colors
                  ${priceRange?.min === pr.min ? 'bg-maroon text-white font-bold' : 'text-stone-600 hover:bg-smoke'}`}>
                {pr.label}
              </button>
            ))}
          </div>
        </aside>

        {/* ── PRODUCT GRID ── */}
        <div className="flex-1">
          {/* Toolbar */}
          <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
            <button onClick={() => setShowFilter(!showFilter)}
              className="md:hidden flex items-center gap-2 bg-white border border-stone-200 rounded-xl px-4 py-2.5 text-sm font-bold text-charcoal hover:border-maroon transition-colors">
              <SlidersHorizontal size={16} /> Filters
            </button>
            <div className="flex items-center gap-2 ml-auto">
              <span className="text-xs text-stone-500">Sort by:</span>
              {SORT_OPTIONS.map(opt => (
                <button key={opt} onClick={() => setActiveSort(opt)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors hidden md:block
                    ${activeSort === opt ? 'bg-maroon text-white' : 'bg-white border border-stone-200 text-charcoal hover:border-maroon'}`}>
                  {opt}
                </button>
              ))}
              <select value={activeSort} onChange={e => setActiveSort(e.target.value)}
                className="md:hidden border border-stone-200 rounded-lg px-3 py-2 text-xs bg-white focus:outline-none">
                {SORT_OPTIONS.map(o => <option key={o}>{o}</option>)}
              </select>
            </div>
          </div>

          {/* States */}
          {loading && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="bg-white rounded-2xl overflow-hidden border border-stone-100">
                  <div className="aspect-[3/4] skeleton" />
                  <div className="p-4 space-y-2"><div className="h-3 skeleton rounded" /><div className="h-4 skeleton rounded w-2/3" /></div>
                </div>
              ))}
            </div>
          )}

          {error && !loading && (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <AlertCircle size={48} className="text-red-300 mb-4" />
              <h3 className="font-serif text-2xl text-charcoal mb-2">Something went wrong</h3>
              <p className="text-stone-500 mb-6">{error}</p>
              <button onClick={fetchProducts} className="bg-maroon text-white px-6 py-2.5 rounded-xl font-bold hover:bg-maroon-dark transition-colors">Retry</button>
            </div>
          )}

          {!loading && !error && sorted.length === 0 && (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <ShoppingBag size={56} className="text-stone-300 mb-4" />
              <h3 className="font-serif text-3xl text-charcoal mb-2">No products found</h3>
              <p className="text-stone-500 mb-6">Try adjusting your filters or browse all categories.</p>
              <button onClick={resetFilters} className="bg-maroon text-white px-6 py-2.5 rounded-xl font-bold hover:bg-maroon-dark transition-colors">Clear Filters</button>
            </div>
          )}

          {!loading && !error && sorted.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
              <AnimatePresence mode="popLayout">
                {sorted.map((product, i) => (
                  <motion.div key={product.id} layout
                    initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ delay: i * 0.04 }}
                    className="group bg-white rounded-2xl overflow-hidden border border-stone-200 hover:border-gold hover:shadow-xl transition-all">

                    {/* Image */}
                    <div className="relative aspect-[3/4] overflow-hidden bg-stone-100 group">
                      <img src={resolveImageUrl(product.image_url)} alt={product.name}
                        className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-700"
                        loading="lazy"
                        onError={e => { (e.target as HTMLImageElement).src = `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='400' viewBox='0 0 300 400'><rect width='300' height='400' fill='%23f5f0eb'/><text x='150' y='195' font-family='Georgia,serif' font-size='13' fill='%23c9a84c' text-anchor='middle'>Sanskriti Boutique</text><rect x='100' y='210' width='100' height='1' fill='%23c9a84c'/><text x='150' y='230' font-family='Georgia,serif' font-size='9' fill='%23b09050' text-anchor='middle'>Image Unavailable</text></svg>`; }}
                      />

                      {/* Watermark Overlay */}
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.04] mix-blend-overlay rotate-[-30deg] scale-150 select-none">
                        <span className="font-serif text-8xl font-black text-black tracking-[0.2em]">SANSKRITI</span>
                      </div>
                      
                      {/* Gender badge */}
                      {product.gender_category && (
                        <span className={`absolute top-2 left-2 text-white text-[9px] font-black px-2 py-0.5 rounded-full
                          ${product.gender_category === 'Men' ? 'bg-blue-700' : product.gender_category === 'Kids' ? 'bg-emerald-600' : 'bg-maroon'}`}>
                          {product.gender_category}
                        </span>
                      )}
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
                          <button
                            onClick={() => handleAddToCart(product)}
                            disabled={product.stock === 0}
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
                      <p className="text-[10px] font-bold uppercase tracking-widest text-gold mb-0.5">{product.category}{product.size && product.size !== 'Free Size' ? ` · ${product.size}` : ''}</p>
                      <h3 className="text-sm font-semibold text-charcoal mb-1 line-clamp-2">{product.name}</h3>
                      <div className="flex items-center gap-0.5 mb-2">
                        {[...Array(5)].map((_, si) => <Star key={si} size={9} fill="#C9A84C" className="text-gold" />)}
                        <span className="text-[10px] text-stone-400 ml-1">(12)</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-maroon text-base">₹{product.price.toLocaleString('en-IN')}</span>
                        <button onClick={() => handleAddToCart(product)} disabled={product.stock === 0}
                          className="p-2 bg-smoke rounded-full hover:bg-gold transition-colors text-charcoal disabled:text-stone-300">
                          <ShoppingBag size={15} />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>
      
    </div>
  );
};
