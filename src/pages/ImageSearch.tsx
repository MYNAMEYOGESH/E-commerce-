import React, { useState, useEffect } from 'react';
import { Upload, X, Loader2, Camera, Search, Heart, ShoppingBag, Star } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Link, useNavigate } from 'react-router-dom';
import { resolveImageUrl } from '../components/ProductImage';

interface ImageSearchProps {
  addToCart: (p: any) => void;
}

export const ImageSearch: React.FC<ImageSearchProps> = ({ addToCart }) => {
  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<any[]>([]);
  const [detectedCategory, setDetectedCategory] = useState<string>('');
  const { token, user } = useAuth();
  const navigate = useNavigate();

  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [addedId, setAddedId] = useState<number | null>(null);

  // Fetch wishlist IDs if logged in
  const fetchWishlist = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/wishlist', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const list = await res.json();
        setWishlistIds(list.map((p: any) => p.id));
      }
    } catch (err) {
      console.error('Failed to fetch wishlist', err);
    }
  };

  useEffect(() => {
    fetchWishlist();
  }, [token]);

  const toggleWishlist = async (productId: number) => {
    if (!token) {
      navigate('/login');
      return;
    }
    const has = wishlistIds.includes(productId);
    try {
      const res = await fetch(has ? `/api/wishlist/${productId}` : '/api/wishlist', {
        method: has ? 'DELETE' : 'POST',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}` 
        },
        body: has ? undefined : JSON.stringify({ product_id: productId }),
      });
      if (res.ok) {
        setWishlistIds(prev => has ? prev.filter(id => id !== productId) : [...prev, productId]);
      }
    } catch (err) {
      console.error('Failed to toggle wishlist', err);
    }
  };

  const handleAddToCart = (product: any) => {
    addToCart(product);
    setAddedId(product.id);
    setTimeout(() => setAddedId(null), 1500);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSearch = async () => {
    if (!image) return;
    setLoading(true);
    try {
      const response = await fetch('/api/ai/image-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: image })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Server error');
      }
      setDetectedCategory(data.genderCategory || '');
      setResults(data.recommendations || []);
    } catch (err: any) {
      console.error('Search failed', err);
      // Show the actual error message from the backend (like the 503 indexing message)
      alert(err.message || 'Failed to analyze image. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-12 min-h-screen">
      <div className="text-center mb-12">
        <h1 className="text-4xl font-serif font-bold text-stone-900 mb-4">Discover Similar Styles</h1>
        <p className="text-stone-500 max-w-2xl mx-auto">
          Upload a photo of an outfit you love, and our AI will find similar matching items from our ethnic wear collection for Men, Women, and Kids.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-12 items-start">
        {/* Upload Section */}
        <div className="bg-white p-8 rounded-xl shadow-sm border border-stone-100">
          {!image ? (
            <label className="flex flex-col items-center justify-center w-full h-80 border-2 border-dashed border-stone-300 rounded-lg cursor-pointer hover:bg-stone-50 transition-colors">
              <div className="flex flex-col items-center justify-center pt-5 pb-6">
                <Camera className="w-12 h-12 text-stone-400 mb-4" />
                <p className="mb-2 text-sm text-stone-500 font-semibold">Click to upload or drag and drop</p>
                <p className="text-xs text-stone-400">PNG, JPG up to 5MB</p>
              </div>
              <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
            </label>
          ) : (
            <div className="space-y-6">
              <div className="relative rounded-lg overflow-hidden border border-stone-200">
                <img src={image} alt="Upload preview" className="w-full h-80 object-cover" />
                <button 
                  onClick={() => { setImage(null); setResults([]); setDetectedCategory(''); }}
                  className="absolute top-4 right-4 p-2 bg-stone-900/50 text-white rounded-full hover:bg-stone-900 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>
              <button 
                onClick={handleSearch}
                disabled={loading}
                className="w-full py-4 bg-terracotta text-white font-bold rounded-lg hover:bg-red-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
              >
                {loading ? <Loader2 className="animate-spin" /> : <Search />}
                {loading ? 'Analyzing Style & Fit...' : 'Find Similar Products'}
              </button>
            </div>
          )}
        </div>

        {/* Results Section */}
        <div>
          {loading ? (
            <div className="h-full flex flex-col items-center justify-center space-y-4 min-h-[300px]">
              <div className="w-16 h-16 border-4 border-terracotta/20 border-t-terracotta rounded-full animate-spin"></div>
              <p className="text-stone-500 font-medium">Scanning catalog...</p>
            </div>
          ) : results.length > 0 ? (
            <div>
              <div className="mb-6 flex items-center justify-between">
                <h3 className="text-xl font-bold font-serif text-stone-800">Perfect Matches</h3>
                {detectedCategory && (
                  <span className="px-3 py-1 bg-stone-100 text-stone-600 text-sm font-medium rounded-full">
                    Detected: {detectedCategory}
                  </span>
                )}
              </div>
              
              <div className="grid sm:grid-cols-2 gap-6">
                {results.map((product) => (
                  <div key={product.id} className="group bg-white rounded-2xl overflow-hidden border border-stone-200 hover:border-gold hover:shadow-xl transition-all">
                    {/* Image Container with Link overlay */}
                    <div className="relative aspect-[3/4] overflow-hidden bg-stone-100">
                      <Link to={`/products/${product.id}`}>
                        <img 
                          src={resolveImageUrl(product.image_url)} 
                          alt={product.name}
                          className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-700"
                          onError={e => { (e.target as HTMLImageElement).src = `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='400' viewBox='0 0 300 400'><rect width='300' height='400' fill='%23f5f0eb'/><text x='150' y='195' font-family='Georgia,serif' font-size='13' fill='%23c9a84c' text-anchor='middle'>Sanskriti Boutique</text><rect x='100' y='210' width='100' height='1' fill='%23c9a84c'/><text x='150' y='230' font-family='Georgia,serif' font-size='9' fill='%23b09050' text-anchor='middle'>Image Unavailable</text></svg>`; }}
                        />
                      </Link>

                      {/* Premium Watermark Overlay */}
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
                          <span className="bg-stone-850 text-white text-[10px] font-bold px-3 py-1 rounded-full">Out of Stock</span>
                        </div>
                      )}

                      {/* Hover actions */}
                      <div className="absolute inset-x-0 bottom-0 p-3 translate-y-full group-hover:translate-y-0 transition-transform duration-300 flex flex-col gap-2 bg-gradient-to-t from-black/60 to-transparent">
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleAddToCart(product)}
                            disabled={product.stock === 0}
                            className="flex-1 bg-charcoal text-white text-[11px] font-bold py-2 rounded-xl hover:bg-gold hover:text-charcoal transition-colors disabled:bg-stone-300 disabled:text-stone-500 shadow-md">
                            {addedId === product.id ? '✓ Added!' : 'Add to Cart'}
                          </button>
                          <button 
                            onClick={() => toggleWishlist(product.id)}
                            className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${wishlistIds.includes(product.id) ? 'bg-maroon text-white' : 'bg-white text-charcoal hover:bg-maroon hover:text-white'} shadow-md`}>
                            <Heart size={14} fill={wishlistIds.includes(product.id) ? 'currentColor' : 'none'} />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Product Info */}
                    <div className="p-4">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-gold mb-0.5">{product.category}</p>
                      <Link to={`/products/${product.id}`} className="hover:underline">
                        <h3 className="text-sm font-semibold text-charcoal mb-1 line-clamp-2">{product.name}</h3>
                      </Link>
                      <div className="flex items-center gap-0.5 mb-2">
                        {[...Array(5)].map((_, si) => <Star key={si} size={9} fill="#C9A84C" className="text-gold" />)}
                        <span className="text-[10px] text-stone-400 ml-1">(12)</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-maroon text-base">₹{product.price.toLocaleString('en-IN')}</span>
                        <button 
                          onClick={() => handleAddToCart(product)} 
                          disabled={product.stock === 0}
                          className="p-2 bg-stone-50 rounded-full hover:bg-gold transition-colors text-charcoal disabled:text-stone-300">
                          <ShoppingBag size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

            </div>
          ) : image && !loading ? (
             <div className="h-full flex flex-col items-center justify-center text-center space-y-4 min-h-[300px] bg-stone-50 rounded-xl p-8">
              <p className="text-stone-500">No close matches found. Try another angle or a different piece of clothing.</p>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-4 min-h-[300px] border-2 border-dashed border-stone-200 rounded-xl p-8">
              <Camera className="w-16 h-16 text-stone-200" />
              <p className="text-stone-400 font-medium">Upload an image to see similar products</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
