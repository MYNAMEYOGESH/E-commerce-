import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, Sparkles, Camera, Star, Zap, Shield, TrendingUp } from 'lucide-react';
import {
  HERO_SAREE, HERO_LEHENGA,
  CAT_SAREES, CAT_LEHENGAS, CAT_SUITS, CAT_KURTIS, CAT_DUPATTAS, CAT_ACCESSORIES,
  DEAL_BANARASI, DEAL_LEHENGA, DEAL_ANARKALI, DEAL_KANJIVARAM,
  REC_IMGS, TREND_IMGS, INSP_GRID_IMGS,
} from '../utils/images';

const HERO_BANNERS = [
  {
    tag:      'New Collection',
    title:    'Timeless Elegance,\nModern Artistry',
    subtitle: 'Discover handwoven silk sarees, intricate lehengas, and designer suits curated by AI to match your style.',
    cta:      'Explore Collection',
    link:     '/products',
    img:      HERO_SAREE,
  },
  {
    tag:      'AI-Powered Search',
    title:    'Find Your Look\nwith a Single Photo',
    subtitle: 'Upload any inspiration image. Our AI matches it instantly to the perfect ethnic outfit from our catalog.',
    cta:      'Try Visual Search',
    link:     '/visual-search',
    img:      HERO_LEHENGA,
  },
];

const DEALS = [
  { name: 'Banarasi Silk Saree', price: 3499, original: 6999,  tag: '50% OFF', img: DEAL_BANARASI,   link: '/category/banarasi-saree' },
  { name: 'Bridal Lehenga Set',  price: 8999, original: 15999, tag: '44% OFF', img: DEAL_LEHENGA,    link: '/category/bridal-lehenga' },
  { name: 'Anarkali Suit',       price: 2199, original: 3999,  tag: '45% OFF', img: DEAL_ANARKALI,   link: '/category/anarkali'       },
  { name: 'Kanjeevaram Saree',   price: 5499, original: 9999,  tag: '45% OFF', img: DEAL_KANJIVARAM, link: '/category/banarasi-saree' },
];

const CATEGORIES = [
  { name: 'Sarees',      count: '240+ styles', img: CAT_SAREES,      link: '/category/banarasi-saree' },
  { name: 'Lehengas',    count: '180+ styles', img: CAT_LEHENGAS,    link: '/category/bridal-lehenga' },
  { name: 'Suits',       count: '320+ styles', img: CAT_SUITS,       link: '/category/party-suit'     },
  { name: 'Kurtis',      count: '400+ styles', img: CAT_KURTIS,      link: '/products?gender=Women&category=Kurti' },
  { name: 'Dupattas',    count: '150+ styles', img: CAT_DUPATTAS,    link: '/products'                },
  { name: 'Accessories', count: '90+ styles',  img: CAT_ACCESSORIES, link: '/products'                },
];

// Quick-access category buttons shown on the home page
const HERO_CATEGORIES = [
  { label: 'Red Bridal Lehenga',  slug: 'bridal-lehenga', color: 'bg-rose-700',   textColor: 'text-white',  emoji: '👰' },
  { label: 'Blue Banarasi Saree', slug: 'banarasi-saree', color: 'bg-amber-700',  textColor: 'text-white',  emoji: '🧣' },
  { label: 'Green Anarkali',      slug: 'anarkali',        color: 'bg-emerald-700',textColor: 'text-white',  emoji: '✨' },
  { label: 'Pink Party Suit',     slug: 'party-suit',      color: 'bg-purple-700', textColor: 'text-white',  emoji: '🎉' },
];

