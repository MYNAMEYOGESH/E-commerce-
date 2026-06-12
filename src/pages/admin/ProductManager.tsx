import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { Plus, Edit2, Trash2, Loader2, X, Upload, Image as ImageIcon, Link as LinkIcon, CheckCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { CATEGORY_MAP, ALL_GENDERS, type Gender } from '../../utils/categories';

interface Product {
  id: number; name: string; category: string;
  gender_category: string; sub_category: string;
  size: string; age_group: string;
  description: string; price: number; stock: number; image_url: string;
}

const EMPTY_FORM = {
  name: '', category: '', gender_category: 'Women' as Gender,
  sub_category: '', size: 'Free Size', age_group: '',
  description: '', price: 0, stock: 0, image_url: ''
};

// Helper: resolve image URL – local paths start with /uploads/, external with http
const resolveImg = (url: string) => {
  if (!url) return '';
  if (url.startsWith('http') || url.startsWith('//')) return url;
  // Local file served by Express static middleware
  return `http://localhost:3000${url}`;
};

export const ProductManager: React.FC = () => {
  const { token, isAdmin } = useAuth();
  const [products,        setProducts]       = useState<Product[]>([]);
  const [loading,         setLoading]        = useState(true);
  const [showModal,       setShowModal]      = useState(false);
  const [editingProduct,  setEditingProduct] = useState<Product | null>(null);
  const [productToDelete, setProductToDelete]= useState<number | null>(null);
  const [filterGender,    setFilterGender]   = useState<string>('');
  const [formData,        setFormData]       = useState({ ...EMPTY_FORM });

  // Pagination & Search state
  const [searchTerm,      setSearchTerm]     = useState<string>(prev => prev || '');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [currentPage,     setCurrentPage]    = useState<number>(1);
  const [totalPages,      setTotalPages]     = useState<number>(1);
  const [totalCount,      setTotalCount]     = useState<number>(0);
  const [error,           setError]          = useState<string | null>(null);

  // Upload state
  const [imageMode,       setImageMode]      = useState<'url' | 'upload'>('url');
  const [uploadFile,      setUploadFile]     = useState<File | null>(null);
  const [uploadPreview,   setUploadPreview]  = useState<string>('');
  const [uploading,       setUploading]      = useState(false);
  const [uploadSuccess,   setUploadSuccess]  = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const formCatGroup = CATEGORY_MAP.find(g => g.gender === formData.gender_category);

  // Debounce search input
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setCurrentPage(1); // Reset page on search change
    }, 300);
    return () => clearTimeout(handler);
  }, [searchTerm]);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (filterGender) params.set('gender', filterGender);
      if (debouncedSearch) params.set('search', debouncedSearch);
      params.set('page', String(currentPage));
      params.set('limit', '20');

      const url = `/api/products?${params.toString()}`;
      console.log(`[ProductManager] Requesting products: ${url}`);
      const res = await fetch(url);
      if (!res.ok) throw new Error();
      
      const data = await res.json();
      if (Array.isArray(data)) {
        setProducts(data);
        setTotalPages(1);
        setTotalCount(data.length);
      } else if (data && Array.isArray(data.products)) {
        setProducts(data.products);
        setTotalPages(data.totalPages || 1);
        setTotalCount(data.total || data.products.length);
      }
    } catch (err) {
      console.error(err);
      setError('Failed to load products. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [filterGender, debouncedSearch, currentPage]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const openAdd = () => {
    setEditingProduct(null);
    setFormData({ ...EMPTY_FORM });
    setImageMode('url');
    setUploadFile(null);
    setUploadPreview('');
    setUploadSuccess(false);
    setShowModal(true);
  };

  const openEdit = (p: Product) => {
    setEditingProduct(p);
    setFormData({
      name: p.name, category: p.category,
      gender_category: (p.gender_category as Gender) || 'Women',
      sub_category: p.sub_category || '',
      size: p.size || 'Free Size',
      age_group: p.age_group || '',
      description: p.description, price: p.price,
      stock: p.stock, image_url: p.image_url,
    });
    // Detect local vs external
    setImageMode(p.image_url?.startsWith('/uploads/') ? 'upload' : 'url');
    setUploadPreview(p.image_url?.startsWith('/uploads/') ? resolveImg(p.image_url) : '');
    setUploadFile(null);
    setUploadSuccess(false);
    setShowModal(true);
  };

  // 1. Upload image file → backend, get back the /uploads/... path
  const handleFileSelect = (file: File) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      alert('Only JPG, PNG, WEBP files allowed'); return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert('File must be under 5MB'); return;
    }
    setUploadFile(file);
    setUploadPreview(URL.createObjectURL(file));
    setUploadSuccess(false);
  };

  const handleUploadToServer = async () => {
    if (!uploadFile) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append('image', uploadFile);
      form.append('gender_category', formData.gender_category.toLowerCase());
      const res = await fetch('/api/admin/products/upload-image', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const data = await res.json();
      if (res.ok) {
        setFormData(prev => ({ ...prev, image_url: data.image_url }));
        setUploadSuccess(true);
      } else {
        alert(data.error || 'Upload failed');
      }
    } catch (err) {
      alert('Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const url    = editingProduct ? `/api/admin/products/${editingProduct.id}` : '/api/admin/products';
    const method = editingProduct ? 'PUT' : 'POST';
    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(formData),
      });
      if (res.ok) { 
        setShowModal(false); 
        setEditingProduct(null); 
        if (!editingProduct) {
          setCurrentPage(1);
        }
        fetchProducts(); 
      }
      else { const d = await res.json(); alert(d.error || 'Failed to save product'); }
    } catch (err) { console.error(err); }
  };

  const handleDelete = async () => {
    if (!productToDelete) return;
    await fetch(`/api/admin/products/${productToDelete}`, {
      method: 'DELETE', headers: { Authorization: `Bearer ${token}` }
    });
    setProductToDelete(null); 
    fetchProducts();
  };

  const genderBadgeClass = (g: string) =>
    g === 'Men'  ? 'bg-blue-100 text-blue-700' :
    g === 'Kids' ? 'bg-emerald-100 text-emerald-700' :
                   'bg-maroon/10 text-maroon';

  const previewUrl = formData.image_url
    ? (formData.image_url.startsWith('/uploads/') ? resolveImg(formData.image_url) : formData.image_url)
    : uploadPreview;

  return (
    <div className="max-w-screen-2xl mx-auto px-4 py-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
        <div>
          <h2 className="font-serif text-4xl text-charcoal">Product Management</h2>
          <p className="text-stone-500 text-sm mt-1">
            Manage Women, Men & Kids inventory — {totalCount || products.length} products
          </p>
        </div>
        {isAdmin() && (
          <button onClick={openAdd}
            className="flex items-center gap-2 bg-maroon text-white px-6 py-3 rounded-xl hover:bg-maroon-dark transition-colors font-bold shadow-lg shadow-maroon/20">
            <Plus size={18} /> Add New Product
          </button>
        )}
      </div>

      {/* Search and Filters Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        {/* Gender Filter Tabs */}
        <div className="flex gap-2 flex-wrap">
          {['', ...ALL_GENDERS].map(g => (
            <button key={g} onClick={() => { setFilterGender(g); setCurrentPage(1); }}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all
                ${filterGender === g ? 'bg-maroon text-white shadow-md' : 'bg-white border border-stone-200 text-charcoal hover:border-maroon'}`}>
              {g === 'Women' && '👗'} {g === 'Men' && '👔'} {g === 'Kids' && '🧒'}
              {g || 'All Categories'}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative w-full md:w-80">
          <input
            type="text"
            placeholder="Search products by name..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full px-4 py-2 rounded-full border border-stone-200 focus:outline-none focus:ring-2 focus:ring-maroon/30 text-sm pl-10"
          />
          <span className="absolute left-3.5 top-2.5 text-stone-400">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </span>
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-3 top-2.5 text-stone-400 hover:text-stone-600"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Grid or States */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
          {[...Array(10)].map((_, i) => (
            <div key={i} className="bg-white rounded-2xl overflow-hidden border border-stone-100 p-4 space-y-3 animate-pulse">
              <div className="aspect-[3/4] bg-stone-100 rounded-xl" />
              <div className="h-4 bg-stone-150 rounded w-2/3" />
              <div className="h-3 bg-stone-150 rounded w-1/2" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="text-center py-12">
          <p className="text-red-500 text-sm font-semibold">{error}</p>
          <button onClick={fetchProducts} className="mt-4 px-4 py-2 bg-maroon text-white rounded-xl text-xs font-bold hover:bg-maroon-dark">Retry</button>
        </div>
      ) : products.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-3xl border border-stone-150 p-8">
          <p className="text-stone-400 text-sm font-medium">No products found matching the criteria.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
            {products.map(product => (
              <div key={product.id} className="bg-white rounded-2xl overflow-hidden shadow-sm border border-stone-100 flex flex-col hover:shadow-lg transition-shadow">
                <div className="aspect-[3/4] relative overflow-hidden bg-stone-100">
                  <img
                    src={resolveImg(product.image_url)}
                    alt={product.name}
                    className="w-full h-full object-cover object-top"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={e => { (e.target as HTMLImageElement).src = `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='400' viewBox='0 0 300 400'><rect width='300' height='400' fill='%23f5f0eb'/><text x='150' y='195' font-family='Georgia,serif' font-size='13' fill='%23c9a84c' text-anchor='middle'>Sanskriti Boutique</text></svg>`; }}
                  />
                  {/* Local badge */}
                  {product.image_url?.startsWith('/uploads/') && (
                    <span className="absolute top-2 right-10 bg-green-600 text-white text-[8px] font-black px-1.5 py-0.5 rounded-full">LOCAL</span>
                  )}
                  <span className={`absolute top-2 left-2 text-[9px] font-black px-2 py-0.5 rounded-full ${genderBadgeClass(product.gender_category || 'Women')}`}>
                    {product.gender_category || 'Women'}
                  </span>
                  {isAdmin() && (
                    <div className="absolute top-2 right-2 flex flex-col gap-1.5">
                      <button onClick={() => openEdit(product)} className="p-1.5 bg-white/90 backdrop-blur rounded-full text-charcoal hover:text-gold shadow-sm"><Edit2 size={13} /></button>
                      <button onClick={() => setProductToDelete(product.id)} className="p-1.5 bg-white/90 backdrop-blur rounded-full text-charcoal hover:text-red-500 shadow-sm"><Trash2 size={13} /></button>
                    </div>
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-gold mb-0.5">{product.category}</p>
                  <h3 className="text-sm font-semibold text-charcoal mb-1 line-clamp-2 flex-1">{product.name}</h3>
                  {product.size && <p className="text-[10px] text-stone-400 mb-2">Size: {product.size}</p>}
                  <div className="flex justify-between items-center mt-auto">
                    <span className="font-bold text-charcoal">₹{product.price.toLocaleString('en-IN')}</span>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-md ${product.stock > 5 ? 'bg-green-50 text-green-600' : product.stock > 0 ? 'bg-orange-50 text-orange-500' : 'bg-red-50 text-red-600'}`}>
                      {product.stock > 0 ? `Stock: ${product.stock}` : 'Out of Stock'}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-12 pb-6">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                className="px-4 py-2 border border-stone-200 rounded-xl text-xs font-bold uppercase tracking-wider bg-white text-charcoal hover:border-maroon disabled:opacity-50 disabled:pointer-events-none transition-colors">
                Previous
              </button>
              {Array.from({ length: totalPages }, (_, idx) => idx + 1)
                .filter(num => num === 1 || num === totalPages || Math.abs(num - currentPage) <= 2)
                .map((pageNum, idx, arr) => {
                  const prevNum = arr[idx - 1];
                  return (
                    <React.Fragment key={pageNum}>
                      {prevNum && pageNum - prevNum > 1 && <span className="text-stone-400 px-1">...</span>}
                      <button
                        type="button"
                        onClick={() => setCurrentPage(pageNum)}
                        className={`w-9 h-9 rounded-xl text-xs font-bold transition-all ${currentPage === pageNum ? 'bg-maroon text-white font-bold' : 'bg-white border border-stone-200 text-charcoal hover:border-maroon'}`}>
                        {pageNum}
                      </button>
                    </React.Fragment>
                  );
                })}
              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                className="px-4 py-2 border border-stone-200 rounded-xl text-xs font-bold uppercase tracking-wider bg-white text-charcoal hover:border-maroon disabled:opacity-50 disabled:pointer-events-none transition-colors">
                Next
              </button>
            </div>
          )}
        </>
      )}

      {/* ── ADD / EDIT MODAL ── */}
      <AnimatePresence>
      {showModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-charcoal/70 backdrop-blur-sm">
          <motion.div initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.92 }}
            className="bg-white rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="bg-charcoal p-7 text-white flex justify-between items-center sticky top-0 z-10">
              <h3 className="font-serif text-2xl">{editingProduct ? 'Edit Product' : 'Add New Product'}</h3>
              <button onClick={() => setShowModal(false)} className="text-white/50 hover:text-white"><X size={22} /></button>
            </div>

            <form onSubmit={handleSubmit} className="p-8 grid grid-cols-2 gap-5">

              {/* Product Name */}
              <div className="col-span-2 space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-widest text-stone-500">Product Name *</label>
                <input type="text" required value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-maroon/30 text-sm" />
              </div>

              {/* Gender Category */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-widest text-stone-500">Gender Category *</label>
                <select value={formData.gender_category}
                  onChange={e => setFormData({ ...formData, gender_category: e.target.value as Gender, category: '', sub_category: '', size: 'Free Size', age_group: '' })}
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-maroon/30 bg-white text-sm">
                  {ALL_GENDERS.map(g => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>

              {/* Category */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-widest text-stone-500">Category *</label>
                <select value={formData.category} onChange={e => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-maroon/30 bg-white text-sm" required>
                  <option value="">Select Category</option>
                  {formCatGroup?.categories.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
              </div>

              {/* Size */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-widest text-stone-500">Size</label>
                <select value={formData.size} onChange={e => setFormData({ ...formData, size: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-maroon/30 bg-white text-sm">
                  {formCatGroup?.sizes.map(sz => <option key={sz} value={sz}>{sz}</option>)}
                </select>
              </div>

              {/* Age Group / Sub Cat */}
              {formData.gender_category === 'Kids' ? (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-widest text-stone-500">Age Group</label>
                  <select value={formData.age_group} onChange={e => setFormData({ ...formData, age_group: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-maroon/30 bg-white text-sm">
                    <option value="">Select Age Group</option>
                    {formCatGroup?.ageGroups?.map(ag => <option key={ag} value={ag}>{ag}</option>)}
                  </select>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-widest text-stone-500">Sub Category</label>
                  <input type="text" value={formData.sub_category} onChange={e => setFormData({ ...formData, sub_category: e.target.value })}
                    placeholder="e.g. Formal, Casual, Ethnic"
                    className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-maroon/30 text-sm" />
                </div>
              )}

              {/* Price */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-widest text-stone-500">Price (₹) *</label>
                <input type="number" required min={0} value={formData.price} onChange={e => setFormData({ ...formData, price: Number(e.target.value) })}
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-maroon/30 text-sm" />
              </div>

              {/* Stock */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-widest text-stone-500">Stock *</label>
                <input type="number" required min={0} value={formData.stock} onChange={e => setFormData({ ...formData, stock: Number(e.target.value) })}
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-maroon/30 text-sm" />
              </div>

              {/* ── IMAGE SECTION ── */}
              <div className="col-span-2 space-y-3">
                <label className="text-xs font-bold uppercase tracking-widest text-stone-500">Product Image</label>

                {/* Mode Toggle */}
                <div className="flex gap-2">
                  <button type="button" onClick={() => setImageMode('upload')}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold border transition-all
                      ${imageMode === 'upload' ? 'bg-charcoal text-white border-charcoal' : 'border-stone-200 text-stone-600 hover:border-gold'}`}>
                    <Upload size={12} /> Upload File
                  </button>
                  <button type="button" onClick={() => setImageMode('url')}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold border transition-all
                      ${imageMode === 'url' ? 'bg-charcoal text-white border-charcoal' : 'border-stone-200 text-stone-600 hover:border-gold'}`}>
                    <LinkIcon size={12} /> External URL
                  </button>
                </div>

                {/* Upload Mode */}
                {imageMode === 'upload' && (
                  <div className="space-y-3">
                    <div
                      onClick={() => fileRef.current?.click()}
                      className="border-2 border-dashed border-stone-300 rounded-xl p-6 text-center cursor-pointer hover:border-gold hover:bg-gold/5 transition-all">
                      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
                        onChange={e => e.target.files?.[0] && handleFileSelect(e.target.files[0])} />
                      <ImageIcon size={28} className="text-stone-400 mx-auto mb-2" />
                      <p className="text-sm text-stone-500">Click to select image <span className="text-stone-400">(JPG/PNG/WEBP · max 5MB)</span></p>
                      {uploadFile && <p className="text-xs text-green-600 mt-1 font-medium">{uploadFile.name}</p>}
                    </div>

                    {uploadPreview && (
                      <div className="flex items-start gap-4">
                        <img src={uploadPreview} alt="Preview" className="w-24 h-28 object-cover rounded-xl border border-stone-200" />
                        <div className="flex-1 space-y-2">
                          {!uploadSuccess ? (
                            <button type="button" onClick={handleUploadToServer} disabled={uploading || !uploadFile}
                              className="flex items-center gap-2 bg-maroon text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-maroon/90 disabled:opacity-50 transition-colors">
                              {uploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                              {uploading ? 'Uploading...' : 'Upload to Server'}
                            </button>
                          ) : (
                            <div className="flex items-center gap-2 text-green-600 text-sm font-bold">
                              <CheckCircle size={16} /> Saved to server
                            </div>
                          )}
                          {formData.image_url?.startsWith('/uploads/') && (
                            <p className="text-xs text-stone-400 font-mono bg-stone-50 px-2 py-1 rounded">{formData.image_url}</p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* URL Mode */}
                {imageMode === 'url' && (
                  <div className="space-y-2">
                    <input type="text" value={formData.image_url}
                      onChange={e => setFormData({ ...formData, image_url: e.target.value })}
                      placeholder="https://example.com/image.jpg"
                      className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-maroon/30 text-sm" />
                    {formData.image_url && (
                      <img src={formData.image_url} alt="Preview" className="w-20 h-20 object-cover rounded-xl border border-stone-200"
                        onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                    )}
                  </div>
                )}
              </div>

              {/* Description */}
              <div className="col-span-2 space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-widest text-stone-500">Description</label>
                <textarea rows={3} value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:ring-2 focus:ring-maroon/30 text-sm resize-none" />
              </div>

              {/* Actions */}
              <div className="col-span-2 flex gap-4 pt-2">
                <button type="button" onClick={() => setShowModal(false)}
                  className="flex-1 py-3 rounded-xl border border-stone-200 font-semibold text-stone-600 hover:bg-smoke transition-colors text-sm">Cancel</button>
                <button type="submit"
                  className="flex-1 py-3 rounded-xl bg-maroon text-white font-bold hover:bg-maroon-dark transition-colors text-sm shadow-lg shadow-maroon/20">
                  {editingProduct ? 'Save Changes' : 'Add Product'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
      </AnimatePresence>

      {/* Delete Modal */}
      <AnimatePresence>
      {productToDelete && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-charcoal/70 backdrop-blur-sm">
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
            className="bg-white rounded-3xl w-full max-w-sm p-8 text-center shadow-2xl">
            <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-5"><Trash2 size={28} /></div>
            <h3 className="font-serif text-2xl text-charcoal mb-2">Delete Product?</h3>
            <p className="text-stone-500 text-sm mb-8">This action cannot be undone. The local image file will also be removed.</p>
            <div className="flex gap-3">
              <button onClick={() => setProductToDelete(null)} className="flex-1 py-3 rounded-xl border border-stone-200 font-semibold text-stone-600 hover:bg-smoke text-sm">Cancel</button>
              <button onClick={handleDelete} className="flex-1 py-3 rounded-xl bg-red-500 text-white font-bold hover:bg-red-600 text-sm">Delete</button>
            </div>
          </motion.div>
        </div>
      )}
      </AnimatePresence>
    </div>
  );
};
