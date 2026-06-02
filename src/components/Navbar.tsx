import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingCart, User, LogOut, Heart, Camera, Search,
  ChevronDown, Menu, X, Sparkles, Package, Scissors,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { CATEGORY_MAP, type Gender } from '../utils/categories';

interface NavbarProps { cartCount: number; }

const GENDER_TABS: Gender[] = ['Women', 'Men', 'Kids'];

export const Navbar: React.FC<NavbarProps> = ({ cartCount }) => {
  const { user, logout, isAdmin, isEmployee, isCustomer } = useAuth();
  const navigate = useNavigate();

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showUserDrop, setShowUserDrop] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [activeGender, setActiveGender] = useState<Gender | null>(null);

  const searchRef = useRef<HTMLDivElement>(null);
  const megaRef = useRef<HTMLDivElement>(null);
  const megaTimerRef = useRef<NodeJS.Timeout | null>(null);

  const handleLogout = () => { logout(); navigate('/'); setShowUserDrop(false); };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) navigate(`/products?search=${encodeURIComponent(searchQuery)}`);
  };

  // Smart suggestions
  useEffect(() => {
    if (searchQuery.length < 2) { setSuggestions([]); return; }
    const all = [
      'Banarasi Silk Saree', 'Bridal Lehenga Red', 'Cotton Kurti Set',
      'Men Kurta Pyjama', 'Boys Ethnic Wear', 'Girls Lehenga', 'Sherwani',
      'Kids Party Wear', 'Kanjeevaram Saree', 'Designer Suit',
    ].filter(s => s.toLowerCase().includes(searchQuery.toLowerCase()));
    setSuggestions(all);
  }, [searchQuery]);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSuggestions([]);
      if (megaRef.current && !megaRef.current.contains(e.target as Node)) setActiveGender(null);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const getDashboardLink = () => {
    if (isAdmin()) return '/admin/dashboard';
    if (isEmployee()) return '/employee/dashboard';
    return '/customer/dashboard';
  };

  const openMega = (g: Gender) => {
    if (megaTimerRef.current) clearTimeout(megaTimerRef.current);
    setActiveGender(g);
  };

  const closeMega = () => {
    if (megaTimerRef.current) clearTimeout(megaTimerRef.current);
    megaTimerRef.current = setTimeout(() => setActiveGender(null), 200);
  };

  const activeCatGroup = CATEGORY_MAP.find(g => g.gender === activeGender);

  return (
    <header className="sticky top-0 z-50" ref={megaRef}>
      {/* Top strip */}
      <div className="bg-maroon text-gold-light text-center text-xs py-1.5 font-medium tracking-widest uppercase hidden md:block">
        ✦ Free Shipping on orders above ₹1999 &nbsp;|&nbsp; New Arrivals Every Friday ✦
      </div>

      {/* Main Nav */}
      <nav className="bg-charcoal text-white shadow-xl">
        <div className="max-w-screen-2xl mx-auto px-4">
          <div className="flex items-center gap-4 h-16">

            {/* Logo */}
            <Link to="/" className="flex-shrink-0 group">
              <p className="font-serif text-xl font-bold text-gold leading-tight group-hover:text-gold-light transition-colors">Sanskriti</p>
              <p className="text-[9px] tracking-[0.35em] text-gold/60 uppercase -mt-1">Boutique</p>
            </Link>

            {/* Search bar */}
            <div ref={searchRef} className="flex-1 max-w-3xl relative">
              <form onSubmit={handleSearch} className="flex rounded-lg overflow-hidden shadow-inner">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search sarees, kurtis, men's kurta, kids wear…"
                  className="flex-1 h-11 px-4 bg-white text-charcoal text-sm focus:outline-none placeholder:text-stone-400"
                />
                <button type="submit" className="bg-gold hover:bg-gold-light text-charcoal w-12 flex items-center justify-center transition-colors">
                  <Search size={18} />
                </button>
              </form>
              {/* AI suggestions */}
              {suggestions.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white rounded-xl shadow-2xl border border-stone-100 overflow-hidden z-50">
                  {suggestions.map(s => (
                    <button key={s} onClick={() => { setSearchQuery(s); setSuggestions([]); navigate(`/products?search=${encodeURIComponent(s)}`); }}
                      className="w-full text-left px-4 py-2.5 text-sm text-charcoal hover:bg-gold/10 flex items-center gap-3">
                      <Sparkles size={12} className="text-gold" /> {s}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right icons */}
            <div className="flex items-center gap-2">
              <Link to="/visual-search" className="flex flex-col items-center px-2 py-1 rounded-lg hover:bg-white/10 transition-colors text-gold" title="Visual Search">
                <Camera size={22} />
                <span className="text-[9px] mt-0.5 hidden md:block">Search</span>
              </Link>
              <Link to="/wishlist" className="flex flex-col items-center px-2 py-1 rounded-lg hover:bg-white/10 transition-colors">
                <Heart size={22} />
                <span className="text-[9px] mt-0.5 hidden md:block">Wishlist</span>
              </Link>
              <Link to="/cart" className="relative flex flex-col items-center px-2 py-1 rounded-lg hover:bg-white/10 transition-colors">
                <ShoppingCart size={22} />
                <span className="text-[9px] mt-0.5 hidden md:block">Cart</span>
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-gold text-charcoal text-[10px] font-black rounded-full w-5 h-5 flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </Link>

              {/* User */}
              <div className="relative">
                <button onClick={() => setShowUserDrop(!showUserDrop)}
                  className="flex flex-col items-center px-2 py-1 rounded-lg hover:bg-white/10 transition-colors">
                  <User size={22} />
                  <span className="text-[9px] mt-0.5 hidden md:block">{user ? user.name.split(' ')[0] : 'Account'}</span>
                </button>
                {showUserDrop && (
                  <div className="absolute right-0 top-full mt-2 w-48 bg-white rounded-xl shadow-2xl border border-stone-100 overflow-hidden z-50">
                    {user ? (
                      <>
                        <div className="px-4 py-3 border-b border-stone-100">
                          <p className="text-xs font-bold text-charcoal">{user.name}</p>
                          <p className="text-[10px] text-stone-400">{user.role}</p>
                        </div>
                        <Link to={getDashboardLink()} onClick={() => setShowUserDrop(false)}
                          className="flex items-center gap-3 px-4 py-2.5 text-sm text-charcoal hover:bg-smoke transition-colors">
                          <Package size={15} /> Dashboard
                        </Link>
                        <button onClick={handleLogout}
                          className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-500 hover:bg-red-50 transition-colors">
                          <LogOut size={15} /> Sign Out
                        </button>
                      </>
                    ) : (
                      <>
                        <Link to="/login" onClick={() => setShowUserDrop(false)} className="block px-4 py-2.5 text-sm text-charcoal hover:bg-smoke transition-colors">Sign In</Link>
                        <Link to="/register" onClick={() => setShowUserDrop(false)} className="block px-4 py-2.5 text-sm text-charcoal hover:bg-smoke transition-colors">Register</Link>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Mobile menu toggle */}
              <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="md:hidden p-2 rounded-lg hover:bg-white/10 transition-colors">
                {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
              </button>
            </div>
          </div>
        </div>

        {/* ── Category Nav Row (Men / Women / Kids) ── */}
        <div className="bg-charcoal/95 border-t border-white/10 hidden md:block">
          <div className="max-w-screen-2xl mx-auto px-4">
            <div className="flex items-center gap-1 h-10">
              {GENDER_TABS.map(gender => {
                const grp = CATEGORY_MAP.find(g => g.gender === gender)!;
                return (
                  <div key={gender} className="relative"
                    onMouseEnter={() => openMega(gender)}
                    onMouseLeave={closeMega}>
                    <Link to={`/products?gender=${gender}`}
                      className={`flex items-center gap-1.5 px-4 h-10 text-sm font-bold uppercase tracking-wider transition-colors rounded-none
                        ${activeGender === gender ? 'bg-gold text-charcoal' : 'text-white/80 hover:text-gold'}`}>
                      {grp.icon} {gender} <ChevronDown size={12} />
                    </Link>
                  </div>
                );
              })}
              <div className="w-px h-5 bg-white/20 mx-2" />
              <Link to="/products" className="px-3 h-10 flex items-center text-xs text-white/60 hover:text-gold transition-colors uppercase tracking-wider">All Products</Link>
              <Link to="/visual-search" className="px-3 h-10 flex items-center text-xs text-gold/80 hover:text-gold transition-colors uppercase tracking-wider">
                <Sparkles size={12} className="mr-1" /> AI Search
              </Link>
              <Link to="/stitch" className="px-3 h-10 flex items-center text-xs text-gold/80 hover:text-gold transition-colors uppercase tracking-wider ml-1">
                <Scissors size={12} className="mr-1" /> Stitch Studio
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* ── Mega Dropdown ── */}
      {activeGender && activeCatGroup && (
        <div
          className="absolute left-0 right-0 z-40 bg-white shadow-2xl border-t border-stone-100"
          onMouseEnter={() => { if (megaTimerRef.current) clearTimeout(megaTimerRef.current); }}
          onMouseLeave={closeMega}
        >
          <div className="max-w-screen-2xl mx-auto px-8 py-8 grid grid-cols-4 gap-8">
            {/* Category links */}
            <div>
              <p className="text-xs font-black uppercase tracking-[0.2em] text-stone-400 mb-4">Browse {activeGender}</p>
              <div className="space-y-1">
                <Link to={`/products?gender=${activeGender}`}
                  onClick={() => setActiveGender(null)}
                  className="block py-1.5 text-sm font-bold text-charcoal hover:text-maroon transition-colors">
                  All {activeGender}'s Wear
                </Link>
                {activeCatGroup.categories.map(cat => (
                  <Link key={cat.value}
                    to={`/products?gender=${activeGender}&category=${encodeURIComponent(cat.value)}`}
                    onClick={() => setActiveGender(null)}
                    className="block py-1.5 text-sm text-stone-600 hover:text-maroon transition-colors hover:translate-x-1 transform">
                    {cat.label}
                  </Link>
                ))}
              </div>
            </div>

            {/* Sizes */}
            <div>
              <p className="text-xs font-black uppercase tracking-[0.2em] text-stone-400 mb-4">Shop by Size</p>
              <div className="flex flex-wrap gap-2">
                {activeCatGroup.sizes.map(sz => (
                  <Link key={sz}
                    to={`/products?gender=${activeGender}&size=${sz}`}
                    onClick={() => setActiveGender(null)}
                    className="px-3 py-1.5 border border-stone-200 rounded-lg text-xs font-semibold text-charcoal hover:border-maroon hover:text-maroon transition-colors">
                    {sz}
                  </Link>
                ))}
              </div>
            </div>

            {/* Age Groups (Kids only) */}
            {activeGender === 'Kids' && activeCatGroup.ageGroups && (
              <div>
                <p className="text-xs font-black uppercase tracking-[0.2em] text-stone-400 mb-4">Shop by Age</p>
                <div className="space-y-1">
                  {activeCatGroup.ageGroups.map(ag => (
                    <Link key={ag}
                      to={`/products?gender=Kids&age_group=${encodeURIComponent(ag)}`}
                      onClick={() => setActiveGender(null)}
                      className="block py-1.5 text-sm text-stone-600 hover:text-maroon transition-colors">
                      {ag}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Quick CTA */}
            <div className="bg-smoke rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <p className="font-serif text-2xl text-charcoal mb-2">New in {activeGender}</p>
                <p className="text-sm text-stone-500 mb-4">Explore the latest arrivals curated by AI for {activeGender.toLowerCase()}.</p>
              </div>
              <Link to={`/products?gender=${activeGender}`}
                onClick={() => setActiveGender(null)}
                className="inline-flex items-center justify-center bg-maroon text-white py-2.5 rounded-xl text-sm font-bold hover:bg-charcoal transition-colors">
                Shop Now →
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Menu */}
      {isMenuOpen && (
        <div className="md:hidden bg-charcoal border-t border-white/10 px-4 py-6 space-y-4">
          {GENDER_TABS.map(gender => {
            const grp = CATEGORY_MAP.find(g => g.gender === gender)!;
            return (
              <div key={gender}>
                <p className="text-gold text-xs font-black uppercase tracking-widest mb-2">{grp.icon} {gender}</p>
                <div className="grid grid-cols-2 gap-1 pl-4">
                  {grp.categories.map(cat => (
                    <Link key={cat.value}
                      to={`/products?gender=${gender}&category=${encodeURIComponent(cat.value)}`}
                      onClick={() => setIsMenuOpen(false)}
                      className="text-white/70 hover:text-gold text-sm py-1 transition-colors">
                      {cat.label}
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
          <div className="pt-4 border-t border-white/10 flex gap-3">
            <Link to="/login" onClick={() => setIsMenuOpen(false)} className="flex-1 text-center py-2.5 bg-gold text-charcoal rounded-xl text-sm font-bold">Sign In</Link>
            <Link to="/cart" onClick={() => setIsMenuOpen(false)} className="flex-1 text-center py-2.5 bg-white/10 text-white rounded-xl text-sm font-bold">Cart ({cartCount})</Link>
          </div>
        </div>
      )}
    </header>
  );
};