const AI_PICKS = [
  { name: 'Kanjivaram Silk Saree',  price: 6499,  match: 97, img: REC_IMGS[0], link: '/category/banarasi-saree' },
  { name: 'Designer Lehenga Choli', price: 11499, match: 94, img: REC_IMGS[1], link: '/category/bridal-lehenga' },
  { name: 'Anarkali Suit Set',      price: 3299,  match: 91, img: REC_IMGS[2], link: '/category/anarkali'       },
  { name: 'Georgette Saree',        price: 2799,  match: 88, img: REC_IMGS[3], link: '/category/banarasi-saree' },
  { name: 'Cotton Kurti Set',       price: 1299,  match: 85, img: REC_IMGS[4], link: '/products?gender=Women&category=Kurti' },
];

const TRENDING = [
  { name: 'Royal Banarasi Collection', count: '86 sold today',  price: '₹4,999',  img: TREND_IMGS[0], link: '/category/banarasi-saree' },
  { name: 'Bridal Lehenga Special',    count: '54 sold today',  price: '₹12,999', img: TREND_IMGS[1], link: '/category/bridal-lehenga' },
  { name: 'Summer Kurti Fest',         count: '122 sold today', price: '₹999',    img: TREND_IMGS[2], link: '/products?gender=Women&category=Kurti' },
];

const INSPIRATION = [
  { label: 'Silk Saree',          img: INSP_GRID_IMGS[0] },
  { label: 'Bridal Lehenga',      img: INSP_GRID_IMGS[1] },
  { label: 'Anarkali Suit',       img: INSP_GRID_IMGS[2] },
  { label: 'Cotton Saree',        img: INSP_GRID_IMGS[3] },
  { label: 'Traditional Saree',   img: INSP_GRID_IMGS[4] },
  { label: 'Party Lehenga',       img: INSP_GRID_IMGS[5] },
  { label: 'Salwar Suit',         img: INSP_GRID_IMGS[6] },
  { label: 'Wedding Saree',       img: INSP_GRID_IMGS[7] },
];

