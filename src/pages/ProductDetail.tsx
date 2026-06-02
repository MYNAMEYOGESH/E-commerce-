import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag, Heart, Star, Sparkles, Shield,
  Truck, RotateCcw, AlertCircle, Loader2, Scissors
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { resolveImageUrl } from '../components/ProductImage';
import { ProductRecommendations } from '../components/ProductRecommendations';

interface Product {
  id: number;
  name: string;
  category: string;
  gender_category: string;
  sub_category: string;
  size: string;
  age_group: string;
  description: string;
  price: number;
  stock: number;
  image_url: string;
}

interface ProductDetailProps {
  addToCart: (p: any) => void;
}

export const ProductDetail: React.FC<ProductDetailProps> = ({ addToCart }) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { token } = useAuth();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);

  // Fetch product detail and wishlist state
  useEffect(() => {
    const fetchProduct = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/products/${id}`);
        if (!res.ok) {
          if (res.status === 404) throw new Error('Product not found');
          throw new Error('Could not load product details');
        }
        const data = await res.json();
        setProduct(data);
      } catch (err: any) {
        setError(err.message || 'Something went wrong');
      } finally {
        setLoading(false);
      }
    };

    const fetchWishlist = async () => {
      if (!token) return;
      try {
        const res = await fetch('/api/wishlist', {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const list = await res.json();
          const ids = list.map((p: any) => p.id);
          setWishlistIds(ids);
          setIsFavorite(ids.includes(Number(id)));
        }
      } catch (err) {
        console.error('Error fetching wishlist', err);
      }
    };

    fetchProduct();
    fetchWishlist();
  }, [id, token]);

  const handleAddToCart = () => {
    if (!product) return;
    addToCart(product);
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  const handleToggleWishlist = async () => {
    if (!product) return;
    if (!token) {
      navigate('/login');
      return;
    }

    try {
      const has = wishlistIds.includes(product.id);
      const res = await fetch(has ? `/api/wishlist/${product.id}` : '/api/wishlist', {
        method: has ? 'DELETE' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: has ? undefined : JSON.stringify({ product_id: product.id }),
      });

      if (res.ok) {
        setWishlistIds(prev => has ? prev.filter(x => x !== product.id) : [...prev, product.id]);
        setIsFavorite(!has);
      }
    } catch (err) {
      console.error('Failed to toggle wishlist', err);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-24 flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <Loader2 className="animate-spin text-maroon" size={48} />
        <p className="text-stone-500 font-medium">Loading product details...</p>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-24 flex flex-col items-center justify-center min-h-[60vh] text-center">
        <AlertCircle className="text-red-500 mb-4" size={48} />
        <h3 className="font-serif text-3xl text-charcoal mb-2">Product Not Found</h3>
        <p className="text-stone-500 mb-6">{error || 'The product you are looking for does not exist or has been removed.'}</p>
        <Link to="/products" className="bg-maroon text-white px-6 py-3 rounded-xl font-bold hover:bg-maroon-dark transition-all">
          Browse Products
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-cream min-h-screen py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumbs */}
        <nav className="flex text-sm text-stone-500 mb-8" aria-label="Breadcrumb">
          <ol className="inline-flex items-center space-x-1 md:space-x-3">
            <li>
              <Link to="/" className="hover:text-maroon transition-colors">Home</Link>
            </li>
            <li>
              <span className="mx-2 text-stone-400">/</span>
              <Link to="/products" className="hover:text-maroon transition-colors">Products</Link>
            </li>
            <li>
              <span className="mx-2 text-stone-400">/</span>
              <span className="text-stone-800 font-medium truncate max-w-[200px] inline-block align-bottom">
                {product.name}
              </span>
            </li>
          </ol>
        </nav>

        {/* Main Product Section */}
        <div className="bg-white rounded-3xl shadow-sm border border-stone-200 overflow-hidden mb-16">
          <div className="grid md:grid-cols-2 gap-8 lg:gap-12 p-6 sm:p-8 lg:p-12">
            {/* Image Column */}
            <div className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-stone-50 group border border-stone-100">
              <img
                src={resolveImageUrl(product.image_url)}
                alt={product.name}
                className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
                onError={e => { (e.target as HTMLImageElement).src = `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='400' viewBox='0 0 300 400'><rect width='300' height='400' fill='%23f5f0eb'/><text x='150' y='195' font-family='Georgia,serif' font-size='13' fill='%23c9a84c' text-anchor='middle'>Sanskriti Boutique</text></svg>`; }}
              />

              {/* Premium Watermark */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.03] mix-blend-overlay rotate-[-30deg] scale-150 select-none">
                <span className="font-serif text-8xl font-black text-black tracking-[0.2em]">SANSKRITI</span>
              </div>

              {/* Status Badges */}
              {product.gender_category && (
                <span className={`absolute top-4 left-4 text-white text-xs font-black px-3 py-1 rounded-full shadow-sm
                  ${product.gender_category === 'Men' ? 'bg-blue-700' : product.gender_category === 'Kids' ? 'bg-emerald-600' : 'bg-maroon'}`}>
                  {product.gender_category}
                </span>
              )}

              {product.stock < 5 && product.stock > 0 && (
                <span className="absolute top-4 right-4 bg-orange-500 text-white text-xs font-black px-3 py-1 rounded-full shadow-sm">
                  Only {product.stock} left in stock
                </span>
              )}
              {product.stock === 0 && (
                <div className="absolute inset-0 bg-white/85 backdrop-blur-xs flex items-center justify-center">
                  <span className="bg-stone-850 text-white text-sm font-bold px-6 py-2.5 rounded-full shadow">Out of Stock</span>
                </div>
              )}
            </div>

            {/* Info Column */}
            <div className="flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                {/* Category & Tags */}
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black uppercase tracking-widest text-gold">{product.category}</span>
                  {product.size && product.size !== 'Free Size' && (
                    <>
                      <span className="w-1 h-1 rounded-full bg-stone-300"></span>
                      <span className="text-xs font-bold text-stone-500">Size: {product.size}</span>
                    </>
                  )}
                </div>

                {/* Title */}
                <h1 className="font-serif text-3xl sm:text-4xl text-charcoal font-semibold leading-tight">
                  {product.name}
                </h1>

                {/* Rating */}
                <div className="flex items-center gap-1">
                  <div className="flex items-center">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} size={16} fill="#C9A84C" className="text-gold" />
                    ))}
                  </div>
                  <span className="text-sm text-stone-500 font-medium ml-1">4.8 (12 reviews)</span>
                </div>

                {/* Divider */}
                <hr className="border-stone-200" />

                {/* Price */}
                <div className="py-2">
                  <span className="font-serif text-3xl font-bold text-maroon">₹{product.price.toLocaleString('en-IN')}</span>
                  <p className="text-xs text-stone-400 mt-1">Inclusive of all taxes</p>
                </div>

                {/* Description */}
                <div className="space-y-2">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-stone-750">Details & Description</h3>
                  <p className="text-stone-600 text-sm leading-relaxed whitespace-pre-line">
                    {product.description || 'No description available for this exquisite product.'}
                  </p>
                </div>
              </div>

              {/* Stitching Customization Option Card */}
              {['Sarees', 'Lehengas', 'Suits', 'Kurtis'].includes(product.category) && (
                <div className="bg-gold/10 border border-gold/30 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 bg-maroon text-gold-light rounded-xl flex-shrink-0 mt-0.5 shadow-sm">
                      <Scissors size={18} />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-charcoal flex items-center gap-1.5">
                        Boutique Stitching & Custom Fitting <Sparkles size={12} className="text-gold" fill="currentColor" />
                      </h4>
                      <p className="text-xs text-stone-500 mt-1 leading-relaxed">Want this outfit custom-tailored to your dimensions? Choose necklines, sleeves, fit tiers, and decorations in our Stitch Studio.</p>
                    </div>
                  </div>
                  <Link to="/stitch" className="bg-maroon hover:bg-maroon-dark text-white text-xs font-bold px-4 py-2.5 rounded-xl transition-colors shrink-0 whitespace-nowrap shadow shadow-maroon/10">
                    Design Stitching
                  </Link>
                </div>
              )}

              {/* Action Section */}
              <div className="space-y-6 pt-4">
                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row gap-4">
                  <button
                    onClick={handleAddToCart}
                    disabled={product.stock === 0}
                    className="flex-1 h-14 bg-charcoal text-white font-bold rounded-xl hover:bg-gold hover:text-charcoal transition-all disabled:bg-stone-300 disabled:text-stone-500 flex items-center justify-center gap-2 shadow-lg"
                  >
                    <ShoppingBag size={20} />
                    {added ? '✓ Added to Cart!' : 'Add to Cart'}
                  </button>

                  <button
                    onClick={handleToggleWishlist}
                    className={`h-14 px-6 rounded-xl border flex items-center justify-center transition-all gap-2
                      ${isFavorite
                        ? 'bg-maroon border-maroon text-white hover:bg-maroon-dark'
                        : 'border-stone-300 text-charcoal hover:bg-stone-50'}`}
                  >
                    <Heart size={20} fill={isFavorite ? 'currentColor' : 'none'} />
                    <span>{isFavorite ? 'Saved in Wishlist' : 'Add to Wishlist'}</span>
                  </button>
                </div>

                {/* Divider */}
                <hr className="border-stone-200" />

                {/* Trust Highlights */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  <div className="flex items-center gap-3 text-stone-600">
                    <Shield className="text-gold flex-shrink-0" size={20} />
                    <div>
                      <h4 className="text-xs font-bold text-charcoal">Handloom Certified</h4>
                      <p className="text-[10px] text-stone-500">100% Genuine fabric</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-stone-600">
                    <Truck className="text-gold flex-shrink-0" size={20} />
                    <div>
                      <h4 className="text-xs font-bold text-charcoal">Free Shipping</h4>
                      <p className="text-[10px] text-stone-500">Fast delivery across India</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-stone-600">
                    <RotateCcw className="text-gold flex-shrink-0" size={20} />
                    <div>
                      <h4 className="text-xs font-bold text-charcoal">Easy Returns</h4>
                      <p className="text-[10px] text-stone-500">Hassle-free 7-day policy</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* AI Recommendations Section */}
        <ProductRecommendations productId={product.id} />
      </div>
    </div>
  );
};