export const Home: React.FC = () => {
  const [heroBanner, setHeroBanner] = React.useState(0);

  React.useEffect(() => {
    const id = setInterval(() => setHeroBanner(p => (p + 1) % HERO_BANNERS.length), 6000);
    return () => clearInterval(id);
  }, []);

  const b = HERO_BANNERS[heroBanner];

  return (
    <div className="bg-cream">

      {/* ─── HERO BANNER ─── */}
      <section className="relative h-[92vh] min-h-[560px] max-h-[760px] overflow-hidden">
        {HERO_BANNERS.map((banner, i) => (
          <div key={i} className={`absolute inset-0 transition-opacity duration-1000 ${i === heroBanner ? 'opacity-100' : 'opacity-0'}`}>
            <img src={banner.img} alt={banner.tag} className="w-full h-full object-cover object-top" />
            <div className="absolute inset-0 bg-gradient-to-r from-charcoal/80 via-charcoal/50 to-transparent" />
          </div>
        ))}

        <div className="relative z-10 h-full flex items-center">
          <div className="max-w-screen-2xl mx-auto px-6 w-full">
            <motion.div key={heroBanner} initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7 }} className="max-w-xl">
              <span className="inline-flex items-center gap-2 bg-gold/20 border border-gold/40 text-gold text-xs font-bold uppercase tracking-widest px-4 py-1.5 rounded-full mb-5">
                <Sparkles size={12} /> {b.tag}
              </span>
              <h1 className="font-serif text-5xl md:text-6xl text-white leading-tight mb-5 whitespace-pre-line">{b.title}</h1>
              <p className="text-white/70 text-base mb-8 leading-relaxed max-w-md">{b.subtitle}</p>
              <div className="flex flex-wrap gap-3">
                <Link to={b.link} className="inline-flex items-center gap-2 bg-gold text-charcoal font-bold px-8 py-3.5 rounded-lg hover:bg-gold-light transition-colors shadow-xl">
                  {b.cta} <ArrowRight size={18} />
                </Link>
                <Link to="/visual-search" className="inline-flex items-center gap-2 bg-white/10 backdrop-blur border border-white/30 text-white font-semibold px-6 py-3.5 rounded-lg hover:bg-white/20 transition-colors">
                  <Camera size={18} /> Visual Search
                </Link>
              </div>
            </motion.div>
          </div>
        </div>

        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-2 z-10">
          {HERO_BANNERS.map((_, i) => (
            <button key={i} onClick={() => setHeroBanner(i)}
              className={`h-1.5 rounded-full transition-all ${i === heroBanner ? 'w-8 bg-gold' : 'w-2 bg-white/40'}`} />
          ))}
        </div>
      </section>

      {/* ─── USP STRIP ─── */}
      <div className="bg-maroon text-cream">
        <div className="max-w-screen-2xl mx-auto px-6 py-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-center text-xs font-semibold uppercase tracking-wider">
          {[
            { icon: Shield,     text: '100% Genuine Handloom' },
            { icon: Zap,        text: 'AI Personalisation'    },
            { icon: Star,       text: 'Premium Artisans'      },
            { icon: TrendingUp, text: 'Easy Returns'          },
          ].map(({ icon: Icon, text }) => (
            <div key={text} className="flex items-center justify-center gap-2 text-gold/80 hover:text-gold transition-colors">
              <Icon size={14} /> {text}
            </div>
          ))}
        </div>
      </div>

      {/* ─── DEALS OF THE DAY ─── */}
      <section className="py-14 bg-white">
        <div className="max-w-screen-2xl mx-auto px-6">
          <div className="flex items-end justify-between mb-8">
            <div>
              <div className="flex items-center gap-2 text-maroon mb-1"><Zap size={16} fill="currentColor" /><span className="text-xs font-bold uppercase tracking-widest">Limited Time</span></div>
              <h2 className="font-serif text-4xl text-charcoal">Deals of the Day</h2>
            </div>
            <Link to="/products" className="text-maroon text-sm font-bold flex items-center gap-1 hover:underline">See All <ArrowRight size={14} /></Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
            {DEALS.map((deal, i) => (
              <Link to={deal.link} key={i} className="block group">
                <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}
                  className="bg-cream rounded-2xl overflow-hidden border border-stone-200 hover:border-gold hover:shadow-xl transition-all cursor-pointer">
                  <div className="relative aspect-square overflow-hidden bg-stone-100">
                    <img src={deal.img} alt={deal.name} className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-700" loading="lazy" />
                    <span className="absolute top-3 left-3 bg-maroon text-white text-[10px] font-black px-2 py-1 rounded">{deal.tag}</span>
                  </div>
                  <div className="p-4">
                    <h3 className="text-sm font-semibold text-charcoal mb-1 truncate">{deal.name}</h3>
                    <div className="flex items-baseline gap-2">
                      <span className="text-lg font-bold text-maroon">₹{deal.price.toLocaleString('en-IN')}</span>
                      <span className="text-xs text-stone-400 line-through">₹{deal.original.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="mt-2 flex gap-1">
                      {[...Array(5)].map((_, si) => <Star key={si} size={10} fill="#C9A84C" className="text-gold" />)}
                    </div>
                  </div>
                </motion.div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ─── AI VISUAL SEARCH CTA ─── */}
      <section className="py-16 bg-charcoal text-white relative overflow-hidden">
        <div className="absolute inset-0 opacity-20">
          <img src={HERO_SAREE} className="w-full h-full object-cover object-top" alt="" />
        </div>
        <div className="relative z-10 max-w-screen-2xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-8">
          <div>
            <div className="flex items-center gap-2 mb-3 text-gold"><Sparkles size={18} /><span className="text-xs font-bold uppercase tracking-widest">Powered by AI</span></div>
            <h2 className="font-serif text-4xl mb-3">Find Any Outfit from a Photo</h2>
            <p className="text-white/60 max-w-md">Spotted a beautiful ethnic look on Pinterest or Instagram? Upload the photo and our AI finds the closest match in seconds.</p>
          </div>
          <Link to="/visual-search" className="flex-shrink-0 inline-flex items-center gap-3 bg-gold text-charcoal font-bold px-10 py-4 rounded-xl hover:bg-gold-light transition-colors shadow-2xl text-lg">
            <Camera size={22} /> Try Visual Search
          </Link>
        </div>
      </section>

      {/* ─── HERO CATEGORY QUICK LINKS ─── */}
      <section className="py-10 bg-white border-b border-stone-100">
        <div className="max-w-screen-2xl mx-auto px-6">
          <p className="text-center text-xs font-bold uppercase tracking-widest text-stone-400 mb-5">Shop by Occasion</p>
          <div className="flex flex-wrap justify-center gap-4">
            {HERO_CATEGORIES.map((cat, i) => (
              <motion.div key={cat.slug} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
                <Link to={`/category/${cat.slug}`}
                  className={`${cat.color} ${cat.textColor} inline-flex items-center gap-2.5 px-6 py-3.5 rounded-2xl font-bold text-sm shadow-lg hover:scale-105 hover:shadow-xl transition-all`}>
                  <span className="text-xl">{cat.emoji}</span>
                  {cat.label}
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── SHOP BY CATEGORY ─── */}
      <section className="py-16 bg-cream">
        <div className="max-w-screen-2xl mx-auto px-6">
          <h2 className="font-serif text-4xl text-charcoal mb-2 text-center">Shop by Category</h2>
          <p className="text-center text-stone-500 text-sm mb-10">From daily kurtis to bridal lehengas — find your style</p>
          <div className="grid grid-cols-3 md:grid-cols-6 gap-5">
            {CATEGORIES.map((cat, i) => (
              <motion.div key={i} initial={{ opacity: 0, scale: 0.9 }} whileInView={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.07 }}>
                <Link to={cat.link} className="group block text-center">
                  <div className="aspect-square rounded-full overflow-hidden border-4 border-transparent group-hover:border-gold transition-all shadow-md mb-3 bg-stone-100">
                    <img src={cat.img} alt={cat.name} className="w-full h-full object-cover object-top group-hover:scale-110 transition-transform duration-500" loading="lazy" />
                  </div>
                  <p className="text-sm font-bold text-charcoal group-hover:text-maroon transition-colors">{cat.name}</p>
                  <p className="text-xs text-stone-400">{cat.count}</p>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── AI RECOMMENDED ─── */}
      <section className="py-16 bg-white">
        <div className="max-w-screen-2xl mx-auto px-6">
          <div className="flex items-end justify-between mb-8">
            <div>
              <div className="flex items-center gap-2 text-maroon mb-1"><Sparkles size={16} /><span className="text-xs font-bold uppercase tracking-widest">Smart Picks</span></div>
              <h2 className="font-serif text-4xl text-charcoal">Recommended for You</h2>
            </div>
            <Link to="/products" className="text-maroon text-sm font-bold flex items-center gap-1 hover:underline">View All <ArrowRight size={14} /></Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5">
            {AI_PICKS.map((item, i) => (
              <motion.div key={i} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}
                className="group bg-cream rounded-2xl overflow-hidden border border-stone-200 hover:border-gold hover:shadow-xl transition-all cursor-pointer relative">
                
                {/* Link on Image */}
                <Link to={item.link}>
                  <div className="relative aspect-[3/4] overflow-hidden bg-stone-100">
                    <img src={item.img} alt={item.name} className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-700" loading="lazy" />
                    <div className="absolute top-2 left-2 bg-white/90 backdrop-blur text-maroon text-[10px] font-bold px-2 py-1 rounded-full border border-maroon/20">
                      {item.match}% Match
                    </div>
                  </div>
                </Link>

                {/* Overlay Add to Cart button */}
                <div className="absolute inset-x-0 bottom-[35%] opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center p-4 pointer-events-none z-10">
                  <Link to="/products" className="flex-1 bg-white text-charcoal text-xs font-bold py-2 rounded-lg text-center hover:bg-gold transition-colors pointer-events-auto shadow-md">Add to Cart</Link>
                </div>

                {/* Link on Text */}
                <Link to={item.link}>
                  <div className="p-3">
                    <h3 className="text-sm font-semibold text-charcoal truncate hover:text-maroon transition-colors">{item.name}</h3>
                    <div className="flex items-center gap-1 mt-1">
                      {[...Array(5)].map((_, si) => <Star key={si} size={8} fill="#C9A84C" className="text-gold" />)}
                      <span className="text-[10px] text-stone-400 ml-1">(24)</span>
                    </div>
                    <p className="font-bold text-maroon mt-1 text-sm">₹{item.price.toLocaleString('en-IN')}</p>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── TRENDING NOW ─── */}
      <section className="py-16 bg-smoke">
        <div className="max-w-screen-2xl mx-auto px-6">
          <div className="flex items-end justify-between mb-8">
            <div>
              <div className="flex items-center gap-2 text-maroon mb-1"><TrendingUp size={16} /><span className="text-xs font-bold uppercase tracking-widest">Trending</span></div>
              <h2 className="font-serif text-4xl text-charcoal">Top Sellers This Week</h2>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {TRENDING.map((item, i) => (
              <Link to={item.link} key={i} className="block group">
                <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.15 }}
                  className="relative rounded-3xl overflow-hidden h-80 cursor-pointer shadow-lg bg-stone-200">
                  <img src={item.img} alt={item.name} className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-700" loading="lazy" />
                  <div className="absolute inset-0 bg-gradient-to-t from-charcoal/90 via-charcoal/30 to-transparent" />
                  <div className="absolute bottom-0 p-6 w-full">
                    <p className="text-gold text-xs font-bold uppercase tracking-wider mb-1">{item.count}</p>
                    <h3 className="font-serif text-2xl text-white mb-1 group-hover:text-gold transition-colors">{item.name}</h3>
                    <p className="text-white/80 font-bold">Starting {item.price}</p>
                  </div>
                </motion.div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ─── PINTEREST / INSPIRATION GRID ─── */}
      <section className="py-16 bg-white">
        <div className="max-w-screen-2xl mx-auto px-6">
          <div className="text-center mb-10">
            <div className="flex items-center justify-center gap-2 text-maroon mb-2"><Camera size={18} /><span className="text-xs font-bold uppercase tracking-widest">Style Inspiration</span></div>
            <h2 className="font-serif text-4xl text-charcoal mb-3">Get Inspired</h2>
            <p className="text-stone-500 text-sm max-w-xl mx-auto">See a look you love? Upload it to our Visual Search to find the exact match in our collection.</p>
          </div>

          <div className="columns-2 md:columns-4 gap-4 space-y-4">
            {INSPIRATION.map((item, i) => (
              <div key={i} className="break-inside-avoid group relative rounded-2xl overflow-hidden cursor-pointer shadow-sm hover:shadow-xl transition-all bg-stone-100 mb-4">
                <img src={item.img} alt={item.label} className="w-full object-cover object-top group-hover:scale-105 transition-transform duration-700" loading="lazy" />
                <div className="absolute inset-0 bg-charcoal/0 group-hover:bg-charcoal/50 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                  <Link to="/visual-search" className="bg-white text-maroon text-xs font-bold px-4 py-2 rounded-full flex items-center gap-2 shadow-lg hover:bg-gold transition-colors">
                    <Camera size={12} /> Find Similar
                  </Link>
                </div>
                <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-charcoal/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                  <p className="text-white text-xs font-semibold">{item.label}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="text-center mt-10">
            <Link to="/visual-search" className="inline-flex items-center gap-3 bg-maroon text-white font-bold px-10 py-4 rounded-xl hover:bg-maroon-dark transition-colors shadow-lg">
              <Camera size={20} /> Upload Your Inspiration Photo
            </Link>
          </div>
        </div>
      </section>

    </div>
  );
};
